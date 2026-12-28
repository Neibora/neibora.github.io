// El menú se transforma por separado y puede reemplazarse mientras la ficha sigue abierta.
(()=>{
 'use strict'
 const keys=['calle','numero','interior','codigoPostal','tipo','estatus']
 const same=(a,b)=>keys.every(k=>a[k]===b[k])
 function serialize(uuid,{accion,solicitudId,domicilio}){
  const doc=document.implementation.createDocument(null,'Domicilios')
  const root=doc.documentElement
  root.setAttribute('accion',accion)
  root.setAttribute('solicitudId',solicitudId)
  const row=doc.createElement('Domicilio')
  row.setAttribute('uuid',uuid)
  for(const key of ['version',...keys])row.setAttribute(key,domicilio[key]??'')
  root.append(row)
  return new XMLSerializer().serializeToString(doc)
 }
 let current
 const ns={state:xo.spaces.state,initial:'http://panax.io/state/initial',prev:'http://panax.io/state/previous'}
 for(const prefix of ['initial','prev'])xo.spaces[prefix]??=ns[prefix]
 const models=new WeakMap()
 const attrs=node=>new Map([...node.attributes].filter(a=>!a.namespaceURI).map(a=>[a.name,a.value]))
 function mark(node,prefix,key,value){
  const uri=ns[prefix]
  if(value==null)node.removeAttributeNS(uri,key)
  else if(node.getAttributeNS(uri,key)!==value)node.setAttributeNS(uri,prefix+':'+key,value)
 }
 // Las bajas quedan fuera del árbol visible. La misma ficha puede volver a renderizarse.
 function track(model){
  if(models.has(model))return models.get(model)
  const rows='Domicilio,Contactos > Contacto,Residentes > Residente,Mascotas > Mascota,Vehiculos > Vehiculo,Emergencia,Preferencias,Notas'
  const original=new Map([...model.querySelectorAll(rows)].map(row=>[row,attrs(row)]))
  const deleted=new Set()
  const added=new Set()
  const dirty=new Set()
  function reconcile(row,key,old){
   const start=original.get(row)
   if(!start)return
   const address=row.localName==='Domicilio'
   const value=address?(row.getAttribute(key)??'').trim():row.getAttribute(key)
   const first=start.get(key)??null
   if(value===first){
    mark(row,'initial',key,null)
    mark(row,'prev',key,null)
   }else{
    mark(row,'initial',key,first??'')
    mark(row,'prev',key,old??'')
   }
   flag(row)
  }
  function flag(row){
   const changed=added.has(row)||deleted.has(row)||[...row.attributes].some(a=>a.namespaceURI===ns.initial)
   if(changed)dirty.add(row)
   else dirty.delete(row)
   mark(row,'state','dirty',changed?'true':null)
   mark(model,'state','dirty',dirty.size?'true':null)
  }
  function structure(){
   const present=new Set(model.querySelectorAll(rows))
   for(const row of new Set([...original.keys(),...added,...present])){
    const exists=present.has(row)
    if(!exists&&original.has(row))deleted.add(row)
    else deleted.delete(row)
    if(exists&&!original.has(row))added.add(row)
    else added.delete(row)
    mark(row,'state','new',added.has(row)?'true':null)
    mark(row,'state','delete',deleted.has(row)?'true':null)
    flag(row)
   }
  }
  // El evento change de XOver no siempre conserva el atributo cuando ya fue retirado.
  const observer=new MutationObserver(records=>{
   if(records.some(r=>r.type==='childList')){structure();paint()}
   for(const r of records){
    if(r.type!=='attributes'||r.attributeNamespace)continue
    const row=r.target,key=r.attributeName
    if(!original.has(row)||row.localName==='Domicilio'&&!keys.includes(key))continue
    if(row.getAttribute(key)!==r.oldValue)reconcile(row,key,r.oldValue)
    if(row===current?.row)current.reflect(key)
   }
  })
  observer.observe(model,{attributes:true,attributeOldValue:true,childList:true,subtree:true})
  const tracker={deleted,accept(row,data){
   this.baseline=data
   original.set(row,attrs(row))
   for(const key of keys){
    mark(row,'initial',key,null)
    mark(row,'prev',key,null)
   }
   flag(row)
  }}
  models.set(model,tracker)
  return tracker
 }
 xo.listener.on('change::Domicilio/@state:dirty',()=>paint())
 function paint(target=document){
  const state=current?.state()||'hidden'
  for(const button of target?.querySelectorAll?.('[data-home-save]')||[]){
   button.hidden=state!=='dirty'
   button.disabled=state!=='dirty'
   button.dataset.state=state
   button.setAttribute('aria-busy',String(state==='saving'))
   const caption=button.querySelector('span')
   const text=state==='saving'?'Guardando…':'Guardar'
   if(caption&&caption.textContent!==text)caption.textContent=text
  }
 }
 xo.listener.on('transform::menu',({result})=>paint(result))
 xo.listener.on('render',()=>paint())
 document.addEventListener('click',e=>{
  if(!e.target.closest('[data-home-save]'))return
  e.preventDefault()
  current?.save()
 })
 window.homeAddress=({root,uuid,active,signal,element,button})=>{
  const group=root.querySelector('.address-fields')
  if(!group)return
  const fields=Object.fromEntries(keys.map(k=>[k,group.querySelector('[xo-slot="'+k+'"]')]))
  if(keys.some(k=>!fields[k]))return
  const model=xo.stores['#vista-domicilios'].document.documentElement
  const row=model.querySelector(':scope > Domicilio')
  if(!row||neiboraUid(row)!==uuid)return
  const changes=track(model)
  const note=element('output','','address-feedback')
  note.setAttribute('role','status')
  const hint=group.nextElementSibling
  ;(hint||group).after(note)
  for(const [key,max] of Object.entries({calle:255,numero:20,interior:20,codigoPostal:5}))fields[key].maxLength=max
  fields.codigoPostal.pattern='[0-9]{5}'
  fields.codigoPostal.inputMode='numeric'
  let baseline=changes.baseline,granted=false,readOnly=false,busy=false,pending
  const live=()=>active()&&group.isConnected&&current===editor
  const values=()=>Object.fromEntries(keys.map(k=>[k,(row.getAttribute(k)??'').trim()]))
  const changed=()=>baseline&&row.hasAttributeNS(ns.state,'dirty')
  const state=()=>!live()||!granted||row.parentNode!==model?'hidden':busy?'saving':changed()?'dirty':'clean'
  function sync(){
   group.disabled=!granted||busy
   if(hint)hint.style.display=readOnly?'':'none'
   paint()
  }
  function address(data){
   const row=data?.domicilio
   if(data?.permisos?.administrador!==true||data.permisos.guardarDomicilio!==true||
      !row?.version||keys.some(k=>!Object.hasOwn(row,k)))return null
   return {...Object.fromEntries(keys.map(k=>[k,String(row[k]??'').trim()])),version:row.version}
  }
  function reflect(k){
    if(!live()||!baseline)return
    const value=row.getAttribute(k)??''
    const field=fields[k]
    if(field.tagName==='SELECT'&&![...field.options].some(o=>!o.value))field.add(new Option('Seleccionar…',''),0)
    if(field.tagName==='SELECT'&&![...field.options].some(o=>o.value===value))field.add(new Option(value,value),0)
    if(field.value!==value){field.value=value;field.setCustomValidity('')}
    paint()
  }
  function apply(data){
   baseline=data
   for(const k of keys){
    if(row.getAttribute(k)!==data[k])row.setAttribute(k,data[k])
    reflect(k)
   }
   changes.accept(row,data)
  }
  function receive(data){
   if(!live())return
   const row=address(data)
   readOnly=!!data?.permisos&&!row
   granted=!!row
   if(row&&!busy){
    if(!changed())apply(row)
    else{
     keys.forEach(reflect)
     if(row.version!==baseline.version)xo.dom.alert('El domicilio cambió. Revisa los datos antes de guardar.')
    }
   }
   sync()
  }
  const endpoint=new URL(xo.manifest.server.request)
  endpoint.searchParams.set('FROM','Platform.Domicilio')
  endpoint.searchParams.set('@uuid',uuid)
  // XOver aplica Authorization de la sesión según la configuración de *.asp.
  function createRequest(body){
   const headers=new Headers({Accept:'application/json','X-Contract-Id':'session-xml-v1'})
   if(body){
    headers.set('X-Payload-Name','@modelo')
    headers.set('Content-Type','application/xml; charset=utf-8')
   }
   const request=new xo.Request(endpoint.href,{headers,method:body?'POST':'GET',body,cache:'no-store',redirect:'error'})
   request.settings.resumable=false
   return request
  }
  let sequence=0
  async function load(readSignal,loader){
   if(!live()||busy)return
   const id=++sequence
   note.replaceChildren()
   receive(null)
   const stop=AbortSignal.any([signal,readSignal,AbortSignal.timeout(30000)])
   const request=createRequest()
   const abort=()=>request.abort()
   stop.addEventListener('abort',abort,{once:true})
   request.trackers.add(loader)
   try{
    const result=await request.fetch()
    if(!live()||id!==sequence)return
    stop.throwIfAborted()
    if(result?.ok!==true||neiboraUid(result)!==uuid)throw Error()
    if(!changed())note.textContent=''
    receive(result)
   }catch(error){
    if(!live()||id!==sequence||readSignal.aborted)return
    if(error?.status===401)return window.portalUidLogin?.expired()
    if(error?.status===403){note.textContent='No tienes permiso para consultar este domicilio.';return}
    const retry=button('Reintentar consulta',async()=>{
     if(!live()||busy||!retry.isConnected)return
     const read=new AbortController()
     const spinner=homeSpinner('Consultando domicilio…',()=>read.abort(),root)
     try{await load(read.signal,spinner)}finally{spinner.remove()}
    })
    note.replaceChildren(error?.status===503||stop.aborted?'El servidor tardó en responder. ':'No se pudo consultar el domicilio. ',retry)
   }finally{
    request.trackers.delete(loader)
    stop.removeEventListener('abort',abort)
   }
  }
  function showAddress(){
   if(document.documentElement.dataset.domicilioTab!=='domicilio')root.querySelector('[data-tab="domicilio"]')?.click()
  }
  async function save(){
   if(state()!=='dirty')return
   showAddress()
   const draft=values()
   for(const k of keys){
    const field=fields[k]
    if(field.required&&!draft[k])field.setCustomValidity('Completa este campo.')
    if(!field.reportValidity())return
   }
   if(!pending||pending.domicilio.version!==baseline.version||keys.some(k=>draft[k]!== (pending.domicilio[k]??''))){
    pending={accion:'guardarDomicilio',domicilio:{...Object.fromEntries(keys.map(k=>[k,draft[k]||null])),version:baseline.version},solicitudId:crypto.randomUUID()}
   }
   busy=true
   sync()
   note.textContent=''
   let request,cancelled=false,timedOut=false
   const cancel=()=>{
    cancelled=true
    request?.abort()
   }
   const loader=homeSpinner('Guardando…',cancel,root,'¿Cancelar la espera del guardado? El servidor podría haber recibido los cambios.')
   signal.addEventListener('abort',cancel,{once:true})
   async function send(body){
    if(cancelled||!live())throw new DOMException('','AbortError')
    request=createRequest(body)
    request.trackers.add(loader)
    const timer=setTimeout(()=>{timedOut=true;request.abort()},30000)
    try{
     const data=await request.fetch()
     if(cancelled||!live())throw new DOMException('','AbortError')
     return data
    }finally{
     clearTimeout(timer)
     request.trackers.delete(loader)
    }
   }
   try{
    // Tras recibir el acuse, un reintento del mismo borrador solo repite la lectura.
    if(!pending.confirmedVersion){
     try{
      const ack=await send(serialize(uuid,pending))
      if(!ack||ack.ok!==true||ack.verificado!==true||neiboraUid(ack)!==uuid||!ack.domicilio?.version)throw Error()
      pending.confirmedVersion=ack.domicilio.version
     }catch(error){
      // Si venció el POST, comprobar el estado una sola vez sin repetir la escritura.
      if(!timedOut||cancelled||!live())throw error
     }
    }
    const caption=loader.querySelector('.loader-message')
    if(caption)caption.textContent='Verificando cambios…'
    const fresh=await send()
    const saved=address(fresh)
    if(!saved||fresh.ok!==true||neiboraUid(fresh)!==uuid||!same(saved,draft))throw Error()
    if(pending.confirmedVersion?saved.version!==pending.confirmedVersion:saved.version===baseline.version)throw Error()
    apply(saved)
    pending=null
    note.textContent='Cambios guardados.'
    root.dispatchEvent(new CustomEvent('domicilio-guardado',{bubbles:true,detail:{uuid,domicilio:saved}}))
   }catch(error){
    if(!live()||cancelled)return
    const status=error?.status
    if(status===401||status===403)granted=false
    if(status===401){window.portalUidLogin?.expired();return}
    // XOver ya presenta los errores HTTP con mensaje en el evento failure.
    if(status&&error.json?.message&&!xo.statusCodes.ignored.includes(status))return
    const message=timedOut?(pending.confirmedVersion?
      'Se agotó el tiempo de la consulta. Pulsa Guardar para verificar sin reenviar los cambios.':
      'Se agotó el tiempo de espera y no se pudieron verificar los cambios. Se conserva tu edición.'):

     status===409?'La versión cambió. Actualiza el domicilio antes de guardar.':
     status===403?'No tienes permiso para guardar este domicilio.':
     status===400||status===422?'Revisa los datos del domicilio.':
     status>=500?(pending.confirmedVersion?
      'Falló la consulta de confirmación (HTTP '+status+'). Pulsa Guardar para volver a consultar sin reenviar los cambios.':
      'No se pudo confirmar el envío (HTTP '+status+'). Se conservaron tus cambios.'):
     status?'El servidor rechazó el guardado (HTTP '+status+').':
     error?.name==='NetworkError'?'No se pudo conectar con el servidor.':
     'No se pudo confirmar el guardado. Comprueba los datos antes de reintentar.'
    xo.dom.alert(message)
   }finally{
    signal.removeEventListener('abort',cancel)
    loader.remove()
    busy=false
    if(live())sync()
   }
  }
  const editor=current={state,save,row,reflect}
  const update=e=>{
   if(!live()||busy)return
   const key=e.target.getAttribute('xo-slot')
   if(!granted||!keys.includes(key))return
   if(row.getAttribute(key)!==e.target.value)row.setAttribute(key,e.target.value)
   e.target.setCustomValidity?.('')
   note.textContent=''
   paint()
  }
  group.addEventListener('input',update,{signal})
  group.addEventListener('change',update,{signal})
  group.form?.addEventListener('submit',e=>{e.preventDefault();if(group.contains(e.submitter||document.activeElement))save()},{signal})
  window.addEventListener('beforeunload',e=>{
   if(live()&&changed()){e.preventDefault();e.returnValue=''}
  },{signal})
  document.addEventListener('change',e=>{
   if(!live()||!e.target.matches('.home-picker select')||!changed())return
   if(busy||!confirm('Hay cambios sin guardar. ¿Descartarlos y cambiar de domicilio?')){
    e.stopImmediatePropagation()
    for(const option of e.target.options)option.selected=option.value.endsWith('#'+uuid)
   }
  },{capture:true,signal})
  signal.addEventListener('abort',()=>{if(current===editor){current=null;paint()}},{once:true})
  sync()
  return {load}
 }
 window.homeAddress.deleted=model=>[...(models.get(model)?.deleted||[])]
})()
