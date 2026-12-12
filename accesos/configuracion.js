const key='neibora.caseta.avisoFoto';
export const photoNotice=()=>localStorage.getItem(key)||'';
export function configure(onClose){
  const dialog=document.createElement('dialog');
  dialog.className='install-guide';
  dialog.setAttribute('aria-labelledby','settings-title');
  dialog.innerHTML='<form method="dialog"><h2 id="settings-title">Configuración</h2>'+
    '<label for="notice-text">Aviso en Foto de bitácora</label>'+
    '<textarea id="notice-text" rows="3" maxlength="160" placeholder="En blanco para ocultarlo"></textarea>'+
    '<p>Solo en este dispositivo.</p><div class="actions"><button class="btn" value="cancel">Cancelar</button>'+
    '<button class="btn primary" value="save">Guardar</button></div></form>';
  const input=dialog.querySelector('textarea');
  input.value=photoNotice();
  dialog.addEventListener('close',()=>{
    if(dialog.returnValue==='save')localStorage.setItem(key,input.value.trim());
    dialog.remove();onClose();
  },{once:true});
  document.body.append(dialog);
  dialog.showModal();
}
