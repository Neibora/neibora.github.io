// Estas reglas no son órdenes de apertura ni credenciales operativas.
window.homeSchedules = function({root,uuid,active,signal,fetchHome,element,button,field,home,changed,canPhoto,openPhoto}){
 const target=root.querySelector('[data-grupo="accesos"]')
 if(!target)return
 const methods=()=>Array.isArray(current?.metodos)?current.metodos.filter(m=>
  m?.clave&&m.etiqueta&&Array.isArray(m.campos)&&Array.isArray(m.destinos)&&Array.isArray(m.operaciones)&&Array.isArray(m.puntos)):[]
 const assigned=(person,method)=>current?.accesos.some(a=>!a.independiente&&a.tipo===method.clave&&a.personaId===person.id)
 const supported=m=>{
  const r=m.reglas
  if(!r||!Array.isArray(r.dias)||!r.dias.length||!r.dias.every(d=>Number.isInteger(d)&&d>=1&&d<=7))return false
  const photo=m.campos.includes('foto')
  if(photo&&(!m.destinos.includes('persona')||!m.campos.includes('sinRestriccion')))return false
  if(!['desde','hasta','horarios'].every(key=>m.campos.includes(key)))return false
  if(!r.zonaHoraria||!Number.isInteger(r.maxFranjas)||r.maxFranjas<1||(!photo&&(!r.nombreMax||!m.campos.includes('nombre')))||!(r.horaMin<r.horaMax))return false
  if(m.campos.includes('numero')&&!r.numeroMax)return false
  return m.puntos.length===0 && m.campos.every(key=>['nombre','desde','hasta','horarios','activo','numero','tagId','foto','sinRestriccion','vigenciaDesde','vigenciaHasta','heredaHorario'].includes(key))
 }
 function options(person,item){
  const destination=person?'persona':'domicilio'
  return methods().filter(m=>!fingerprint(m)&&supported(m)&&m.destinos.includes(destination)&&(!person||m.reglas.heredaHorario!==false)&&
    (item?m.clave===item.tipo&&m.operaciones.includes('editar'):!m.campos.includes('foto')&&m.operaciones.includes('alta')))
 }
 const days=['Lun','Mar','Mié','Jue','Vie','Sáb','Dom']
 const full=['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo']
 const date=value=>value.split('-').reverse().join('/')
 const today=timeZone=>new Intl.DateTimeFormat('sv-SE',{timeZone}).format(new Date())
 let viewer,current,read,modal
 const ownerOf=rule=>rule.personaId==null?'Sin persona · Domicilio':home()?.personas.find(p=>p.id===rule.personaId)?.nombre||'Persona vinculada'
 // XOver personaliza toISOString con la hora local. Las fechas del formulario son días de calendario.
 const calendarDate=d=>[String(d.getUTCFullYear()).padStart(4,'0'),String(d.getUTCMonth()+1).padStart(2,'0'),String(d.getUTCDate()).padStart(2,'0')].join('-')
 function weekdays(first,last){
  const result=new Set()
  if(!first||!last||first>last)return result
  const date=new Date(first+'T00:00:00Z')
  const end=Date.parse(last+'T00:00:00Z')
  for(let i=0;i<7&&date.getTime()<=end;i++){
   result.add(date.getUTCDay()||7)
   date.setUTCDate(date.getUTCDate()+1)
  }
  return result
 }
 function bindDates(start,end,rules,refresh){
  start.required=end.required=true
  const update=()=>{
   end.min=start.value
   end.removeAttribute('max')
   if(start.value&&rules.maxDias){
    const last=new Date(start.value+'T00:00:00Z')
    last.setUTCDate(last.getUTCDate()+rules.maxDias-1)
    if(Number.isFinite(last.getTime())&&last.getUTCFullYear()<=9999)end.max=calendarDate(last)
   }
   refresh()
  }
  start.oninput=()=>{
   if(start.value&&end.value<start.value)end.value=start.value
   update()
  }
  end.oninput=update
  update()
 }

 const period=(from,to)=>from===to?date(from):date(from)+' – '+date(to)
 const describe=hours=>groupHours(hours).map(h=>
  (h.desde&&h.hasta?period(h.desde,h.hasta)+' · ':'')+h.dias.map(d=>days[d-1]).join(', ')+' · '+h.inicio+'–'+h.fin
 ).join(' / ')
 function groupHours(hours){
  const groups=new Map()
  for(const h of hours){
   const key=[h.desde,h.hasta,h.inicio,h.fin].join('|')
   if(!groups.has(key))groups.set(key,{desde:h.desde,hasta:h.hasta,inicio:h.inicio,fin:h.fin,dias:[]})
   groups.get(key).dias.push(h.dia)
  }
  return [...groups.values()]
 }
 function reset(){
  stopTracking()
  retrying=null
  read?.abort()
  read=null
  current=null
  modal?.close()
  target.replaceChildren()
  viewer?.host.replaceChildren()
  viewer?.hours.replaceChildren()
 }
 signal.addEventListener('abort',reset,{once:true})
 const personHours=person=>current?.horariosPersonas?.find(h=>h.personaId===person.id)
 const separate=item=>item.independiente===true
 const personalItems=person=>current.accesos.filter(item=>item.personaId===person.id&&!separate(item))
 const supportedForPerson=m=>supported(m)&&m.destinos.includes('persona')
 function summary(rule){
  if(rule?.conflicto)return 'Los horarios anteriores difieren. Se conservan hasta que administración resuelva el conflicto.'
  if(rule?.sinRestriccion===true)return 'Sin restricción horaria'
  if(!rule?.desde||!rule?.hasta||!rule.horarios?.length)return 'Horario no disponible'
  return (rule.horarios.every(h=>h.desde&&h.hasta)?'':period(rule.desde,rule.hasta)+' · ')+describe(rule.horarios)
 }
 function validity(item){
  if(!item.vigenciaDesde&&!item.vigenciaHasta)return ''
  return [item.vigenciaDesde?'Desde '+date(item.vigenciaDesde):'',item.vigenciaHasta?'Hasta '+date(item.vigenciaHasta):''].filter(Boolean).join(' · ')
 }
 function status(item,method){
  if(!item.activo)return 'En pausa'
  const day=today(method.reglas.zonaHoraria)
  if(item.vigenciaHasta&&item.vigenciaHasta<day)return 'Vencida'
  if(item.vigenciaDesde&&item.vigenciaDesde>day)return 'Próxima'
  return item.vigenteAhora===true?'Vigente ahora':item.vigenteAhora===false?'Fuera de horario':'Activa'
 }
 const fingerprint=m=>m.clave==='huella'&&m.destinos.includes('persona')&&m.operaciones.includes('consultar')
 function printState(person){
  const record=Array.isArray(current.huellas)&&current.huellas.find(h=>h.personaId===person.id)
  return record?.registrada===true?'Registrada':record?.registrada===false?'Sin registro':'Sin datos'
 }
 let selectedDevice
 function addDevice(tools,method){
  if(!tools||fingerprint(method))return
  const photo=method.campos.includes('foto')
  const guest=!photo&&current.puedeGuardar===true&&options(null).includes(method)
  const people=home().personas.filter(p=>{
   if(photo)return canPhoto(p)&&!p.tieneFoto
   const rule=personHours(p)
   return current.puedeGuardar===true&&rule&&!rule.conflicto&&options(p).includes(method)
  })
  const create=photo&&canPhoto(null)
  if(!people.length&&!guest&&!create)return
  const title=photo?'Agregar rostro':method.clave==='llavero'?'Agregar llavero':'Agregar '+method.etiqueta
  const snapshot=current
  tools.append(button(title,e=>{
   e.stopPropagation()
   if(!active()||current!==snapshot)return
   if(!people.length&&guest)return edit(null,null,method)
   if(!people.length&&create)return openPhoto(null)
   const dialog=modal=element('dialog','','home-panel schedule-editor device-picker')
   dialog.setAttribute('aria-label',title)
   const header=element('header'),content=element('section'),footer=element('footer')
   header.append(element('h2',title),button('Cerrar',()=>dialog.close()))
   const who=field(content,'Asignar a','destino','select')
   who.add(new Option('Selecciona una opción',''))
   if(guest)who.add(new Option('Sin persona · Horario propio','guest'))
   people.forEach((p,i)=>who.add(new Option(p.nombre,String(i))))
   if(create)who.add(new Option('Agregar persona','new'))
   const next=button('Continuar',event=>{
    event.stopPropagation()
    if(!active()||snapshot!==current||!who.value)return
    const person=people[Number(who.value)]
    dialog.close()
    if(photo)openPhoto(person||null)
    else if(person)credentialEditor(person,null,false,method)
    else if(guest)edit(null,null,method)
   },'primary')
   next.disabled=true
   who.onchange=()=>{next.disabled=!who.value}
   footer.append(next)
   content.append(footer)
   dialog.append(header,content)
   dialog.onclose=()=>{dialog.remove();if(modal===dialog)modal=null}
   document.body.append(dialog)
   dialog.showModal()
  },'primary add-device'))
 }
 function devices(host){
  const tools=host.previousElementSibling
  tools?.querySelector('.add-device')?.remove()
  host.replaceChildren()
  const available=methods().filter(m=>fingerprint(m)||m.clave==='tag'&&m.campos.includes('tagId')||supported(m))
  if(!available.length){
   host.append(element('small',current?'Sin dispositivos configurados.':'Catálogo no disponible.'))
   return false
  }
  const labels=new Map([['tag','Tags vehiculares'],['qr','QR'],['llavero','Llaveros'],['facial','Rostros'],['huella','Huellas']])
  const tabs=element('div','','device-options'),list=element('div','','device-list')
  tabs.setAttribute('role','group')
  tabs.setAttribute('aria-label','Tipo de dispositivo')
  host.append(tabs,list)
  const selected=available.find(m=>m.clave===selectedDevice)||available.find(m=>m.clave==='tag')||available[0]
  selectedDevice=selected.clave
  for(const m of available){
   const tab=button(labels.get(m.clave)||m.etiqueta,()=>{
    selectedDevice=m.clave
    changed()
    host.querySelector('[aria-pressed=true]')?.focus()
   })
   tab.setAttribute('aria-pressed',String(m===selected))
   tabs.append(tab)
  }
  if(selected.clave==='tag')return true
  addDevice(tools,selected)
  const entries=[]
  if(fingerprint(selected)){
   for(const p of home().personas)entries.push([p.nombre,printState(p)])
  }else{
   for(const a of current.accesos.filter(a=>a.tipo===selected.clave)){
    entries.push([[ownerOf(a),selected.campos.includes('foto')?'':a.nombre].filter(Boolean).join(' · '),
     separate(a)?'Autorización independiente':status(a,selected)])
   }
   if(selected.campos.includes('foto'))for(const p of home().personas){
    if(p.tieneFoto&&!assigned(p,selected))entries.push([p.nombre,'Foto guardada · Sin credencial personal'])
   }
  }
  if(!entries.length)list.append(element('p','Sin registros.'))
  for(const [label,state] of entries){
   const row=element('div','','device-record')
   row.append(element('strong',label),element('small',state))
   list.append(row)
  }
  return false
 }
 let syncTimer,syncRead,retrying=null
 function stopTracking(){
  clearTimeout(syncTimer)
  syncRead?.abort()
  syncRead=null
 }
 const syncMatches=(rule,state)=>state&&rule.version!==undefined&&state.version===rule.version
 function showSync(rule,attempt=0,readFailed=false){
  stopTracking()
  if(!viewer?.host.isConnected||!rule)return
  const {person,host,hours}=viewer
  const state=rule.sincronizacionFacial
  const valid=syncMatches(rule,state)
  const status=readFailed?'desconocido':valid?state.estado:'desconocido'
  const labels={pendiente:'Pendiente de sincronización',sincronizado:'Horario verificado en el lector',error:'No se sincronizó el horario',no_aplica:'Sin sincronización para esta versión'}
  const pending=status==='pendiente'
  const warning=status!=='sincronizado'&&status!=='no_aplica'
  const retry=status==='error'&&state.puedeReintentar===true&&!rule.conflicto&&current.puedeGuardarHorario===true&&rule.puedeEditar!==false
  const blocks=[host,hours].map(container=>container.querySelector('.sync-hours')).filter(Boolean)
  for(const box of blocks){
   box.replaceChildren()
   box.hidden=!state&&!readFailed
   if(box.hidden)continue
   box.dataset.status=status
   box.append(element('strong','Acceso facial · '+(Object.hasOwn(labels,status)?labels[status]:'Estado sin confirmar')))
   if(valid&&!readFailed&&state.mensaje)box.append(element('small',state.mensaje))
   if(warning)box.append(element('small','El lector podría seguir aplicando el horario anterior.'))
   if(retry){
    const action=button('Reintentar sincronización',()=>retrySchedule(person,rule))
    action.disabled=!!retrying
    box.append(action)
   }
   if(warning){
    const check=button('Consultar estado',()=>load())
    check.disabled=!!retrying
    box.append(check)
   }
  }
  if(!pending||attempt>=6||!blocks.length||retrying)return
  syncTimer=setTimeout(async()=>{
   const visible=()=>active()&&viewer?.host===host&&host.isConnected&&personHours(person)===rule&&!read&&!retrying
   if(!visible()||!blocks.some(box=>!box.closest('[hidden]')))return
   if(modal?.open||document.hidden)return showSync(rule,attempt+1)
   const task=syncRead=new AbortController()
   try{
    const response=await fetchHome({accesos:1},task.signal)
    if([401,403].includes(response.status)&&visible()&&!task.signal.aborted)return load()
    if(!response.ok)throw Error()
    const data=await response.json()
    if(!visible()||task.signal.aborted)return
    if(modal?.open)return showSync(rule,attempt+1)
    if(data.ok!==true||neiboraUid(data)!==uuid||!Array.isArray(data.horariosPersonas))throw Error()
    const next=data.horariosPersonas.find(h=>h.personaId===person.id)
    if(!next||next.version!==rule.version||!syncMatches(next,next.sincronizacionFacial))return load()
    if(current.puedeGuardarHorario!==data.puedeGuardarHorario||rule.puedeEditar!==next.puedeEditar||rule.conflicto!==next.conflicto)return load()
    rule.sincronizacionFacial=next.sincronizacionFacial
    showSync(rule,attempt+1)
   }catch{
    if(!task.signal.aborted&&visible())showSync(rule,attempt+1,true)
   }finally{if(syncRead===task)syncRead=null}
  },Math.min(15000,3000*(attempt+1)))
 }
 async function retrySchedule(person,rule){
  const state=rule.sincronizacionFacial
  if(!active()||retrying||!viewer?.host.isConnected||viewer.person!==person||personHours(person)!==rule||
   !syncMatches(rule,state)||state.estado!=='error'||state.puedeReintentar!==true||
   current.puedeGuardarHorario!==true||rule.conflicto||rule.puedeEditar===false)return
  const session=retrying={rule}
  showSync(rule)
  let message=''
  try{
   await writeRule({accion:'reintentarHorarioFacial',personaId:person.id,version:rule.version})
  }catch(error){
   message=error.message==='409'?'Cambió la versión del horario. Revisa la ficha actualizada.':'No se pudo confirmar el reintento. Consulta el estado antes de repetirlo.'
  }finally{
   if(retrying===session){
    retrying=null
    if(active()&&personHours(person)===rule)await load(viewer?.person===person?message:'',person)
   }
  }
 }
 function renderPerson(message=''){
  if(!viewer?.host.isConnected)return
  const {person,host,hours,go,extra}=viewer
  host.replaceChildren()
  hours.replaceChildren()
  extra(methods())
  const rule=personHours(person)
  const methodsAvailable=methods().filter(supportedForPerson)
  const items=personalItems(person)
  const note=element('div','','inherited-hours')
  note.append(element('strong','Horario de la persona'),element('small',summary(rule)),button('Ver horarios',go))
  host.append(note)
  if(rule){
   for(const pane of [host,hours]){
    const box=element('div','','sync-hours')
    box.setAttribute('role','status')
    pane.append(box)
   }
   showSync(rule)
  }
  if(message)for(const pane of [host,hours])pane.prepend(element('p',message,'notice'))
  const tools=element('div','','tools')
  tools.append(element('h5','Credenciales'))
  if(rule&&!rule.conflicto&&current.puedeGuardar===true&&options(person).length)
   tools.append(button('Asignar credencial',e=>{e.stopPropagation();credentialEditor(person)},'primary'))
  host.append(tools)
  if(methods().some(fingerprint)){
   const row=element('article','','credential-row')
   row.append(element('strong','Huellas'),element('small',printState(person)))
   host.append(row)
  }
  if(!methods().some(fingerprint)&&!methodsAvailable.length)host.append(element('p','Sin métodos disponibles.'))
  if(rule){
   hours.append(element('p',summary(rule),rule.conflicto?'notice error':'schedule-summary'))
   if(!rule.conflicto&&current.puedeGuardarHorario===true&&rule.puedeEditar!==false&&scheduleRules())
    hours.append(button('Editar horario',e=>{e.stopPropagation();edit(person,rule)},'primary'))
   hours.append(element('p','Se aplica a las credenciales personales actuales y futuras. Se conservan sus pausas y vigencias.'))
  }else hours.append(element('p','Horario no disponible para esta persona.'))
  for(const item of items){
   const method=methodsAvailable.find(m=>m.clave===item.tipo)
   if(!method)continue
   const row=element('article','','credential-row'),info=element('div')
   const name=method.campos.includes('foto')?method.etiqueta:[method.etiqueta,item.nombre].filter(Boolean).join(' · ')
   info.append(element('strong',name))
   const tag=method.campos.includes('tagId')&&home().tags.find(t=>t.id===item.tagId)
   if(tag)info.append(element('small',home().permisos.administrador&&tag.numero?String(tag.numero):tag.etiqueta))
   if(method.campos.includes('numero')&&item.numero)info.append(element('small',item.numero))
   if(validity(item))info.append(element('small',validity(item)))
   info.append(element('small',item.heredaHorario?'Horario de la persona':summary(item)))
   const state=element('small',status(item,method),'credential-state')
   row.append(info,state)
   const actions=element('span','','credential-actions')
   if(rule&&current.puedeGuardar===true&&item.puedeEditar!==false&&method.operaciones.includes('editar')){
    if(item.heredaHorario&&method.reglas.heredaHorario!==false&&!rule.conflicto&&!method.campos.includes('foto')){
     actions.append(button('Editar',e=>{e.stopPropagation();credentialEditor(person,item)}))
     if(method.operaciones.includes('reemplazar'))actions.append(button('Reemplazar',e=>{e.stopPropagation();credentialEditor(person,item,true)}))
    }
    if(method.operaciones.includes('desactivar')&&(item.activo||item.heredaHorario&&!rule.conflicto&&(!method.campos.includes('foto')||person.tieneFoto)))
     actions.append(button(item.activo?'Desactivar':'Reactivar',()=>changeState(person,item,method),item.activo?'danger':''))
   }
   if(actions.childElementCount)row.append(actions)
   host.append(row)
   const line=element('div','','schedule-credential')
   line.append(element('strong',name),element('small',[status(item,method),validity(item)].filter(Boolean).join(' · ')))
   if(!item.heredaHorario||rule?.conflicto)line.append(element('small',summary(item)))
   hours.append(line)
  }
  if(current.accesos.some(a=>a.personaId===person.id&&separate(a)))
   for(const pane of [host,hours])pane.append(element('small','Los puntos con autorización independiente se administran por separado.'))
 }
 function list(host,message=''){
  const tools=element('div','','tools')
  tools.append(element('h2','Accesos sin persona'),button('Actualizar accesos',()=>load()))
  if(current.puedeGuardar&&options(null).length)tools.append(button('Nuevo acceso',e=>{e.stopPropagation();edit(null)},'primary'))
  host.replaceChildren(tools)
  if(message)host.append(element('p',message,'notice'))
  const configured=methods().filter(m=>supported(m)&&m.destinos.includes('domicilio')&&!m.campos.includes('foto'))
  if(!configured.length){host.append(element('p','Sin métodos programables disponibles.'));return}
  host.append(element('small','Invitados, eventos y proveedores tienen horario propio. Las reglas se guardan en Neibora.'))
  const items=current.accesos.filter(item=>item.personaId==null&&!separate(item)&&configured.some(m=>m.clave===item.tipo))
  if(!items.length)host.append(element('p','Sin accesos programados.'))
  for(const item of items){
   const config=configured.find(m=>m.clave===item.tipo)
   const row=element('article'),info=element('div')
   info.append(element('strong',item.nombre+' · '+config.etiqueta))
   const tag=config.campos.includes('tagId')&&home().tags.find(t=>t.id===item.tagId)
   if(tag)info.append(element('small',home().permisos.administrador&&tag.numero?String(tag.numero):tag.etiqueta))
   if(config.campos.includes('numero')&&item.numero)info.append(element('small',item.numero))
   info.append(element('small',summary(item)))
   row.append(info,element('small',!item.activo?'Pausado':item.hasta&&item.hasta<today(config.reglas.zonaHoraria)?'Vencido':'Programado'))
   if(current.puedeGuardar&&item.puedeEditar!==false&&options(null,item).length)row.append(button('Editar regla',e=>{e.stopPropagation();edit(null,item)}))
   host.append(row)
  }
  if(current.accesos.some(separate))host.append(element('small','Los puntos con autorización independiente se administran por separado.'))
 }
 function render(message){
  if(!current)return
  list(target,message)
  renderPerson(message)
 }
 async function load(message='',scheduleOwner=null){
  if(!active()||!home()||read)return
  stopTracking()
  current=null
  changed()
  viewer?.extra([])
  const task=read=new AbortController()
  const hosts=[target]
  if(viewer?.host.isConnected)hosts.push(viewer.host,viewer.hours)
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
   for(const host of new Set([...hosts,viewer?.host,viewer?.hours])){
    if(!host?.isConnected)continue
    host.replaceChildren(element('p',['401','403'].includes(error.message)?'Tu cuenta no tiene permiso para consultar las reglas de acceso.':'No se pudieron consultar los accesos.'),button('Volver a consultar accesos',()=>load('',scheduleOwner)))
    if(scheduleOwner&&host!==target&&viewer?.person===scheduleOwner)
     host.prepend(element('p',[message,'No se confirmó el horario en el lector. Podría seguir vigente el anterior.'].filter(Boolean).join(' '),'notice error'))
   }
  }finally{if(task===read)read=null}
 }
 function attach(host,person,extra,hours,go){
  stopTracking()
  viewer={host,person,extra,hours,go}
  if(current)renderPerson()
  else if(read){for(const pane of [host,hours])pane.replaceChildren(element('p','Consultando accesos…'))}
  else load()
 }
 function scheduleRules(){
  const r=current?.reglasHorario
  if(!r||!Array.isArray(r.dias)||!r.dias.length||!r.dias.every(d=>Number.isInteger(d)&&d>=1&&d<=7))return
  if(r.zonaHoraria&&Number.isInteger(r.maxFranjas)&&r.maxFranjas>0&&r.horaMin<r.horaMax)return r
 }
 async function writeRule(payload){
  const response=await fetchHome(null,signal,{...payload,confirmar:true,solicitudId:crypto.randomUUID()})
  if(!response.ok)throw Error(String(response.status))
  const result=await response.json()
  if(result.ok!==true||!active())throw Error()
 }
 async function changeState(person,item,method){
  if(!active()||!current?.puedeGuardar||!personalItems(person).includes(item))return
  const text=item.activo?'Desactivar':'Reactivar'
  if(!confirm('¿'+text+' '+method.etiqueta+' para esta persona en Neibora?'))return
  const host=viewer.host
  const controls=[...host.querySelectorAll('button')]
  controls.forEach(b=>b.disabled=true)
  try{
   await writeRule({accion:'guardarAccesoProgramado',id:item.id,version:item.version,activo:!item.activo})
   await load('Credencial '+(item.activo?'desactivada':'reactivada')+' en Neibora.')
  }catch{
   if(active())await load('No se confirmó el cambio. Verifica el estado de la credencial.')
  }
 }
 function credentialEditor(person,item,replace=false,fixed){
  const rule=personHours(person)
  if(!active()||!current?.puedeGuardar||!rule||rule.conflicto)return
  const choices=options(person,item).filter(m=>(!fixed||fixed===m)&&!m.campos.includes('foto')&&(!replace||m.operaciones.includes('reemplazar')))
  if(!choices.length)return
  const dialog=modal=element('dialog','','home-panel schedule-editor credential-editor')
  const header=element('header'),content=element('section'),form=element('form'),preview=element('div')
  const close=button('Cerrar',()=>dialog.close())
  const title=replace?'Reemplazar credencial':item?'Editar credencial':'Asignar credencial'
  dialog.setAttribute('aria-label',title)
  header.append(element('h2',title),close)
  const notice=element('p','','notice error')
  notice.setAttribute('role','alert')
  const fail=text=>{notice.textContent=text;dialog.scrollTop=0}
  const grid=element('div','','schedule-grid')
  form.append(grid)
  const type=field(grid,'Credencial','tipo','select')
  choices.forEach(m=>type.add(new Option(m.etiqueta,m.clave)))
  type.disabled=!!item||!!fixed
  const name=field(grid,'Nombre del acceso','nombre','text',item?.nombre||'')
  name.required=true
  const tag=field(grid,'Tag del domicilio','tagId','select')
  tag.add(new Option('Selecciona una tag',''))
  for(const t of home().tags){
   if(replace&&item.tagId===t.id)continue
   tag.add(new Option(home().permisos.administrador&&t.numero?String(t.numero):t.etiqueta,t.id))
  }
  if(item&&!replace)tag.value=item.tagId||''
  const number=field(grid,'Número de credencial','numero','text',replace?'':item?.numero||'')
  number.inputMode='numeric'
  const start=field(grid,'Vigencia desde (opcional)','vigenciaDesde','date',item?.vigenciaDesde||'')
  const end=field(grid,'Vigencia hasta (opcional)','vigenciaHasta','date',item?.vigenciaHasta||'')
  start.onchange=()=>{end.min=start.value}
  start.onchange()
  const note=element('p','','schedule-summary')
  let method,busy=false
  type.onchange=()=>{
   method=choices.find(m=>m.clave===type.value)
   name.maxLength=method.reglas.nombreMax
   for(const [control,key] of [[number,'numero'],[tag,'tagId']]){
    const shown=method.campos.includes(key)
    control.parentElement.hidden=!shown
    control.disabled=!shown||!!item&&!replace
    control.required=shown&&!control.disabled
   }
   if(method.campos.includes('numero')){
    number.maxLength=method.reglas.numeroMax
    number.pattern='[0-9]{1,'+method.reglas.numeroMax+'}'
   }
   start.disabled=end.disabled=replace
   note.textContent='Hereda el horario de la persona · '+summary(rule)
  }
  type.onchange()
  const footer=element('footer'),review=element('button','Revisar credencial','primary')
  review.type='submit'
  footer.append(review)
  form.append(note,element('small','La vigencia solo limita esta credencial. Los horarios se administran en la ficha de la persona.'),footer)
  dialog.oncancel=e=>{if(busy)e.preventDefault()}
  dialog.onclose=()=>{dialog.remove();if(modal===dialog)modal=null}
  form.onsubmit=e=>{
   e.preventDefault()
   if(busy||!active()||rule!==personHours(person))return
   if(!name.value.trim())return fail('Escribe un nombre para este acceso.')
   if(start.value&&end.value&&end.value<start.value)return fail('Revisa la vigencia de la credencial.')
   const payload={accion:'guardarAccesoProgramado',tipo:method.clave,personaId:person.id,nombre:name.value.trim(),
    heredaHorario:true,activo:item?.activo??true,vigenciaDesde:start.value||null,vigenciaHasta:end.value||null}
   if(item)Object.assign(payload,{id:item.id,version:item.version})
   if(replace)payload.reemplazar=true
   if(method.campos.includes('tagId'))payload.tagId=tag.value
   if(method.campos.includes('numero')&&!number.disabled)payload.numero=number.value
   const back=button('Corregir',()=>{form.hidden=false;preview.hidden=true;notice.textContent=''})
   const save=button('Guardar credencial',async()=>{
    if(busy||!active()||rule!==personHours(person))return
    busy=back.disabled=save.disabled=close.disabled=true
    try{
     await writeRule(payload)
     dialog.close()
     await load('Credencial guardada en Neibora.')
    }catch(error){
     if(!active())return
     busy=close.disabled=false
     if(['400','422'].includes(error.message)){
      back.disabled=false
      fail('Revisa los datos y la vigencia de la credencial.')
     }else{
      dialog.close()
      await load(error.message==='409'?'La credencial ya está asignada o cambió. Revisa el listado.':'No se pudo confirmar la operación. Revisa las credenciales.')
     }
    }
   },'primary')
   const actions=element('footer')
   actions.append(back,save)
   form.hidden=true
   preview.hidden=false
   const reference=payload.tagId?tag.selectedOptions[0]?.textContent:payload.numero
   preview.replaceChildren(element('h3',payload.nombre),element('p',[person.nombre,method.etiqueta,reference].filter(Boolean).join(' · ')),
    element('p',note.textContent),element('small',validity(payload)),element('small',(payload.activo?'':'La credencial seguirá en pausa. ')+'Solo se guardará en Neibora.'),actions)
   dialog.scrollTop=0
   back.focus()
  }
  content.append(notice,form,preview)
  dialog.append(header,content)
  document.body.append(dialog)
  dialog.showModal()
 }
 function edit(person,item,fixed){
  const personal=!!person
  if(!active()||!home()||!current)return
  if(personal&&(!current.puedeGuardarHorario||item!==personHours(person)||item.conflicto||!scheduleRules()))return
  if(!personal&&(!current.puedeGuardar||item?.personaId||item?.independiente))return
  const choices=personal?[]:options(null,item).filter(m=>!fixed||fixed===m)
  if(!personal&&!choices.length)return
  let method,rules
  const dialog=modal=element('dialog','','home-panel schedule-editor')
  const header=element('header'),content=element('section'),form=element('form'),preview=element('div')
  const close=button('Cerrar',()=>dialog.close())
  const title=personal?'Horario de la persona':item?'Editar regla':'Nuevo acceso'
  dialog.setAttribute('aria-label',title)
  header.append(element('h2',title),close)
  const notice=element('p','','notice error')
  notice.setAttribute('role','alert')
  const fail=text=>{notice.textContent=text;dialog.scrollTop=0}
  const top=element('div','','schedule-grid')
  form.append(top)
  const credential=field(top,'Credencial','tipo','select')
  for(const config of choices)credential.add(new Option(config.etiqueta,config.clave))
  credential.disabled=!!item||!!fixed
  credential.parentElement.hidden=personal
  const assignee=field(top,'Asignar a','personaId','select')
  assignee.disabled=true
  assignee.parentElement.hidden=true
  const name=field(top,'Nombre del acceso','nombre','text',item?.nombre||'')
  name.required=!personal
  name.parentElement.hidden=personal
  name.disabled=personal
  if(personal)name.value='Horario de la persona'
  name.placeholder='Ej. Invitados de la fiesta'
  const tag=field(top,'Tag del domicilio','tagId','select')
  tag.add(new Option('Selecciona una tag',''))
  for(const t of home().tags){
   tag.add(new Option(home().permisos.administrador&&t.numero?String(t.numero):t.etiqueta,t.id))
  }
  tag.value=item?.tagId||''
  const number=field(top,'Número de credencial','numero','text',item?.numero||item?.etiqueta||'')
  number.inputMode='numeric'
  const common=element('div','','schedule-grid')
  const start=field(common,'Válido desde','desde','date',item?.desde||'')
  const end=field(common,'Válido hasta','hasta','date',item?.hasta||'')
  const schedules=element('div','','schedule-hours')
  function interval(h){
   if(schedules.childElementCount>=rules.maxFranjas)return fail('Se alcanzó el máximo de franjas.')
   const box=element('fieldset')
   const line=element('div','','schedule-days')
   box.append(element('legend','Días y horario'))
   let begin=start,finish=end
   if(rules.fechasPorFranja===true){
    const dates=element('div','','schedule-grid schedule-dates')
    begin=field(dates,'Válido desde','desde','date',h.desde||start.value)
    finish=field(dates,'Válido hasta','hasta','date',h.hasta||end.value)
    box.append(dates)
   }
   box.append(line)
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
   let automatic=null
   line.onchange=()=>{automatic=null}
   box.updateDays=()=>{
    const allowed=weekdays(begin.value,finish.value)
    if(automatic)automatic.checked=false
    automatic=null
    for(const [i,input] of checks.entries()){
     input.disabled=!allowed.has(rules.dias[i])
     input.parentElement.title=input.disabled?'Fuera del período':''
     if(input.disabled)input.checked=false
     if(!input.disabled&&begin.value===finish.value&&!input.checked){
      input.checked=true
      automatic=input
     }
    }
   }
   if(begin!==start)bindDates(begin,finish,rules,box.updateDays)
   else box.updateDays()

   const times=element('div','','schedule-times')
   const from=field(times,'Desde','inicio','time',h.inicio)
   const until=field(times,'Hasta','fin','time',h.fin==='24:00'?'00:00':h.fin)
   from.required=until.required=true
   from.min=rules.horaMin
   from.max=rules.horaMax==='24:00'?'23:59':rules.horaMax
   if(rules.horaMax!=='24:00')until.max=rules.horaMax
   times.append(button('Quitar',()=>{if(schedules.childElementCount>1)box.remove();else fail('Deja al menos un horario.')}))
   box.read=()=>checks.flatMap((c,i)=>c.checked&&!c.disabled?[{
    dia:rules.dias[i],inicio:from.value,fin:until.value==='00:00'?'24:00':until.value,
    ...(begin===start?{}:{desde:begin.value,hasta:finish.value})
   }]:[])
   box.append(times)
   schedules.append(box)
  }
  const enabled=element('label','','schedule-active')
  const check=element('input')
  check.type='checkbox'
  check.checked=item?.activo??true
  enabled.append(check,' Regla habilitada')
  const add=button('Agregar horario',()=>{
   const h=emptyHours()
   const last=schedules.lastElementChild?.querySelector('input[name="hasta"]')?.value
   if(last&&last<'9999-12-31'){
    const next=new Date(last+'T00:00:00Z')
    next.setUTCDate(next.getUTCDate()+1)
    h.desde=h.hasta=calendarDate(next)
   }
   interval(h)
  })
  const limits=element('small')
  const toggle=element('label','','schedule-active'),restricted=element('input')
  restricted.type='checkbox'
  restricted.checked=item?.sinRestriccion!==true
  toggle.append(restricted,' Restringir por días y horario')
  toggle.hidden=!personal
  restricted.onchange=()=>{
   const hide=personal&&!restricted.checked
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
   const next=personal?{campos:[],operaciones:[],reglas:scheduleRules()}:choices.find(c=>c.clave===credential.value)
   if(!next)return
   const first=!method
   method=next
   rules=method.reglas
   const assigned=first?(item?.personaId??person?.id??''):assignee.value
   assignee.replaceChildren()
   if(!person&&method.destinos.includes('domicilio'))assignee.add(new Option('Domicilio · Sin persona',''))
   if(personal)assignee.add(new Option(person.nombre,person.id))
   assignee.value=assigned
   if(!personal)name.maxLength=rules.nombreMax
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
   if(first&&(!item||personal&&item.sinRestriccion))start.value=end.value=today(rules.zonaHoraria)
   schedules.replaceChildren()
   if(rules.fechasPorFranja===true)common.remove()
   else{
    top.after(common)
    bindDates(start,end,rules,()=>{for(const box of schedules.children)box.updateDays()})
   }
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
  if(personal)form.prepend(element('p',person.nombre))
  form.append(toggle,schedules,add,enabled,limits,footer)
  let busy=false
  dialog.oncancel=e=>{if(busy)e.preventDefault()}
  dialog.onclose=()=>{dialog.remove();if(modal===dialog)modal=null}
  form.onsubmit=e=>{
   e.preventDefault()
   if(!active()||busy)return
   if(!name.value.trim())return fail('Escribe un nombre para este acceso.')
   if(!personal&&name.value.trim().length>rules.nombreMax)return fail('Revisa la longitud del nombre.')
   if(rules.fechasPorFranja!==true&&item?.horarios?.some(h=>h.desde&&h.desde!==item.desde||h.hasta&&h.hasta!==item.hasta))
    return fail('Este horario tiene fechas independientes. Vuelve a consultar los accesos antes de editarlo.')
   if(assignee.selectedIndex<0)return fail('Selecciona una persona vigente o el domicilio.')
   const unlimited=personal&&!restricted.checked
   const groups=unlimited?[]:[...schedules.children].map(box=>box.read())
   if(groups.some(hours=>!hours.length))return fail('Elige al menos un día en cada horario.')
   const hours=groups.flat().sort((a,b)=>a.dia-b.dia||a.inicio.localeCompare(b.inicio))
   if(hours.length>rules.maxFranjas)return fail('Se superó el máximo de franjas semanales.')
   if(hours.some(h=>!rules.dias.includes(h.dia)||h.inicio<rules.horaMin||h.fin>rules.horaMax))return fail('El horario está fuera de los límites del coto.')
   const separate=rules.fechasPorFranja===true
   const desde=separate?hours.map(h=>h.desde).sort()[0]:start.value
   const hasta=separate?hours.map(h=>h.hasta).sort().at(-1):end.value
   for(const [i,h] of hours.entries()){
    if(h.fin<=h.inicio)return fail('El fin de cada horario debe ser posterior al inicio.')
    if(!weekdays(h.desde||desde,h.hasta||hasta).has(h.dia))return fail('Revisa los días de cada período.')
    for(const other of hours.slice(0,i)){
     if(other.dia!==h.dia||other.fin<=h.inicio)continue
     const first=separate&&other.desde>h.desde?other.desde:h.desde||desde
     const last=separate&&other.hasta<h.hasta?other.hasta:h.hasta||hasta
     if(weekdays(first,last).has(h.dia))return fail('Hay horarios que se superponen el '+full[h.dia-1].toLowerCase()+'.')
    }
   }
   let payload
   if(personal){
    payload={accion:'guardarHorarioPersona',personaId:person.id,version:item.version,sinRestriccion:unlimited,
     desde:unlimited?null:desde,hasta:unlimited?null:hasta,horarios:hours}
   }else{
    payload={accion:'guardarAccesoProgramado',tipo:credential.value,nombre:name.value.trim(),personaId:null,
     tagId:method.campos.includes('tagId')?tag.value:null,numero:method.campos.includes('numero')&&!item?number.value:null,
     desde,hasta,horarios:hours,activo:check.checked}
    if(method.campos.includes('tagId')&&!tag.value)return fail('Selecciona una tag de esta vivienda.')
    if(item)Object.assign(payload,{id:item.id,version:item.version})
   }
   const actions=element('footer')
   const back=button('Corregir',()=>{form.hidden=false;preview.hidden=true;notice.textContent=''})
   const save=button('Guardar regla',async()=>{
    if(busy||!active())return
    busy=back.disabled=save.disabled=close.disabled=true
    try{
     await writeRule(payload)
     dialog.close()
     await load(personal?'Horario guardado en Neibora.':'Regla guardada sin envío a equipos.',person)
    }catch(error){
     if(!active())return
     busy=close.disabled=false
     if(['401','403'].includes(error.message)){
      reset()
      await load()
      return
     }
     if(personal&&!['400','422'].includes(error.message)){
      dialog.close()
      await load(error.message==='409'?'El horario cambió. Revisa la versión actual antes de editar.':'No se confirmó el guardado. Comprueba el horario antes de repetirlo.',person)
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
   preview.replaceChildren(element('h3',personal?title:payload.nombre),element('p',ownerOf(payload)),element('p',personal?'Las credenciales personales heredarán este horario.':method.etiqueta+' '+reference),
    element('p',unlimited?'Sin restricción horaria':(separate?'':period(desde,hasta)+' · ')+describe(hours)),
    element('small',personal?'Se respetarán las pausas y vigencias. Si tienes acceso facial vinculado a puertas generales, se solicitará sincronizar su horario.':(payload.activo?'Regla habilitada. ':'Regla en pausa. ')+'No se enviará a ningún equipo.'),actions)
   dialog.scrollTop=0
   back.focus()
  }
  content.append(notice,form,preview)
  dialog.append(header,content)
  document.body.append(dialog)
  dialog.showModal()
 }
 root.querySelector('[data-tab="accesos"]').addEventListener('click',()=>load(),{signal})
 return {reset,attach,load,methods,assigned,devices}
}
