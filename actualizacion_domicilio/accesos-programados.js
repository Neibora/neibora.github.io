// Estas reglas no son órdenes de apertura ni credenciales operativas.
window.homeSchedules = function({root,uuid,active,signal,fetchHome,element,button,field,home}){
 const target=root.querySelector('[data-grupo="accesos"]')
 if(!target)return
 const names={tag:'Tag vehicular',llavero:'Llavero',qr:'QR'}
 const days=['Lun','Mar','Mié','Jue','Vie','Sáb','Dom']
 const full=['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo']
 const date=value=>value.split('-').reverse().join('/')
 const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City'}).format(new Date())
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
  if(current.puedeGuardar)tools.append(button('Nuevo acceso',e=>{e.stopPropagation();edit(person)},'primary'))
  host.replaceChildren(tools)
  if(message)host.append(element('p',message,'notice'))
  host.append(element('small','Solo se guardan las reglas. No se envían a los equipos.'))
  const items=current.accesos.filter(item=>!person||item.personaId===person.id)
  if(!items.length)host.append(element('p','Sin accesos programados.'))
  for(const item of items){
   const row=element('article'),info=element('div')
   info.append(element('strong',item.nombre+' · '+names[item.tipo]))
   const tag=item.tipo==='tag'&&home().tags.find(t=>t.id===item.tagId)
   if(tag)info.append(element('small',home().permisos.administrador&&tag.numero?String(tag.numero):tag.etiqueta))
   if(item.tipo==='llavero'&&item.numero)info.append(element('small',item.numero))
   if(!person)info.append(element('small',ownerOf(item)))
   info.append(element('small',date(item.desde)+' – '+date(item.hasta)),element('small',describe(item.horarios)))
   row.append(info,element('small',!item.activo?'Pausado':item.hasta<today()?'Vencido':'Programado'))
   if(current.puedeGuardar&&item.puedeEditar!==false)row.append(button('Editar regla',e=>{e.stopPropagation();edit(person,item)}))
   host.append(row)
  }
 }
 function render(message){
  if(!current)return
  list(target,null,message)
  if(viewer?.host.isConnected)list(viewer.host,viewer.person,message)
 }
 async function load(message=''){
  if(!active()||!home()||read)return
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
  }catch(error){
   if(task.signal.aborted||!active())return
   current=null
   for(const host of new Set([...hosts,viewer?.host])){
    if(!host?.isConnected)continue
    host.replaceChildren(element('p',['401','403'].includes(error.message)?'Tu cuenta no tiene permiso para consultar las reglas de acceso.':'No se pudieron consultar los accesos.'),button('Volver a consultar accesos',()=>load()))
   }
  }finally{if(task===read)read=null}
 }
 function attach(host,person){
  viewer={host,person}
  if(current)list(host,person)
  else load()
 }
 function edit(person,item){
  if(!active()||!home()||!current?.puedeGuardar)return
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
  for(const [key,label] of Object.entries(names))credential.add(new Option(label,key))
  credential.value=item?.tipo||'qr'
  credential.disabled=!!item
  const assignee=field(top,'Asignar a','personaId','select')
  assignee.add(new Option('Domicilio · Sin persona',''))
  for(const p of home().personas)assignee.add(new Option(p.nombre,p.id))
  assignee.value=item?.personaId??person?.id??''
  assignee.disabled=!!person
  const name=field(top,'Nombre del acceso','nombre','text',item?.nombre||'')
  name.maxLength=64
  name.required=true
  name.placeholder='Ej. Invitados de la fiesta'
  const tag=field(top,'Tag del domicilio','tagId','select')
  tag.add(new Option('Selecciona una tag',''))
  for(const t of home().tags){
   tag.add(new Option(home().permisos.administrador&&t.numero?String(t.numero):t.etiqueta,t.id))
  }
  tag.value=item?.tagId||''
  const number=field(top,'Número de llavero','numero','text',item?.numero||item?.etiqueta||'')
  number.inputMode='numeric'
  number.pattern='[0-9]{1,20}'
  number.maxLength=20
  const explain=element('small','El QR se reserva para su emisión posterior.')
  top.append(explain)
  credential.onchange=()=>{
   for(const [input,key] of [[tag,'tag'],[number,'llavero']]){
    input.parentElement.hidden=credential.value!==key
    input.required=credential.value===key
    input.disabled=credential.value!==key||!!item
   }
   explain.hidden=credential.value!=='qr'
  }
  credential.onchange()
  const start=field(top,'Válido desde','desde','date',item?.desde||today())
  const end=field(top,'Válido hasta','hasta','date',item?.hasta||today())
  start.required=end.required=true
  start.onchange=()=>{if(end.value<start.value)end.value=start.value;end.min=start.value}
  const schedules=element('div','','schedule-hours')
  function interval(h){
   const box=element('fieldset')
   const line=element('div','','schedule-days')
   box.append(element('legend','Días y horario'),line)
   const checks=days.map((day,index)=>{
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
   times.append(button('Quitar',()=>{if(schedules.childElementCount>1)box.remove();else fail('Deja al menos un horario.')}))
   box.read=()=>checks.flatMap((c,i)=>c.checked?[{dia:i+1,inicio:from.value,fin:until.value==='00:00'?'24:00':until.value}]:[])
   box.append(times)
   schedules.append(box)
  }
  const initial=item?groupHours(item.horarios):[{dias:[],inicio:'09:00',fin:'18:00'}]
  initial.forEach(interval)
  const enabled=element('label','','schedule-active')
  const check=element('input')
  check.type='checkbox'
  check.checked=item?.activo??true
  enabled.append(check,' Regla habilitada')
  const footer=element('footer')
  const review=element('button','Revisar regla','primary')
  review.type='submit'
  footer.append(review)
  form.append(schedules,button('Agregar horario',()=>interval({dias:[],inicio:'09:00',fin:'18:00'})),
    enabled,element('small','Hora del centro de México. Para cruzar la medianoche, usa 00:00 como fin del primer día y agrega la franja del día siguiente.'),footer)
  let busy=false
  dialog.oncancel=e=>{if(busy)e.preventDefault()}
  dialog.onclose=()=>{dialog.remove();if(modal===dialog)modal=null}
  form.onsubmit=e=>{
   e.preventDefault()
   if(!active()||busy)return
   if(!name.value.trim())return fail('Escribe un nombre para este acceso.')
   if(start.value>end.value)return fail('Revisa las fechas de vigencia.')
   if(assignee.selectedIndex<0)return fail('Selecciona una persona vigente o el domicilio.')
   const groups=[...schedules.children].map(box=>box.read())
   if(groups.some(hours=>!hours.length))return fail('Elige al menos un día en cada horario.')
   const hours=groups.flat().sort((a,b)=>a.dia-b.dia||a.inicio.localeCompare(b.inicio))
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
    tagId:type==='tag'?tag.value:null,numero:type==='llavero'&&!item?number.value:null,
    desde:start.value,hasta:end.value,horarios:hours,activo:check.checked,confirmar:true,solicitudId:crypto.randomUUID()}
   if(type==='tag'&&!tag.value)return fail('Selecciona una tag de esta vivienda.')
   if(item)Object.assign(payload,{id:item.id,version:item.version})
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
   const reference=type==='tag'?tag.selectedOptions[0].textContent:type==='llavero'?number.value:''
   preview.replaceChildren(element('h3',payload.nombre),element('p',ownerOf(payload)),element('p',names[type]+' '+reference),
    element('p',date(payload.desde)+' – '+date(payload.hasta)),element('p',describe(hours)),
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
 return {reset,attach,load}
}
