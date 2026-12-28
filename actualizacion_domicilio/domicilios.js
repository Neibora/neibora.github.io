(function(){
 const leerUID=()=>/^#[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(location.hash)?location.hash.slice(1):null
 function buscar(){
  const params=new URLSearchParams(location.search)
  const hash=decodeURIComponent(location.hash.slice(1))
  return (hash||params.get('@buscar')||params.get('coto')||'').trim()
 }
 const clave=()=>/^(?:[0-9]+|[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i.test(buscar())?buscar().toLowerCase():null
 let currentRead
 window.homeSpinner=function(message,abort,host,prompt='¿Cancelar la consulta en curso?'){
  const node=portalSpinner(message)
  node.classList.add('home-loading')
  node.tabIndex=0
  node.setAttribute('role','button')
  node.setAttribute('aria-label',message+' Pulsar para cancelar')
  function cancel(event){
   event.preventDefault()
   event.stopImmediatePropagation()
   if(node.isConnected && window.confirm(prompt))abort()
  }
  node.addEventListener('click',cancel,true)
  node.addEventListener('keydown',event=>{
   if(event.key==='Enter'||event.key===' ')cancel(event)
  })
  host.append(node)
  return node
 }
 async function readStore(lista,retry,ready){
  const read={cancelled:false}
  currentRead=read
  const loader=homeSpinner('Consultando domicilios…',()=>{
   if(read!==currentRead)return
   read.cancelled=true
   directorio=null
   read.request?.abort?.()
   loader.remove()
   const again=document.createElement('button')
   again.type='button'
   again.textContent='Volver a consultar'
   const status=document.createElement('div')
   status.className='home-cancelled'
   status.setAttribute('role','status')
   status.append('Consulta cancelada. ',again)
   lista.append(status)
   again.onclick=()=>{
    status.remove()
    if(lista.isConnected)retry()
    else location.reload()
   }
   window.addEventListener('hashchange',()=>status.remove(),{once:true})
   again.focus()
  },lista)
  try{
   await ready()
   return !read.cancelled && read===currentRead && lista.isConnected
  }catch(error){
   if(!read.cancelled && read===currentRead)throw error
   return false
  }finally{
   loader.remove()
   if(currentRead===read)currentRead=null
  }
 }
 xo.listener.on('beforeFetch',({searchParams,request,pathname})=>{
  if(currentRead && (searchParams.get('FROM')==='Platform.Domicilios'||pathname?.startsWith('/api/'))){
   currentRead.request=request
  }
  if(searchParams.get('FROM')!=='Platform.Domicilios')return
  const criterio=directorio?.filtro
  if(criterio)searchParams.set('@buscar',criterio)
  else searchParams.delete('@buscar')
 })
 const deDomicilio=item=>neiboraUid(item)||(item.getAttribute('uid')||item.getAttribute('UID')||'').trim().toLowerCase()
 // Las rutas se resuelven sobre la colección autorizada sin modificar #domicilios.
 const plano=d=>(d.getAttribute('plano')||d.getAttribute('coto')||'').trim().toLowerCase()
 const enCoto=(item,key)=>['plano','coto','abreviatura'].some(a=>item.getAttribute(a)?.trim().toLowerCase()===key)
 const vistas={
  ActualizacionDomicilio:'actualizacion_domicilio.xslt',
  Fraccionamientos:'lista.xslt', Domicilios:'lista.xslt', loteadores:'lista.xslt'
 }
 function modelo(nombre){
  return xo.xml.createDocument('<'+nombre+'/>')
 }
 function elegir(root,filtrado){
  const url=new URLSearchParams(location.search)
  const uid=clave()
  const todos=[...root.querySelectorAll(':scope > Domicilio')]
  const incompleto=Number(root.getAttribute('total'))>todos.length
  const coto=buscar().toLowerCase()
  let filas=todos
  const lista=modelo('Domicilios'), nodo=lista.documentElement
  if(uid){
   nodo.setAttribute('seleccion',uid)
   filas=todos.filter(item=>deDomicilio(item)===uid)
   if(filas.length>1)throw Error('UID duplicado')
  }else if(url.has('target')||url.has('plano')){
   nodo.setAttribute('desde-plano','1')
   const key=url.get('plano')?.trim().toLowerCase(), target=url.get('target')?.trim()
   filas=todos.filter(item=>key && target && plano(item)===key && item.getAttribute('target')===target)
  }else if(coto){
   nodo.setAttribute('grupo','1')
   const exactas=todos.filter(item=>enCoto(item,coto))
   // El servidor también puede resolver una abreviatura ausente del XML.
   filas=filtrado && !exactas.length && new Set(todos.map(plano)).size===1 ? todos : exactas
  }else if(!incompleto){
   if(!todos.length){
    const doc=modelo('loteadores')
    const menu=xover.stores['#sitemap'].document
    for(const map of menu?.querySelectorAll('portal > loteadores > loteador')||[]){
     doc.documentElement.append(doc.importNode(map,true))
    }
    return doc
   }
   const grupos=new Map()
   for(const item of todos){
    const key=plano(item)
    if(!grupos.has(key))grupos.set(key,{nombre:item.getAttribute('coto')||key||'Sin fraccionamiento',total:0})
    grupos.get(key).total++
   }
   if(grupos.size>1){
    const doc=modelo('Fraccionamientos')
    for(const [key,g] of grupos){
     const grupo=doc.createElement('Fraccionamiento')
     grupo.setAttribute('clave',encodeURIComponent(key))
     grupo.setAttribute('nombre',g.nombre)
     grupo.setAttribute('total',g.total)
     doc.documentElement.append(grupo)
    }
    return doc
   }
  }
  if(filas.length===1 && (!incompleto||uid||nodo.hasAttribute('desde-plano')) && deDomicilio(filas[0])){
   return formulario(filas[0],todos.length>1||!!uid||!!coto||url.has('target'))
  }
  if(incompleto && !uid)nodo.setAttribute('total',root.getAttribute('total'))
  for(const item of filas)nodo.append(lista.importNode(item,true))
  return lista
 }
 async function formulario(item,volver){
  const plantilla=xo.stores['#modelo-domicilio']
  await plantilla.ready
  const doc=xo.xml.createDocument(new XMLSerializer().serializeToString(plantilla.document.documentElement))
  const root=doc.documentElement
  if(root.localName!=='ActualizacionDomicilio')throw Error('Plantilla inválida')
  const vivienda=root.querySelector('Domicilio')
  for(const attr of ['calle','numero','interior','codigoPostal','estatus','tipo','nombre','coto','plano','target']){
   if(item.hasAttribute(attr))vivienda.setAttribute(attr,item.getAttribute(attr))
  }
  vivienda.setAttribute('uid',deDomicilio(item))
  const key=neiboraUid(item)
  if(key)vivienda.setAttribute('publicUid',key)
  if(key && plano(item)==='cantabria'){
   vivienda.setAttribute('gestion','1')
   if(!vivienda.getAttribute('nombre'))vivienda.setAttribute('nombre',[item.getAttribute('calle'),item.getAttribute('numero')].filter(Boolean).join(' '))
  }
  const calle=item.getAttribute('calle'),numero=item.getAttribute('numero')
  if(key||calle&&numero)vivienda.setAttribute('cuenta',key?'@uid='+key:String(new URLSearchParams({calle,numero})))
  if(volver)root.setAttribute('volver','1')
  for(const nombre of ['Contactos','Residentes','Mascotas','Vehiculos','Emergencia','Preferencias','Notas']){
   const data=item.querySelector(':scope > '+nombre)
   if(data)root.querySelector(nombre).replaceWith(doc.importNode(data,true))
  }
  return doc
 }
 async function mostrar(target,source,error){
  const lista=document.createElement('div')
  target.replaceChildren(lista)
  try{
   let key=source
   if(source.startsWith('/api/')){
    key='#consulta_'+crypto.randomUUID().replaceAll('-','')
    xover.manifest.sources[key]=source
   }
   const store=xover.stores[key]
   if(!await readStore(lista,()=>mostrar(target,source,error),()=>store.fetch({cache:'no-store'})))return
   if(!lista.isConnected)return
   lista.replaceChildren()
   await store.render({target:lista,href:'domicilios.xslt'})
   if(!lista.isConnected)return
  }catch{if(lista.isConnected)lista.textContent=error}
 }
 let directorio
 async function mostrarDirectorio(target){
  const lista=document.createElement('div')
  target.replaceChildren(lista)
  try{
   const store=xover.stores['#domicilios']
   const criterio=buscar().toLowerCase()
   const cuenta=xo.session.user_login
   const vigente=()=>lista.isConnected && xo.session.status==='authorized' && xo.session.user_login===cuenta
   let carga,consulta,filtrado=false
   if(!await readStore(lista,()=>mostrarDirectorio(target),async()=>{
    // La ruta selecciona una ficha dentro del directorio autorizado de la sesión.
    if(!directorio || directorio.cuenta!==cuenta){
     directorio={cuenta,filtro:'',items:[]}
     directorio.ready=store.fetch({cache:'no-store'}).then(()=>store.document.cloneNode(true))
    }
    carga=directorio
    const completo=await carga.ready
    if(!vigente()||carga!==directorio||currentRead?.cancelled)return
    const items=[...completo.querySelectorAll('Domicilios > Domicilio')]
    carga.items=items
    const incompleto=Number(completo.documentElement.getAttribute('total'))>items.length
    const falta=criterio&&!items.some(item=>clave()?deDomicilio(item)===criterio:enCoto(item,criterio))
    if(completo.documentElement.localName==='Domicilios'&&criterio&&(incompleto||(!clave()&&falta))){
     carga.filtro=criterio
     try{
      await store.fetch({cache:'no-store'})
      consulta=store.document.cloneNode(true)
      filtrado=true
      carga.items=items.concat([...consulta.querySelectorAll('Domicilios > Domicilio')])
     }finally{carga.filtro=''}
    }else consulta=completo
   }))return
   if(!vigente()||carga!==directorio||!consulta)return
   const root=consulta.documentElement
   if(root.localName!=='Domicilios' && !vistas[root.localName])throw Error()
   if(root.localName==='Domicilios' && leerUID() && ![...root.querySelectorAll('Domicilio')].some(item=>deDomicilio(item)===clave()))return compartida(target)
   const doc=root.localName==='Domicilios'?await elegir(root,filtrado):consulta
   if(!vigente()||carga!==directorio)return
   const href=vistas[doc.documentElement.localName]
   const key='#vista-domicilios'
   xover.stores[key]=doc
   lista.setAttribute('xo-store',key)
   lista.setAttribute('xo-source',href)
   lista.setAttribute('xo-scope','/*')
   lista.replaceChildren()
   await xover.stores[key].render({target:lista,href})
  }catch{
   directorio=null
   if(lista.isConnected)lista.textContent='No fue posible consultar tus domicilios.'
  }
 }
 function compartida(target){
  target.textContent=xo.session.status==='authorized'?'Este domicilio no está disponible para tu cuenta.':''
 }
 async function actualizar(){
  const target=document.getElementById('mis-viviendas')
  if(!target)return
  const route=location.href+'|'+xo.session.status+'|'+(xo.session.user_login||'')
  if(target.dataset.route===route && !target.querySelector('[data-inicial]'))return
  target.dataset.route=route
  if(xover.session.status!=='authorized'||xo.session.user_login==='guest'){
   target.replaceChildren()
   if(!window.portalUidLogin?.hasUid())return
   const destination=location.href
   if(!await window.portalUidLogin.checkSession()||!target.isConnected||destination!==location.href)return
   if(target.dataset.route!==route)return
   target.dataset.route=location.href+'|'+xo.session.status+'|'+xo.session.user_login
  }
  mostrarDirectorio(target)
 }
 document.addEventListener('input',({target})=>{
  if(!target.matches('.busca-vivienda'))return
  const normalize=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
  const query=normalize(target.value)
  const list=target.closest('.lista-viviendas')
  let visibles=0
  for(const link of list.querySelectorAll('.selector-domicilios > *')){
   link.hidden=!normalize(link.textContent).includes(query)
   if(!link.hidden)visibles++
  }
  list.querySelector('#sin-coincidencias').hidden=visibles>0
 })
 document.addEventListener('click',event=>{
  if(event.target.id==='solicitar-vinculo'){
   event.target.hidden=true
   document.getElementById('solicitud-publica').hidden=false
  }
  if(event.target.id!=='buscar-planos')return
  const target=document.getElementById('planos-cercanos')
  const manual=()=>target.textContent='Ubicación no disponible. Puedes buscar en el loteador manualmente.'
  if(!navigator.geolocation)return manual()
  target.textContent='Buscando loteadores cercanos…'
  navigator.geolocation.getCurrentPosition(({coords})=>{
   if(!target.isConnected)return
   mostrar(target,'/api/loteadores.xml?lat='+coords.latitude.toFixed(4)+'&lon='+coords.longitude.toFixed(4),'No fue posible consultar los planos cercanos. Abre el loteador para buscar manualmente.')
  },manual,{timeout:10000,maximumAge:30000})
 })
 document.addEventListener('submit',async event=>{
  const form=event.target
  if(form.id!=='solicitud-publica')return
  event.preventDefault()
  const id=leerUID(),btn=form.querySelector('button'),msg=form.querySelector('output')
  if(!id||btn.disabled)return
  btn.disabled=true
  try{
   const response=await fetch('/api/vivienda/'+id,{method:'POST',headers:{'Content-Type':'application/json','X-Neibora':'personas'},body:JSON.stringify(Object.fromEntries(new FormData(form)))})
   if(response.status!==202)throw Error()
   form.textContent='Solicitud enviada para revisión. Aún no tienes acceso.'
  }catch{btn.disabled=false;msg.textContent='No se pudo enviar la solicitud. Inténtalo más tarde.'}
 })
 // El shell puede volver a renderizarse sin que cambie la ficha.
 function limpiarShell(){
  document.querySelectorAll('#shell .home-picker,#shell .home-links').forEach(el=>el.remove())
 }
 function mostrarShell(){
  const main=document.querySelector('#shell > main')
  const ficha=main?.querySelector('#mis-viviendas .detalle-domicilio[data-uid]')
  if(!ficha || xo.session.status!=='authorized'||!directorio||directorio.cuenta!==xo.session.user_login){
   limpiarShell()
   return
  }
  const shell=main.parentElement
  if(shell.querySelector('.home-picker')?.dataset.uid===ficha.dataset.uid)return
  limpiarShell()
  const nav=document.createElement('nav')
  nav.className='controls home-picker'
  nav.dataset.uid=ficha.dataset.uid
  nav.setAttribute('aria-label','Mis domicilios')
  const selector=document.createElement('select')
  selector.setAttribute('aria-label','Seleccionar domicilio')
  const items=[...directorio.items]
  const nombre=item=>{
   const titulo=item.getAttribute('nombre')||[item.getAttribute('calle'),item.getAttribute('numero')].filter(Boolean).join(' ')
   const coto=item.getAttribute('coto')||''
   return coto && !titulo.startsWith(coto+' ')?coto+' · '+titulo:titulo
  }
  const orden=new Intl.Collator('es',{numeric:true})
  const base='/actualizacion_domicilio/'
  const vistos=new Set()
  for(const item of items.sort((a,b)=>orden.compare(nombre(a),nombre(b)))){
   const uid=deDomicilio(item)
   if(!uid||vistos.has(uid))continue
   vistos.add(uid)
   selector.add(new Option(nombre(item),base+'#'+encodeURIComponent(uid),false,uid===ficha.dataset.uid))
  }
  if(!vistos.has(ficha.dataset.uid))return
  selector.onchange=()=>location.assign(selector.value)
  nav.append(selector)
  main.before(nav)
  const links=ficha.querySelector('.home-operations')
  if(links?.childElementCount){
   const footer=document.createElement('footer')
   footer.className='home-links'
   footer.setAttribute('aria-label','Operaciones del domicilio')
   for(const link of links.querySelectorAll('a'))footer.append(link.cloneNode(true))
   main.after(footer)
  }
 }
 document.addEventListener('domicilio-guardado',({target,detail:{uuid,domicilio}})=>{
  if(!directorio||directorio.cuenta!==xo.session.user_login||target.dataset.uid!==uuid)return
  for(const item of directorio.items.filter(x=>deDomicilio(x)===uuid)){
   const original=[item.getAttribute('calle'),item.getAttribute('numero')].join(' ')
   const title=item.getAttribute('nombre')
   for(const k of ['calle','numero','interior','codigoPostal','tipo','estatus'])item.setAttribute(k,domicilio[k])
   if(!title||title===original){
    target.dataset.nombre=domicilio.calle+' '+domicilio.numero
    item.setAttribute('nombre',target.dataset.nombre)
   }
  }
  limpiarShell()
  mostrarShell()
 })
 let visto,pendiente
 new MutationObserver(()=>{
  const target=document.getElementById('mis-viviendas')
  mostrarShell()
  if(target!==visto||target?.querySelector('[data-inicial]')){visto=target;clearTimeout(pendiente);if(target)pendiente=setTimeout(actualizar,120)}
 }).observe(document.documentElement,{childList:true,subtree:true})
 window.addEventListener('pageshow',e=>{if(e.persisted)actualizar()})
 window.addEventListener('hashchange',()=>{setTimeout(actualizar,0)})
 window.addEventListener('portal-session-ready',()=>{
  const target=document.getElementById('mis-viviendas')
  if(!target || xo.session.status==='authorized')return
  delete target.dataset.route
  actualizar()
 })
 window.addEventListener('login',actualizar)
 window.addEventListener('logout',()=>{
  limpiarShell()
  delete xover.stores['#domicilios']
  delete xover.stores['#vista-domicilios']
  directorio=null
  const target=document.getElementById('mis-viviendas')
  if(target){
   delete target.dataset.route
   target.replaceChildren()
  }
 })
 window.addEventListener('beforeChange::#session:status',()=>setTimeout(actualizar,0))
})()
