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
 function paint(target=document){
  const state=current?.state()||'hidden'
  for(const button of target?.querySelectorAll?.('[data-home-save]')||[]){
   button.hidden=state==='hidden'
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
 window.homeAddress=({root,uuid,active,signal,fetchHome,element})=>{
  const group=root.querySelector('.address-fields')
  if(!group)return
  const fields=Object.fromEntries(keys.map(k=>[k,group.querySelector('[xo-slot="'+k+'"]')]))
  if(keys.some(k=>!fields[k]))return
  const note=element('output','','address-feedback')
  note.setAttribute('role','status')
  const hint=group.nextElementSibling
  ;(hint||group).after(note)
  for(const [key,max] of Object.entries({calle:255,numero:20,interior:20,codigoPostal:5}))fields[key].maxLength=max
  fields.codigoPostal.pattern='[0-9]{5}'
  fields.codigoPostal.inputMode='numeric'
  let baseline,granted=false,busy=false,pending
  const live=()=>active()&&group.isConnected&&current===editor
  const values=()=>Object.fromEntries(keys.map(k=>[k,fields[k].value.trim()]))
  const changed=()=>baseline&&!same(baseline,values())
  const state=()=>!live()||!granted?'hidden':busy?'saving':changed()?'dirty':'clean'
  function tell(text,error=false){
   note.classList.toggle('error',error)
   note.textContent=text
  }
  function sync(){
   group.disabled=!granted||busy
   if(hint)hint.style.display=granted?'none':''
   paint()
  }
  function address(data){
   const row=data?.domicilio
   if(data?.permisos?.administrador!==true||data.permisos.guardarDomicilio!==true||
      !row?.version||keys.some(k=>!Object.hasOwn(row,k)))return null
   return {...Object.fromEntries(keys.map(k=>[k,String(row[k]??'').trim()])),version:row.version}
  }
  function apply(row){
   baseline=row
   for(const k of keys){
    const field=fields[k]
    if(field.tagName==='SELECT'&&![...field.options].some(o=>!o.value))field.add(new Option('Seleccionar…',''),0)
    if(field.tagName==='SELECT'&&![...field.options].some(o=>o.value===row[k])){
     field.add(new Option(row[k]||'Seleccionar…',row[k]),0)
    }
    field.value=row[k]
   }
  }
  function receive(data){
   if(!live())return
   const row=address(data)
   granted=!!row
   if(row&&!busy){
    if(!changed())apply(row)
    else if(row.version!==baseline.version)tell('El domicilio cambió. Revisa los datos antes de guardar.',true)
   }
   sync()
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
   tell('Guardando…')
   try{
    const response=await fetchHome(null,signal,serialize(uuid,pending),'POST')
    if(!live())return
    if([401,403].includes(response.status)){
     granted=false
     return tell('No tienes permiso para guardar este domicilio.',true)
    }
    if(response.status===409)return tell('La versión cambió. Actualiza el domicilio antes de guardar.',true)
    if([400,422].includes(response.status))return tell('No se guardaron los cambios. Revisa los datos del domicilio.',true)
    if(!response.ok)throw Error()
    const ack=await response.json()
    if(!live()||ack.ok!==true||ack.verificado!==true||neiboraUid(ack)!==uuid)throw Error()
    const read=await fetchHome(null,signal)
    if(!read.ok)throw Error()
    const fresh=await read.json()
    if(!live())return
    const saved=address(fresh)
    if(!saved||!ack.domicilio?.version||ack.domicilio.version!==saved.version||fresh.ok!==true||neiboraUid(fresh)!==uuid||!same(saved,draft))throw Error()
    apply(saved)
    pending=null
    tell('Cambios guardados.')
    root.dispatchEvent(new CustomEvent('domicilio-guardado',{bubbles:true,detail:{uuid,domicilio:saved}}))
   }catch{
    if(live())tell('No se pudo confirmar el guardado. Revisa el domicilio antes de reintentar.',true)
   }finally{
    busy=false
    if(live())sync()
   }
  }
  const editor=current={state,save}
  const update=e=>{
   if(!live()||busy)return
   e.target.setCustomValidity?.('')
   tell('')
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
  return {receive}
 }
})()
