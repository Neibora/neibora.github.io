const idKey='neibora.caseta.equipo',nameKey=idKey+'.nombre';
export function device(){
  let id=localStorage.getItem(idKey);
  if(!id){id=crypto.randomUUID();localStorage.setItem(idKey,id);}
  return {id,nombre:localStorage.getItem(nameKey)||'Equipo '+id.slice(-6).toUpperCase()};
}
export function presence(api){
  let running=false,disabled=false;
  async function beat(){
    if(running||disabled||document.hidden||!navigator.onLine)return;
    running=true;
    try{
      const {id,nombre}=device();
      await api('v2/presence',{deviceId:id,deviceName:nombre});
    }catch(e){disabled=[401,403,404].includes(e.status);}
    finally{running=false;}
  }
  const timer=setInterval(beat,45000);
  document.addEventListener('visibilitychange',beat);
  window.addEventListener('online',beat);
  window.addEventListener('caseta-device',beat);
  window.addEventListener('pagehide',e=>{if(!e.persisted)clearInterval(timer);});
  void beat();
}
const key='neibora.caseta.avisoFoto';
export const photoNotice=()=>localStorage.getItem(key)||'';
export function configure(onClose){
  const dialog=document.createElement('dialog');
  dialog.className='install-guide';
  dialog.setAttribute('aria-labelledby','settings-title');
  dialog.innerHTML='<form method="dialog"><h2 id="settings-title">Configuración</h2>'+
    '<label for="device-name">Nombre de este equipo</label><input id="device-name" maxlength="48" placeholder="Caseta norte">'+
    '<label for="notice-text">Aviso en Foto de bitácora</label>'+
    '<textarea id="notice-text" rows="3" maxlength="160" placeholder="En blanco para ocultarlo"></textarea>'+
    '<p>Solo en este dispositivo.</p><div class="actions"><button class="btn" value="cancel">Cancelar</button>'+
    '<button class="btn primary" value="save">Guardar</button></div></form>';
  const input=dialog.querySelector('textarea');
  input.value=photoNotice();
  const field=dialog.querySelector('#device-name');
  field.value=device().nombre;
  dialog.addEventListener('close',()=>{
    if(dialog.returnValue==='save'){
      localStorage.setItem(key,input.value.trim());
      localStorage.setItem(nameKey,field.value.trim());
      window.dispatchEvent(new Event('caseta-device'));
    }
    dialog.remove();onClose();
  },{once:true});
  document.body.append(dialog);
  dialog.showModal();
}
