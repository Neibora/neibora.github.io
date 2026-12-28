// Los archivos pertenecen a la ficha autorizada. Nunca se crean enlaces públicos.
window.homeFiscal = function({root,uuid,active,signal,fetchHome,element,button,field,canOpenFiscal,openFiscal}){
 const target=root.querySelector('[data-grupo="fiscal"]')
 if(!target)return
 const action=button('Facturas',openFiles,'invoice-button')
 const dialog=element('dialog','','home-panel invoice-browser')
 dialog.setAttribute('aria-label','Facturas')
 const notice=element('p','','notice')
 notice.setAttribute('role','status')
 const header=element('header')
 header.append(element('h2','Facturas · '+target.dataset.direccion),button('Cerrar',()=>dialog.close()))
 const browser=element('panax-file-explorer')
 browser.setAttribute('label','Facturas')
 dialog.append(header,notice,browser)
 let pending,files=[]
 const months=new Intl.DateTimeFormat('es-MX',{month:'long',timeZone:'UTC'})
 const labels={rfc:'RFC',razonSocial:'Nombre o razón social',regimenFiscal:'Régimen fiscal',codigoPostal:'Código postal',correo:'Correo de facturación'}
 function reset(){
  pending?.abort()
  files=[]
  current=null
  action.remove()
  if(dialog.open)dialog.close()
  dialog.remove()
  browser.items=[]
  target.replaceChildren()
 }
 signal.addEventListener('abort',reset,{once:true})
 function openFiles(event){
  event.stopPropagation()
  if(!files.length||!active())return
  notice.textContent=''
  browser.items=files
  document.body.append(dialog)
  dialog.showModal()
 }
 dialog.onclose=()=>{if(!dialog.open){pending?.abort();dialog.remove()}}
 function fileItem(file){
  const day=String(file.fecha||'').slice(0,10)
  const valid=/^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(Date.parse(day))
  const path=valid?[day.slice(0,4),day.slice(5,7)+' · '+months.format(new Date(day))]:['Sin fecha']
  return {id:file.id,name:file.nombre,path,detail:valid?day.split('-').reverse().join('/'):'',action:'Descargar'}
 }
 browser.addEventListener('file-open',async event=>{
  const file=event.detail
  if(!files.includes(file)||pending||!active()||!dialog.open)return
  const read=pending=new AbortController()
  notice.textContent='Descargando…'
  try{
   const response=await fetchHome({factura:file.id},read.signal)
   if([401,403].includes(response.status)){
    reset()
    target.append(element('p',response.status===401?'Inicia sesión de nuevo para descargar la factura.':'Tu cuenta no tiene permiso para descargar la factura.'),button('Volver a consultar datos fiscales',load))
    return
   }
   const type=response.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
   if(!response.ok||!['application/xml','text/xml'].includes(type))throw Error()
   const blob=await response.blob()
   if(!blob.size)throw Error()
   if(!active()||read.signal.aborted||!dialog.open)return
   const link=element('a')
   link.download=file.name.replace(/[\\/:*?"<>|]/g,'_').replace(/\.xml$/i,'')+'.xml'
   link.href=URL.createObjectURL(blob)
   link.click()
   setTimeout(()=>URL.revokeObjectURL(link.href),60000)
   notice.textContent=''
  }catch{
   if(active()&&!read.signal.aborted)notice.textContent='No se pudo descargar la factura. Actualiza los datos fiscales y vuelve a intentarlo.'
  }finally{if(pending===read)pending=null}
 })
 function fields(record){
  const list=element('dl','','fiscal-fields')
  for(const [key,label] of Object.entries(labels)){
   if(!record[key])continue
   const pair=element('div')
   pair.append(element('dt',label),element('dd',record[key]))
   list.append(pair)
  }
  return list
 }
 function edit(person,profile,record){
  const modal=element('dialog','','home-panel fiscal-editor')
  const bar=element('header'),form=element('form'),content=element('section')
  const cancel=button('Cerrar',()=>modal.close())
  const status=element('p','','notice')
  status.setAttribute('role','status')
  bar.append(element('h2','Datos fiscales · '+person.nombre),cancel)
  const controls={}
  const upload=field(form,'Leer CSF o CIF (PDF, JPG o PNG)','documento','file')
  upload.accept='application/pdf,image/jpeg,image/png'
  form.append(element('small','Hasta 10 MB. El documento se lee en este dispositivo.'))
  for(const [key,label] of Object.entries(labels)){
   const input=controls[key]=field(form,label,key,key==='correo'?'email':'text',record[key]||'')
   input.maxLength=({rfc:13,codigoPostal:5,regimenFiscal:3,correo:254})[key]||200
   input.autocomplete='off'
  }
  const rfc=controls.rfc
  rfc.required=true
  rfc.readOnly=!!record.rfc
  rfc.oninput=()=>{rfc.value=rfc.value.toUpperCase().trim()}
  rfc.pattern='[A-ZÑ&]{3,4}[0-9]{6}[A-Z0-9]{3}'
  rfc.title='RFC de 12 o 13 caracteres con homoclave'
  controls.codigoPostal.pattern='[0-9]{5}'
  controls.codigoPostal.inputMode='numeric'
  controls.regimenFiscal.pattern='[0-9]{3}'
  controls.regimenFiscal.title='Clave de tres dígitos'
  const review=element('button','Revisar datos','primary')
  review.type='submit'
  const footer=element('footer')
  footer.append(review)
  form.append(footer)
  const summary=element('div')
  summary.hidden=true
  content.append(status,form,summary)
  modal.append(bar,content)
  let reading,saving=false
  modal.oncancel=e=>{if(saving)e.preventDefault()}
  const dispose=()=>{reading?.abort();modal.remove()}
  const close=()=>modal.close()
  signal.addEventListener('abort',close,{once:true})
  modal.onclose=()=>{signal.removeEventListener('abort',close);dispose()}
  upload.onchange=async()=>{
   const file=upload.files[0]
   if(!file)return
   reading?.abort()
   const current=reading=new AbortController()
   for(const control of form.elements)control.disabled=true
   status.textContent='Leyendo el documento…'
   try{
    const {readFiscalFields}=await import('./leer-csf.js')
    const result=await readFiscalFields(file,current.signal)
    if(!modal.open||!active()||current.signal.aborted)return
    if(!result?.tipo||!result.rfc)throw Error('unreadable')
    if(record.rfc && record.rfc.toUpperCase()!==result.rfc)throw Error('mismatch')
    if(rfc.value && rfc.value!==result.rfc)throw Error('mismatch')
    const values={rfc:result.rfc,razonSocial:result.nombre,regimenFiscal:result.regimen,codigoPostal:result.cp,correo:result.correo}
    for(const [key,value] of Object.entries(values))if(value)controls[key].value=value
    status.textContent=result.tipo+(result.ocr?' leída con reconocimiento de texto. ': ' leída. ')+
      'Verifica que los datos correspondan a '+person.nombre+'.'+(result.regimenes?.length>1?' Elige el régimen que corresponda entre '+result.regimenes.join(', ')+'.':'')
   }catch(error){
    status.textContent=({multiple:'El documento contiene varios RFC. Usa la constancia de una sola persona.',size:'El archivo debe tener contenido y no superar 10 MB.',mismatch:'El RFC no coincide con el de esta persona. Revisa la selección en Personas.'})[error.message]||'No se pudo identificar un RFC en la CSF o CIF. Revisa el documento o completa los datos manualmente.'
   }finally{
    upload.value=''
    for(const control of form.elements)control.disabled=false
   }
  }
  form.onsubmit=event=>{
   event.preventDefault()
   if(saving||!active())return
   const values=Object.fromEntries(Object.entries(controls).map(([key,input])=>[key,input.value.trim()]))
   const payload={accion:'guardarFiscal',personaId:person.id,...values,confirmar:true,solicitudId:crypto.randomUUID()}
   if(profile)Object.assign(payload,{id:profile.id,version:profile.version})
   form.hidden=true
   summary.hidden=false
   status.textContent=''
   const actions=element('footer')
   const back=button('Corregir',()=>{summary.hidden=true;form.hidden=false;status.textContent=''})
   const save=button('Confirmar y guardar',async()=>{
    if(saving||!active())return
    saving=back.disabled=save.disabled=cancel.disabled=true
    status.textContent='Guardando…'
    try{
     const response=await fetchHome(null,signal,payload)
     if(!response.ok)throw Error(String(response.status))
     const data=await response.json()
     if(data.ok!==true||!active())throw Error()
     modal.close()
     await load()
    }catch(error){
     if(!active())return
     if(['401','403'].includes(error.message)){
      modal.close()
      reset()
      target.append(element('p',error.message==='401'?'Inicia sesión de nuevo para guardar estos datos.':'Tu cuenta no tiene permiso para guardar estos datos.'),button('Volver a consultar datos fiscales',load))
      return
     }
     status.textContent=error.message==='409'?'La ficha cambió o ya hay un RFC registrado. Cierra y actualiza los datos fiscales.':
      ['400','422'].includes(error.message)?'Revisa el RFC y los datos capturados.':'No se pudo confirmar el guardado. Actualiza la ficha antes de reintentar.'
     saving=cancel.disabled=false
     back.disabled=!['400','422'].includes(error.message)
    }
   },'primary')
   actions.append(back,save)
   summary.replaceChildren(element('h3','Revisa los datos de '+person.nombre),fields(values),actions)
   modal.scrollTop=0
   back.focus()
  }
  document.body.append(modal)
  modal.showModal()
 }
 let current,selected,viewer
 function showPerson(host,id){
  host.replaceChildren()
  if(!current){
   host.append(element('p',target.querySelector('p')?.textContent||'Datos fiscales no disponibles.'))
   return
  }
  const person=current.personas?.find(p=>String(p.id)===String(id))
  if(!person){
   host.append(element('p','No hay información fiscal autorizada para esta persona.'))
   return
  }
  const belongs=r=>r.personaId!=null&&String(r.personaId)===String(person.id)
  const profiles=(current.capturas||[]).filter(belongs)
  const rows=(current.datosFiscales||[]).filter(belongs)
  const codes=new Set([...rows,...profiles].map(r=>r.rfc?.trim().toUpperCase()).filter(Boolean))
  if(person.conflictoFiscal||profiles.length>1||codes.size>1){
   host.append(element('p','Hay más de un RFC asociado a esta persona en el padrón. Solicita la revisión del vínculo antes de guardar.','notice error'))
   return
  }
  const profile=profiles[0]
  const record={...rows[0],...profile}
  if(record.rfc)host.append(fields(record))
  else host.append(element('p','Esta persona aún no tiene RFC registrado.'))
  if(current.puedeGuardar===true && person.puedeGuardar!==false){
   host.append(button(record.rfc?'Editar datos fiscales':'Registrar RFC',event=>{
    event.stopPropagation()
    edit(person,profile,record)
   },'primary'))
  }
 }
 function attach(host,id){
  viewer={host,id}
  showPerson(host,id)
 }
 function updateViewer(){
  if(viewer?.host.isConnected)showPerson(viewer.host,viewer.id)
  else viewer=null
 }
 function render(data){
  current=data
  const tools=element('div','','tools')
  const actions=element('div','','credential-actions')
  actions.append(button('Actualizar',load))
  tools.append(element('h2','Datos fiscales'),actions)
  target.replaceChildren(tools)
  if(data.personas?.length){
   const label=element('label','Persona')
   const select=element('select')
   const info=element('div','','fiscal-detail')
   const notice=element('p','','notice error')
   notice.setAttribute('role','alert')
   notice.hidden=true
   const open=button('Abrir ficha fiscal',()=>{
    if(!active()||current!==data)return
    if(!openFiscal(select.value)){
     notice.textContent='No se pudo abrir la ficha de esta persona. Actualiza los datos o revisa tus permisos.'
     notice.hidden=false
    }
   },'primary')
   actions.append(open)
   for(const p of data.personas)select.add(new Option(p.nombre,String(p.id)))
   if(data.personas.some(p=>String(p.id)===selected))select.value=selected
   select.onchange=()=>{
    notice.hidden=true
    selected=select.value
    open.hidden=!canOpenFiscal?.(selected)
    showPerson(info,selected)
   }
   label.append(select)
   target.append(label,notice,info)
   select.onchange()
  }else target.append(element('p','No hay personas con información fiscal disponible para esta cuenta.'))
  if(data.puedeGuardar)target.append(element('small','Cada persona tiene un solo RFC. Para registrar otro, agrega a la persona en la sección Personas.'))
  updateViewer()
  files=data.facturas.filter(f=>f?.id && typeof f.nombre==='string' && f.nombre.trim()).sort((a,b)=>String(b.fecha||'').localeCompare(String(a.fecha||''))).map(fileItem)
  if(files.length){
   const shell=root.closest('#shell')
   let footer=shell.querySelector(':scope > .home-links')
   if(!footer){
    footer=element('footer','','home-links')
    shell.querySelector(':scope > main').after(footer)
   }
   footer.append(action)
  }
 }
 async function load(){
  if(!active())return
  reset()
  const read=pending=new AbortController()
  target.append(element('p','Consultando datos fiscales…'))
  try{
   const response=await fetchHome({fiscal:'1'},read.signal)
   if(!response.ok)throw Error(String(response.status))
   const data=await response.json()
   if(!active()||read.signal.aborted)return
   if(!data.ok||neiboraUid(data)!==uuid||!Array.isArray(data.facturas))throw Error()
   render(data)
  }catch(error){
   if(!active()||read.signal.aborted)return
   const denied=error.message==='403'
   target.replaceChildren(element('p',error.message==='401'?'Inicia sesión de nuevo para consultar los datos fiscales.':denied?'Tu cuenta no tiene acceso a los datos fiscales de esta vivienda.':'No fue posible consultar los datos fiscales.'),button('Volver a consultar datos fiscales',load))
  }finally{if(pending===read){pending=null;updateViewer()}}
 }
 return {load,reset,attach}
}
