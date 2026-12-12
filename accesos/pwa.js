const install=document.querySelector('#install-caseta');
const label=document.querySelector('.caseta-title .prototype');
const original=label.textContent;
const standalone=matchMedia('(display-mode: standalone)');
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
let promptEvent,installed=false;

function showInstall(){
  install.hidden=installed||standalone.matches||navigator.standalone===true;
}
showInstall();
standalone.addEventListener('change',showInstall);
window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();
  promptEvent=event;
  showInstall();
});
window.addEventListener('appinstalled',()=>{installed=true;promptEvent=null;showInstall();});
install.addEventListener('click',async()=>{
  if(promptEvent){
    const event=promptEvent;
    promptEvent=null;
    try{
      await event.prompt();
      await event.userChoice;
      return;
    }catch{/* The browser may have expired the prompt. */}
  }
  const dialog=document.createElement('dialog');
  dialog.className='install-guide';
  dialog.setAttribute('aria-labelledby','install-title');
  dialog.innerHTML='<h2 id="install-title">Instalar Caseta</h2><p></p><form method="dialog"><button class="btn primary">Cerrar</button></form>';
  dialog.querySelector('p').textContent=ios
    ?'En Safari, toca Compartir, elige Agregar a pantalla de inicio y confirma con Agregar.'
    :'Abre el menú del navegador y elige Instalar aplicación o Agregar a pantalla de inicio. Si no aparece, abre esta página en Chrome o Edge.';
  dialog.addEventListener('close',()=>{dialog.remove();install.focus();},{once:true});
  document.body.append(dialog);
  dialog.showModal();
});

function connectivity(){
  label.textContent=navigator.onLine?original:'Demo · Sin conexión';
}
window.addEventListener('online',connectivity);
window.addEventListener('offline',connectivity);
connectivity();
if('serviceWorker' in navigator){
  navigator.serviceWorker.register('/accesos/sw.js',{scope:'/accesos/',updateViaCache:'none'})
    .catch(()=>{label.textContent='Demo · Sin caché local';});
}
