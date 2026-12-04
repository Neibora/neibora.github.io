import {takePhoto} from './foto-anuncio.js';
import {readIneName} from './ine-ocr.js';

// A plain typeset sample exercises the same recognition path as a selected photo.
function sampleImage() {
  const canvas = document.createElement('canvas');
  canvas.width = 1100;
  canvas.height = 660;
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#111';
  context.font = 'bold 30px Arial, sans-serif';
  context.fillText('MUESTRA FICTICIA PARA LECTURA', 64, 70);
  context.font = '44px Arial, sans-serif';
  const lines = ['NOMBRE', 'LUNA', 'MUESTRA', 'ELENA', 'DOMICILIO', 'CALLE DE EJEMPLO'];
  lines.forEach((line, index) => context.fillText(line, 64, 170 + index * 70));
  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    canvas.width = canvas.height = 0;
    if (blob) resolve(blob);
    else reject(Error('No se pudo preparar la muestra.'));
  }, 'image/png'));
}

export function openIneReader(host, existingName = '') {
  const dialog = document.createElement('dialog');
  dialog.className = 'qr-reader';
  dialog.setAttribute('aria-labelledby', 'ine-title');
  dialog.innerHTML = `
    <h2 id="ine-title" tabindex="-1">Leer nombre de la INE</h2>
    <p>Enfoca el bloque NOMBRE con buena luz. La foto se procesa en este navegador y se descarta después de la lectura.</p>
    <label for="ine-image">Elegir foto de la identificación</label>
    <input id="ine-image" type="file" accept="image/*" data-ine-input>
    <div class="actions">
      <button class="btn" type="button" data-ine-sample>Probar con una muestra ficticia</button>
    </div>
    <p role="status" aria-live="polite" data-ine-status></p>
    <div data-ine-review hidden>
      <label for="ine-name">Nombre (puede ser parcial)</label>
      <input id="ine-name" type="text" autocomplete="off" maxlength="120" data-ine-name>
    </div>
    <div class="actions qr-footer">
      <button type="button" class="btn" data-ine-cancel>Cancelar</button>
      <button type="button" class="btn primary" data-ine-apply hidden>Usar nombre</button>
      <button type="button" class="btn primary" data-ine-camera style="grid-column:1 / -1">Abrir cámara</button>
    </div>`;
  host.append(dialog);
  const find = selector => dialog.querySelector(selector);
  const name = find('[data-ine-name]');
  const status = find('[data-ine-status]');
  const apply = find('[data-ine-apply]');
  let attempt = null;
  let result = null;
  let photographed = false;
  let fromOcr = false;

  function showEditor(value) {
    name.value = value;
    apply.disabled = !value.trim();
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
        if (name.value) showEditor(name.value);
        return;
      }
      photographed = true;
      status.textContent = 'Leyendo el bloque NOMBRE…';
      const value = await readIneName(blob, {signal, onStatus(text) {
        if (!signal.aborted) status.textContent = text;
      }});
      if (signal.aborted) return;
      if (value) fromOcr = true;
      status.textContent = value ? 'Compara el nombre con la identificación antes de usarlo.' : 'No se pudo leer el nombre. Puedes escribirlo o tomar otra foto.';
      showEditor(value || name.value);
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
  find('[data-ine-camera]').onclick = () => recognize(() => takePhoto(dialog, {title:'Leer nombre de la INE'}));
  find('[data-ine-sample]').onclick = () => recognize(sampleImage);
  find('[data-ine-cancel]').onclick = close;
  apply.onclick = () => {
    if (!name.value.trim()) return;
    result = {name:name.value.trim(),photographed,fromOcr};
    close();
  };
  name.oninput = () => { apply.disabled = !name.value.trim(); };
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
    if (existingName.trim()) showEditor(existingName.trim());
    find('#ine-title').focus();
  });
}
