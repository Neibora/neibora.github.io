import {takePhoto} from './foto-anuncio.js?v=caseta-fotos-36';
import {identificationOptions, identificationTypes, readIdentity} from './lectura-identificacion.js?v=caseta-fotos-36';

export function openIneReader(host, existingName='', existingType='') {
  const dialog = document.createElement('dialog');
  dialog.className = 'qr-reader';
  dialog.setAttribute('aria-labelledby', 'ine-title');
  dialog.innerHTML = `
    <h2 id="ine-title" tabindex="-1">Leer identificación</h2>
    <p>Enfoca el nombre y el tipo de identificación. La foto se usa para la lectura y no queda en el registro.</p>
    <label for="ine-image">Elegir foto de la identificación</label>
    <input id="ine-image" type="file" accept="image/*" data-ine-input>
    <p role="status" aria-live="polite" data-ine-status></p>
    <div data-ine-review hidden>
      <label for="ine-name">Nombre (puede ser parcial)</label>
      <input id="ine-name" type="text" autocomplete="off" maxlength="120" data-ine-name>
      <label for="ine-document-type">Tipo de identificación</label>
      <select id="ine-document-type">${identificationOptions}</select>
    </div>
    <div class="actions qr-footer">
      <button type="button" class="btn" data-ine-cancel>Cancelar</button>
      <button type="button" class="btn primary" data-ine-apply hidden>Usar datos</button>
      <button type="button" class="btn primary" data-ine-camera style="grid-column:1 / -1">Abrir cámara</button>
    </div>`;
  host.append(dialog);
  const find = selector => dialog.querySelector(selector);
  const name = find('[data-ine-name]');
  const type = find('#ine-document-type');
  type.value=identificationTypes.includes(existingType)?existingType:'';
  const status = find('[data-ine-status]');
  const apply = find('[data-ine-apply]');
  let attempt = null;
  let result = null;
  let suggestedName='';
  let source='manual';
  const updateApply=()=>{apply.disabled=!name.value.trim() && !type.value;};

  function showEditor(value) {
    name.value = value;
    updateApply();
    apply.hidden = find('[data-ine-review]').hidden = false;
    name.focus();
  }
  async function recognize(loadPhoto) {
    attempt?.abort();
    const controller = new AbortController();
    const {signal} = controller;
    attempt = controller;
    apply.hidden = find('[data-ine-review]').hidden = true;
    status.textContent = '';
    try {
      const blob = await loadPhoto();
      if (signal.aborted) return;
      if (!blob) {
        if (name.value || type.value) showEditor(name.value);
        return;
      }
      name.value=existingName;
      type.value=identificationTypes.includes(existingType)?existingType:'';
      suggestedName='';
      source='manual';
      status.textContent='Leyendo identificación…';
      const proposal=await readIdentity(blob,{signal});
      signal.throwIfAborted();
      suggestedName=proposal.name;
      if(proposal.type)type.value=proposal.type;
      source=proposal.source;
      status.textContent=proposal.message;
      showEditor(suggestedName || existingName);
    } catch (error) {
      if (signal.aborted) return;
      status.textContent = error.message || 'No se pudo leer el nombre. Prueba con otra foto o escríbelo.';
      showEditor(name.value);
    }
  }
  const close = () => {
    attempt?.abort();
    dialog.querySelector('dialog[open]')?.close();
    if (dialog.open) dialog.close();
  };
  find('[data-ine-input]').onchange = event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (file) recognize(() => file);
  };
  find('[data-ine-camera]').onclick = () => recognize(() => takePhoto(dialog, {title:'Leer identificación'}));
  find('[data-ine-cancel]').onclick = close;
  apply.onclick = () => {
    if(apply.disabled)return;
    const value=name.value.trim();
    result={name:value,identification:type.value,source:value && value===suggestedName?source:'manual'};
    close();
  };
  name.oninput=updateApply;
  type.onchange=updateApply;
  dialog.addEventListener('cancel', event => {
    if (event.target === dialog) { event.preventDefault(); close(); }
  });
  return new Promise(resolve => {
    dialog.addEventListener('close', () => {
      attempt?.abort();
      window.removeEventListener('pagehide', close);
      name.value = '';
      dialog.remove();
      resolve(result);
    }, {once:true});
    window.addEventListener('pagehide', close);
    dialog.showModal();
    if (existingName.trim() || type.value) showEditor(existingName.trim());
    find('#ine-title').focus();
  });
}
