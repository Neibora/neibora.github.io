// Estas reglas no son órdenes de apertura ni credenciales operativas.
window.homeSchedules = function({root,uuid,active,signal,fetchHome,element,button,field,home,changed}){
 const target=root.querySelector('[data-grupo="accesos"]')
 if(!target)return
 const methods=()=>Array.isArray(current?.metodos)?current.metodos.filter(m=>
  m?.clave&&m.etiqueta&&Array.isArray(m.campos)&&Array.isArray(m.destinos)&&Array.isArray(m.operaciones)&&Array.isArray(m.puntos)):[]
 const assigned=(person,method)=>current?.accesos.some(a=>a.tipo===method.clave&&a.personaId===person.id)
 const supported=m=>{
  const r=m.reglas
  if(!r||!Array.isArray(r.dias)||!r.dias.length||!r.dias.every(d=>Number.isInteger(d)&&d>=1&&d<=7))return false
  const photo=m.campos.includes('foto')
  if(photo&&(!m.destinos.includes('persona')||!m.campos.includes('sinRestriccion')))return false
  if(!['desde','hasta','horarios'].every(key=>m.campos.includes(key)))return false
  if(!r.zonaHoraria||!Number.isInteger(r.maxFranjas)||r.maxFranjas<1||(!photo&&(!r.nombreMax||!m.campos.includes('nombre')))||!(r.horaMin<r.horaMax))return false
  if(m.campos.includes('numero')&&!r.numeroMax)return false
  return m.puntos.length===0 && m.campos.every(key=>['nombre','desde','hasta','horarios','activo','numero','tagId','foto','sinRestriccion'].includes(key))
 }
 function options(person,item){
  const destination=person?'persona':'domicilio'
  return methods().filter(m=>supported(m)&&m.destinos.includes(destination)&&
    (item?m.clave===item.tipo&&m.operaciones.includes('editar'):!m.campos.includes('foto')&&m.operaciones.includes('alta')))
 }
 const days=['Lun','Mar','Mié','Jue','Vie','Sáb','Dom']
 const full=['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo']
 const date=value=>value.split('-').reverse().join('/')
 const today=timeZone=>new Intl.DateTimeFormat('sv-SE',{timeZone}).format(new Date())
 let viewer,current,read,modal
 const ownerOf=rule=>rule.personaId==null?'Sin persona · Domicilio':home()?.personas.find(p=>p.id===rule.personaId)?.nombre||'Persona vinculada'
 const describe=hours=>groupHours(hours).map(h=>h.dias.map(d=>days[d-1]).join(', ')+' · '+h.inicio+'–'+h.fin).join(' / ')
 function groupHours(hours){
  const groups=new Map()
  for(const h of hours){
   const key=h.inicio+'-'+h.fin
   if(!groups.has(key))groups.set(key,{inicio:h.inicio,fin:h.fin,dias:[]})
   groups.get(key).dias.push(h.dia)
  }
  return [...groups.values()]
 }
 function reset(){
  read?.abort()
  read=null
  current=null
  modal?.close()
  target.replaceChildren()
  viewer?.host.replaceChildren()
 }
 signal.addEventListener('abort',reset,{once:true})
 function list(host,person=null,message=''){
  const tools=element('div','','tools')
  tools.append(element(person?'h5':'h2',person?'Credenciales':'Accesos programados'))
  if(!person)tools.append(button('Actualizar accesos',()=>load()))
  if(current.puedeGuardar&&options(person).length)tools.append(button('Nuevo acceso',e=>{e.stopPropagation();edit(person)},'primary'))
  host.replaceChildren(tools)
  if(message)host.append(element('p',message,'notice'))
  host.append(element('small','Solo se guardan las reglas. No se envían a los equipos.'))
  const configured=methods().filter(m=>supported(m)&&m.destinos.includes(person?'persona':'domicilio'))
  const items=current.accesos.filter(item=>(!person||item.personaId===person.id)&&configured.some(m=>m.clave===item.tipo))
  if(!configured.length){host.replaceChildren(element('p','Sin métodos programables disponibles.'));return}
  if(!items.length)host.append(element('p','Sin accesos programados.'))
  for(const item of items){
   const config=configured.find(m=>m.clave===item.tipo)
   const row=element('article'),info=element('div')
   const facial=config.campos.includes('foto')
   info.append(element('strong',facial?config.etiqueta:item.nombre+' · '+config.etiqueta))
   const tag=config.campos.includes('tagId')&&home().tags.find(t=>t.id===item.tagId)
   if(tag)info.append(element('small',home().permisos.administrador&&tag.numero?String(tag.numero):tag.etiqueta))
   if(config.campos.includes('numero')&&item.numero)info.append(element('small',item.numero))
   if(!person)info.append(element('small',ownerOf(item)))
   if(facial&&item.sinRestriccion===true)info.append(element('small','Sin restricción horaria'))
   else info.append(element('small',date(item.desde)+' – '+date(item.hasta)),element('small',describe(item.horarios||[])))
   row.append(info,element('small',!item.activo?'Pausado':item.hasta&&item.hasta<today(config.reglas.zonaHoraria)?'Vencido':facial&&item.sinRestriccion?'Habilitado':'Programado'))
   if(current.puedeGuardar&&item.puedeEditar!==false&&options(person,item).length)row.append(button(facial?'Editar horario':'Editar regla',e=>{e.stopPropagation();edit(person,item)}))
   host.append(row)
  }
 }
 function render(message){
  if(!current)return
  list(target,null,message)
  if(viewer?.host.isConnected){list(viewer.host,viewer.person,message);viewer.extra(methods())}
 }
 async function load(message=''){
  if(!active()||!home()||read)return
  current=null
  changed()
  viewer?.extra([])
  const task=read=new AbortController()
  const hosts=[target]
  if(viewer?.host.isConnected)hosts.push(viewer.host)
  for(const host of hosts)host.replaceChildren(element('p','Consultando accesos…'))
  try{
   const result=await fetchHome({accesos:1},task.signal)
   if(!result.ok)throw Error(String(result.status))
   const data=await result.json()
   if(!active()||task.signal.aborted)return
   if(data.ok!==true||neiboraUid(data)!==uuid||!Array.isArray(data.accesos))throw Error()
   current=data
   render(message)
   changed()
  }catch(error){
   if(task.signal.aborted||!active())return
   current=null
   changed()
   viewer?.extra([])
   for(const host of new Set([...hosts,viewer?.host])){
    if(!host?.isConnected)continue
    host.replaceChildren(element('p',['401','403'].includes(error.message)?'Tu cuenta no tiene permiso para consultar las reglas de acceso.':'No se pudieron consultar los accesos.'),button('Volver a consultar accesos',()=>load()))
   }
  }finally{if(task===read)read=null}
 }
 function attach(host,person,extra){
  viewer={host,person,extra}
  extra(methods())
  if(current)list(host,person)
  else load()
 }
 function edit(person,item){
  if(!active()||!home()||!current?.puedeGuardar)return
  const choices=options(person,item)
  if(!choices.length)return
  const facial=!!item&&choices[0].campos.includes('foto')
  let method,rules
  const dialog=modal=element('dialog','','home-panel schedule-editor')
  const header=element('header'),content=element('section'),form=element('form'),preview=element('div')
  const close=button('Cerrar',()=>dialog.close())
  const title=item?'Editar regla':'Nuevo acceso'
  dialog.setAttribute('aria-label',title)
  header.append(element('h2',title),close)
  const notice=element('p','','notice error')
  notice.setAttribute('role','alert')
  const fail=text=>{notice.textContent=text;dialog.scrollTop=0}
  const top=element('div','','schedule-grid')
  form.append(top)
  const credential=field(top,'Credencial','tipo','select')
  for(const config of choices)credential.add(new Option(config.etiqueta,config.clave))
  credential.disabled=!!item
  const assignee=field(top,'Asignar a','personaId','select')
  assignee.disabled=!!person
  const name=field(top,'Nombre del acceso','nombre','text',item?.nombre||'')
  name.required=!facial
  name.parentElement.hidden=facial
  name.disabled=facial
  if(facial)name.value=item.nombre||choices[0].etiqueta
  name.placeholder='Ej. Invitados de la fiesta'
  const tag=field(top,'Tag del domicilio','tagId','select')
  tag.add(new Option('Selecciona una tag',''))
  for(const t of home().tags){
   tag.add(new Option(home().permisos.administrador&&t.numero?String(t.numero):t.etiqueta,t.id))
  }
  tag.value=item?.tagId||''
  const number=field(top,'Número de credencial','numero','text',item?.numero||item?.etiqueta||'')
  number.inputMode='numeric'
  const start=field(top,'Válido desde','desde','date',item?.desde||'')
  const end=field(top,'Válido hasta','hasta','date',item?.hasta||'')
  start.required=end.required=true
  const schedules=element('div','','schedule-hours')
  function interval(h){
   if(schedules.childElementCount>=rules.maxFranjas)return fail('Se alcanzó el máximo de franjas.')
   const box=element('fieldset')
   const line=element('div','','schedule-days')
   box.append(element('legend','Días y horario'),line)
   const checks=rules.dias.map(d=>{
    const index=d-1,day=days[index]
    const label=element('label')
    const input=element('input')
    input.type='checkbox'
    input.setAttribute('aria-label',full[index])
    input.checked=h.dias.includes(index+1)
    label.append(input,day)
    line.append(label)
    return input
   })
   const times=element('div','','schedule-times')
   const from=field(times,'Desde','inicio','time',h.inicio)
   const until=field(times,'Hasta','fin','time',h.fin==='24:00'?'00:00':h.fin)
   from.required=until.required=true
   from.min=rules.horaMin
   from.max=rules.horaMax==='24:00'?'23:59':rules.horaMax
   if(rules.horaMax!=='24:00')until.max=rules.horaMax
   times.append(button('Quitar',()=>{if(schedules.childElementCount>1)box.remove();else fail('Deja al menos un horario.')}))
   box.read=()=>checks.flatMap((c,i)=>c.checked?[{dia:rules.dias[i],inicio:from.value,fin:until.value==='00:00'?'24:00':until.value}]:[])
   box.append(times)
   schedules.append(box)
  }
  const enabled=element('label','','schedule-active')
  const check=element('input')
  check.type='checkbox'
  check.checked=item?.activo??true
  enabled.append(check,' Regla habilitada')
  const add=button('Agregar horario',()=>interval(emptyHours()))
  const limits=element('small')
  const toggle=element('label','','schedule-active'),restricted=element('input')
  restricted.type='checkbox'
  restricted.checked=item?.sinRestriccion!==true
  toggle.append(restricted,' Restringir por días y horario')
  toggle.hidden=!facial
  restricted.onchange=()=>{
   const hide=facial&&!restricted.checked
   for(const input of [start,end]){
    input.disabled=hide
    input.parentElement.hidden=hide
   }
   schedules.hidden=limits.hidden=hide
   for(const box of schedules.children)box.disabled=hide
   add.hidden=hide||rules.maxFranjas<=1
  }
  const emptyHours=()=>({dias:[],inicio:rules.horaMin,fin:rules.horaMax})
  credential.onchange=()=>{
   const next=choices.find(c=>c.clave===credential.value)
   if(!next)return
   const first=!method
   method=next
   rules=method.reglas
   const assigned=first?(item?.personaId??person?.id??''):assignee.value
   assignee.replaceChildren()
   if(!person&&method.destinos.includes('domicilio'))assignee.add(new Option('Domicilio · Sin persona',''))
   if(method.destinos.includes('persona'))for(const p of home().personas)assignee.add(new Option(p.nombre,p.id))
   assignee.value=assigned
   if(!facial)name.maxLength=rules.nombreMax
   for(const [input,key] of [[number,'numero'],[tag,'tagId']]){
    const allowed=method.campos.includes(key)
    input.parentElement.hidden=!allowed
    input.required=allowed
    input.disabled=!allowed||!!item
   }
   if(method.campos.includes('numero')){
    number.pattern='[0-9]{1,'+rules.numeroMax+'}'
    number.maxLength=rules.numeroMax
   }
   enabled.hidden=!method.campos.includes('activo')||!method.operaciones.includes('desactivar')
   if(first&&(!item||facial&&item.sinRestriccion))start.value=end.value=today(rules.zonaHoraria)
   start.onchange=()=>{
    if(end.value<start.value)end.value=start.value
    end.min=start.value
    end.removeAttribute('max')
    if(start.value&&rules.maxDias){
     const last=new Date(start.value+'T00:00Z')
     last.setUTCDate(last.getUTCDate()+rules.maxDias-1)
     end.max=last.toISOString().slice(0,10)
    }
   }
   start.onchange()
   schedules.replaceChildren()
   const initial=item&&item.horarios?.length?groupHours(item.horarios):[emptyHours()]
   initial.forEach(interval)
   restricted.onchange()
   const parts=[rules.zonaHoraria.replaceAll('_',' '),rules.horaMin+'–'+rules.horaMax,'Hasta '+rules.maxFranjas+' franjas semanales']
   if(rules.maxDias)parts.push('Vigencia máxima de '+rules.maxDias+' días')
   if(rules.horaMax==='24:00')parts.push('00:00 como fin indica medianoche')
   limits.textContent=parts.join(' · ')
  }
  credential.onchange()
  const footer=element('footer')
  const review=element('button','Revisar regla','primary')
  review.type='submit'
  footer.append(review)
  form.append(toggle,schedules,add,enabled,limits,footer)
  let busy=false
  dialog.oncancel=e=>{if(busy)e.preventDefault()}
  dialog.onclose=()=>{dialog.remove();if(modal===dialog)modal=null}
  form.onsubmit=e=>{
   e.preventDefault()
   if(!active()||busy)return
   if(!name.value.trim())return fail('Escribe un nombre para este acceso.')
   if(name.value.trim().length>rules.nombreMax)return fail('Revisa la longitud del nombre.')
   if((!facial||restricted.checked)&&start.value>end.value)return fail('Revisa las fechas de vigencia.')
   if(assignee.selectedIndex<0)return fail('Selecciona una persona vigente o el domicilio.')
   const unlimited=facial&&!restricted.checked
   const groups=unlimited?[]:[...schedules.children].map(box=>box.read())
   if(groups.some(hours=>!hours.length))return fail('Elige al menos un día en cada horario.')
   const hours=groups.flat().sort((a,b)=>a.dia-b.dia||a.inicio.localeCompare(b.inicio))
   if(hours.length>rules.maxFranjas)return fail('Se superó el máximo de franjas semanales.')
   if(hours.some(h=>!rules.dias.includes(h.dia)||h.inicio<rules.horaMin||h.fin>rules.horaMax))return fail('El horario está fuera de los límites del coto.')
   for(const [i,h] of hours.entries()){
    if(h.fin<=h.inicio)return fail('El fin de cada horario debe ser posterior al inicio.')
    if(i&&hours[i-1].dia===h.dia&&hours[i-1].fin>h.inicio)return fail('Hay horarios que se superponen el '+full[h.dia-1].toLowerCase()+'.')
   }
   const day=new Date(start.value+'T00:00Z')
   const applicable=new Set()
   for(let n=0;n<7&&day.toISOString().slice(0,10)<=end.value;n++,day.setUTCDate(day.getUTCDate()+1))applicable.add(day.getUTCDay()||7)
   if(hours.some(h=>!applicable.has(h.dia)))return fail('Hay días seleccionados fuera de la vigencia. Ajusta las fechas o los días.')
   const type=credential.value
   const payload={accion:'guardarAccesoProgramado',tipo:type,nombre:name.value.trim(),personaId:assignee.value||null,
    tagId:method.campos.includes('tagId')?tag.value:null,numero:method.campos.includes('numero')&&!item?number.value:null,
    desde:start.value,hasta:end.value,horarios:hours,activo:check.checked,confirmar:true,solicitudId:crypto.randomUUID()}
   if(method.campos.includes('tagId')&&!tag.value)return fail('Selecciona una tag de esta vivienda.')
   if(item)Object.assign(payload,{id:item.id,version:item.version})
   if(facial){
    payload.sinRestriccion=unlimited
    if(unlimited){
     delete payload.desde
     delete payload.hasta
     delete payload.horarios
    }
   }
   const actions=element('footer')
   const back=button('Corregir',()=>{form.hidden=false;preview.hidden=true;notice.textContent=''})
   const save=button('Guardar regla',async()=>{
    if(busy||!active())return
    busy=back.disabled=save.disabled=close.disabled=true
    try{
     const response=await fetchHome(null,signal,payload)
     if(!response.ok)throw Error(String(response.status))
     const result=await response.json()
     if(result.ok!==true||!active())throw Error()
     dialog.close()
     await load('Regla guardada sin envío a equipos.')
    }catch(error){
     if(!active())return
     busy=close.disabled=false
     if(['401','403'].includes(error.message)){
      reset()
      await load()
      return
     }
     if(['400','422'].includes(error.message)){
      back.disabled=false
      fail('Revisa los datos de la credencial y su horario.')
     }else fail(error.message==='409'?'La credencial ya está asignada o la regla cambió. Actualiza los accesos.':'No se confirmó el guardado. Actualiza los accesos antes de reintentar.')
    }
   },'primary')
   actions.append(back,save)
   notice.textContent=''
   form.hidden=true
   preview.hidden=false
   const reference=method.campos.includes('tagId')?tag.selectedOptions[0].textContent:method.campos.includes('numero')?number.value:''
   preview.replaceChildren(element('h3',payload.nombre),element('p',ownerOf(payload)),element('p',method.etiqueta+' '+reference),
    element('p',unlimited?'Sin restricción horaria':date(payload.desde)+' – '+date(payload.hasta)),element('p',describe(hours)),
    element('small',(payload.activo?'Regla habilitada. ':'Regla en pausa. ')+'No se enviará a ningún equipo.'),actions)
   dialog.scrollTop=0
   back.focus()
  }
  content.append(notice,form,preview)
  dialog.append(header,content)
  document.body.append(dialog)
  dialog.showModal()
 }
 root.querySelector('[data-tab="accesos"]').addEventListener('click',()=>load(),{signal})
 return {reset,attach,load,methods,assigned}
}
