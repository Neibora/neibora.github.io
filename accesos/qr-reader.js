import {createScannerCamera, decodeImage} from '/scanner/media.js';
import {readIneName} from './ine-ocr.js';
import {readPlate} from './placas.js';
import {SAMPLES, readDemoPass} from '/scanner/demo-qr.js?v=caseta-placas-cotos-4';

// The reader owns a candidate until the guard accepts the review.
export function openPassReader(host, {begin, describe, autoStart = false, initialCapture = {}}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'qr-reader';
  dialog.setAttribute('aria-labelledby', 'qr-title');
  dialog.innerHTML = `
    <div class="qr-scroll"><h2 id="qr-title" tabindex="-1">Cámara de entrada</h2>
    <p id="qr-status" aria-live="polite" role="status"></p>
    <section id="qr-source">
      <div class="capture-modes" role="group" aria-label="Qué vas a capturar">
        <button class="btn" type="button" data-capture-mode="qr" aria-pressed="true">Escanear QR</button>
        <button class="btn" type="button" data-capture-mode="ine" aria-pressed="false">INE <span data-capture-check="ine" hidden>✓</span></button>
        <button class="btn" type="button" data-capture-mode="vehicle" aria-pressed="false">Frente del vehículo <span data-capture-check="vehicle" hidden>✓</span></button>
      </div>
      <p id="capture-guide">Centra el código QR en la cámara.</p>
      <video muted playsinline hidden aria-label="Vista de la cámara"></video>
      <button type="button" class="btn primary" id="qr-camera">Abrir cámara</button>
      ${captureFields}
      <div id="qr-examples">
      <label for="qr-image">Foto del código QR</label>
      <input type="file" accept="image/*" id="qr-image">
      <label for="qr-sample-coto">Coto de los pases de prueba</label>
      <select id="qr-sample-coto"></select>
      <div class="actions qr-samples"></div>
      <p><a href="/accesos/pases.html" target="_blank" rel="noopener">Ver o imprimir los ocho pases</a></p>
      </div>
    </section>
    <section id="qr-review" hidden>
      <p id="qr-issuer"></p>
      ${location.hostname.endsWith(".trycloudflare.com") ? '<p class="notice">Este enlace solo prellena el registro. Para enviar WhatsApp, usa la <a href="https://neibora.com/accesos/">caseta del portal</a>.</p>' : ''}
      <p id="qr-changes" class="notice warn" hidden></p>
      <dl class="qr-fields"></dl>
      <label for="qr-review-name">Nombre (puede ser parcial)</label>
      <input id="qr-review-name" maxlength="120" autocomplete="off">
      <div id="qr-company-row">
        <label for="qr-review-company">Empresa</label>
        <input id="qr-review-company" maxlength="120" autocomplete="off">
      </div>
      <div id="qr-plate-row">
        <label for="qr-review-plate">Placas</label>
        <input id="qr-review-plate" maxlength="24" autocomplete="off">
      </div>
    </section>
    </div><div class="actions qr-footer">
      <button class="btn primary" data-qr-action="apply" type="button" hidden>${location.hostname.endsWith(".trycloudflare.com") ? "Continuar en demo" : "Continuar y solicitar autorización"}</button>
      <button class="btn" data-qr-action="retry" type="button" hidden>Leer otro pase</button>
      <button class="btn" data-qr-action="cancel" type="button">Cancelar</button>
      <button type="button" class="btn primary" data-capture-continue>Continuar sin QR</button>
    </div>`;
  host.append(dialog);
  const find = selector => dialog.querySelector(selector);
  const video = find('video');
  const message = find('#qr-status');
  const apply = find('[data-qr-action="apply"]');
  const retry = find('[data-qr-action="retry"]');
  let pass = null;
  let session = null;
  let candidate = null;
  let sequence = 0;
  let cameraGeneration = 0;
  let cameraState = 'idle';
  let cameraFailed = false;
  let mode = 'qr';
  const camera = createScannerCamera(video, {onInterrupted() {
    resetRead();
    message.textContent = 'La cámara se detuvo. Puedes volver a abrirla.';
  }});
  const photos = createPhotoCapture(dialog, {
    snapshot: () => camera.snapshot(),
    initial: initialCapture,
    onChange: text => { message.textContent = text; }
  });
  function stopCamera() {
    cameraGeneration += 1;
    camera.stop();
    cameraState = 'idle';
    photos.setLive(false);
    video.hidden = true;
    find('#qr-camera').hidden = false;
    find('#qr-camera').disabled = false;
  }
  function resetRead() {
    stopCamera();
    return ++sequence;
  }
  function resetReview() {
    cancelSession();
    pass = candidate = null;
    message.textContent = '';
    find('#qr-title').textContent = 'Cámara de entrada';
    find('#qr-source').hidden = false;
    find('[data-capture-continue]').hidden = false;
    find('#qr-camera').hidden = false;
    find('#qr-review').hidden = apply.hidden = retry.hidden = true;
    find('#qr-image').value = '';
    find('#qr-camera').focus();
  }
  function cancelSession() {
    session = null;
  }
  function readEdits() {
    const edits = {name: find('#qr-review-name').value.trim()};
    if (pass.data.company) edits.company = find('#qr-review-company').value.trim();
    if (pass.data.plate) edits.plate = find('#qr-review-plate').value.trim();
    return edits;
  }
  function refreshPreview() {
    try {
      candidate = describe(session.preview(readEdits()));
      find('#qr-changes').hidden = !candidate.changes.length;
      find('#qr-changes').textContent = 'Se actualizarán los datos de ' + candidate.changes.join(', ') + '.';
      message.textContent = '';
    } catch (error) {
      candidate = null;
      find('#qr-changes').hidden = true;
      message.textContent = error.message;
    }
    apply.disabled = !candidate;
  }
  function showReview(verified) {
    session = begin(verified);
    pass = verified;
    find('#qr-title').textContent = 'Revisa los datos del pase';
    find('#qr-source').hidden = true;
    find('[data-capture-continue]').hidden = true;
    find('#qr-camera').hidden = true;
    find('#qr-review').hidden = apply.hidden = retry.hidden = false;
    find('#qr-issuer').textContent = 'Firma verificada · ' + pass.issuer + ' · ' + pass.reference;
    const list = find('.qr-fields');
    list.replaceChildren();
    for (const [label, value] of pass.fields) {
      if (['Nombre', 'Placas', 'Empresa'].includes(label)) continue;
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = label;
      dd.textContent = value;
      list.append(dt, dd);
    }
    find('#qr-review-name').value = session.data.personas[0].nombre;
    find('#qr-company-row').hidden = !pass.data.company;
    find('#qr-review-company').value = session.data.personas[0].empresa || '';
    find('#qr-plate-row').hidden = !pass.data.plate;
    find('#qr-review-plate').value = session.data.placas || '';
    refreshPreview();
    dialog.scrollTop = 0;
    find('#qr-title').focus();
  }
  function showError(error, attempt) {
    if (attempt !== sequence) return;
    resetRead();
    message.textContent = error.name === 'NotAllowedError'
      ? 'Permite el acceso a la cámara o elige una foto de este dispositivo.'
      : error.name === 'NotFoundError' ? 'No se encontró una cámara. Puedes elegir una foto.'
      : error.message;
  }
  async function verify(raw, attempt) {
    if (attempt !== sequence) return;
    stopCamera();
    message.textContent = 'Comprobando la firma del pase…';
    try {
      if (!raw) throw new Error('No se encontró un QR legible en la imagen.');
      const result = await readDemoPass(raw);
      if (attempt === sequence) showReview(result);
    } catch (error) { showError(error, attempt); }
  }
  async function readPhoto(load) {
    const attempt = resetRead();
    message.textContent = 'Leyendo imagen…';
    try {
      const blob = await load();
      if (attempt === sequence) await verify(await decodeImage(blob), attempt);
    } catch (error) { showError(error, attempt); }
  }
  function startScanning() {
    const attempt = sequence;
    camera.scan(raw => verify(raw, attempt), error => showError(error, attempt));
  }
  async function startCamera() {
    if (cameraState !== 'idle') return;
    const generation = ++cameraGeneration;
    cameraState = 'starting';
    video.hidden = false;
    find('#qr-camera').disabled = true;
    message.textContent = 'Esperando permiso de cámara…';
    try {
      await camera.start();
      if (generation !== cameraGeneration) return;
      cameraState = 'live';
      cameraFailed = false;
      photos.setLive(true);
      find('#qr-camera').hidden = true;
      message.textContent = '';
      if (mode === 'qr') startScanning();
    } catch (error) {
      if (generation !== cameraGeneration) return;
      cameraFailed = true;
      showError(error, sequence);
    }
  }
  find('#qr-camera').onclick = startCamera;
  for (const button of dialog.querySelectorAll('[data-capture-mode]')) {
    button.onclick = () => {
      const next = button.dataset.captureMode;
      if (next === mode) return;
      if (next === 'qr' && photos.hasChanges()) {
        if (!window.confirm('¿Descartar la captura sin QR y volver al escaneo?')) return;
        photos.clear();
      }
      mode = next;
      sequence += 1;
      camera.pauseScan();
      photos.setMode(mode);
      for (const other of dialog.querySelectorAll('[data-capture-mode]')) {
        other.setAttribute('aria-pressed', String(other === button));
      }
      find('#qr-examples').hidden = mode !== 'qr';
      find('[data-capture-continue]').textContent = mode === 'qr' ? 'Continuar sin QR' : 'Continuar con la entrada';
      find('#capture-guide').textContent = {
        qr:'Centra el código QR en la cámara.',
        ine:'Enfoca el bloque NOMBRE de la INE. La foto se descarta después de la lectura.',
        vehicle:'Encuadra el frente completo del vehículo con las placas legibles.'
      }[mode];
      message.textContent = cameraFailed ? 'Puedes elegir una foto o volver a abrir la cámara.' : '';
      if (cameraState === 'live' && mode === 'qr') startScanning();
      if (cameraState === 'idle' && !cameraFailed) startCamera();
    };
  }
  find('#qr-image').onchange = event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (file) readPhoto(() => file);
  };
  const sampleCoto = find('#qr-sample-coto');
  for (const coto of new Set(SAMPLES.map(sample=>sample.coto))) sampleCoto.add(new Option(coto,coto));
  function sampleButton(sample, index) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn';
    button.dataset.qrSample = index;
    button.textContent = sample.title+' · Casa '+sample.number;
    button.hidden = sample.coto !== sampleCoto.value;
    button.dataset.coto = sample.coto;
    button.onclick = () => readPhoto(async () => {
      const response = await fetch(new URL(sample.src, new URL('/scanner/', location.href)));
      if (!response.ok) throw new Error('No se pudo abrir el pase de prueba.');
      return response.blob();
    });
    return button;
  }
  const buttons = SAMPLES.map(sampleButton);
  find('.qr-samples').append(...buttons);
  sampleCoto.onchange = () => {
    for (const button of buttons) button.hidden = button.dataset.coto !== sampleCoto.value;
  };
  find('#qr-review').oninput = refreshPreview;
  retry.onclick = () => { resetRead(); resetReview(); };
  return new Promise(resolve => {
    let result = null;
    const dismiss = () => {
      resetRead();
      if (dialog.open) dialog.close();
    };
    find('[data-qr-action="cancel"]').onclick = dismiss;
    find('[data-capture-continue]').onclick = () => {
      const capture = photos.result();
      if (capture) { result = capture; dismiss(); }
    };
    apply.onclick = () => {
      if (!candidate) return;
      try {
        result = session.apply(readEdits());
        session = null;
        dismiss();
      } catch (err) { message.textContent = err.message; }
    };
    dialog.addEventListener('close', () => {
      sequence += 1;
      cancelSession();
      camera.dispose();
      photos.clear();
      window.removeEventListener('pagehide', dismiss);
      dialog.remove();
      resolve(result);
    }, {once: true});
    dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
    window.addEventListener('pagehide', dismiss);
    dialog.showModal();
    find('#qr-title').focus();
    if (autoStart) startCamera();
  });
}

const captureFields = `
  <div id="capture-photos" hidden>
    <button class="btn primary" type="button" data-capture-shutter disabled>Tomar foto</button>
    <label for="capture-image" data-capture-file-label>Elegir una foto</label>
    <input id="capture-image" type="file" accept="image/*" data-capture-file>
    <div class="card" data-capture-name-review hidden>
      <label for="capture-ine-name">Nombre (puede ser parcial)</label>
      <input id="capture-ine-name" maxlength="120" autocomplete="off" data-capture-name>
      <p class="mini" role="status" data-capture-status="ine"></p>
    </div>
    <div class="card" data-capture-vehicle-review hidden>
      <img data-capture-preview alt="Foto frontal para revisar las placas">
      <label for="capture-front-medium">Tipo de vehículo</label>
      <select id="capture-front-medium" data-capture-medium required>
        <option value="">Elige el tipo de vehículo</option><option>Moto</option><option>Automóvil</option><option>Vehículo de carga</option>
      </select>
      <div data-capture-plate-review hidden>
        <label for="capture-front-plate">Revisa las placas</label>
        <input id="capture-front-plate" maxlength="24" autocomplete="off" data-capture-plate>
        <p class="mini" role="status" data-capture-status="vehicle"></p>
      </div>
    </div>
  </div>`;

// Everything is provisional until the guard continues. Only the front photo
// leaves this dialog. The identification is passed directly to local OCR.
function createPhotoCapture(dialog, {snapshot, initial, onChange}) {
  const find = selector => dialog.querySelector(selector);
  const shutter = find('[data-capture-shutter]');
  const file = find('[data-capture-file]');
  const name = find('[data-capture-name]');
  const plate = find('[data-capture-plate]');
  const medium = find('[data-capture-medium]');
  const preview = find('[data-capture-preview]');
  const pending = new Map();
  let mode = 'qr';
  let live = false;
  let ineTaken = false;
  let nameFromOcr = false;
  let front = null;
  let previewUrl = '';

  function update() {
    find('#capture-photos').hidden = mode === 'qr';
    find('[data-capture-name-review]').hidden = mode !== 'ine' || (!ineTaken && !initial.name);
    find('[data-capture-vehicle-review]').hidden = mode !== 'vehicle' || !front;
    find('[data-capture-plate-review]').hidden = !medium.value;
    shutter.disabled = !live;
    shutter.textContent = mode === 'ine' ? 'Tomar foto de la INE' : 'Tomar foto del frente';
    find('[data-capture-file-label]').textContent = mode === 'ine' ? 'Elegir foto de la INE' : 'Elegir foto del frente';
    name.disabled = pending.has('ine');
    plate.disabled = pending.has('vehicle');
    find('[data-capture-continue]').disabled = pending.size > 0;
    find('[data-capture-check="ine"]').hidden = !ineTaken;
    find('[data-capture-check="vehicle"]').hidden = !front;
  }
  function clear() {
    for (const attempt of pending.values()) attempt.abort();
    pending.clear();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = '';
    preview.removeAttribute('src');
    front = null;
    ineTaken = false;
    nameFromOcr = false;
    name.value = initial.name || '';
    plate.value = initial.plate || '';
    medium.value = initial.medium || '';
    for (const status of dialog.querySelectorAll('[data-capture-status]')) status.textContent = '';
    update();
  }
  async function take(load) {
    const kind = mode;
    if (kind === 'qr') return;
    pending.get(kind)?.abort();
    const attempt = new AbortController();
    const {signal} = attempt;
    const status = find('[data-capture-status="'+kind+'"]');
    pending.set(kind, attempt);
    update();
    try {
      const blob = await load();
      if (signal.aborted) return;
      if (!blob?.size || blob.size > 24 * 1024 * 1024) throw Error('Elige una imagen de hasta 24 MB.');
      if (kind === 'ine') {
        ineTaken = true;
      } else {
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        front = blob;
        plate.value = '';
        previewUrl = URL.createObjectURL(blob);
        preview.src = previewUrl;
      }
      update();
      onChange('');
      const recognize = kind === 'ine' ? readIneName : readPlate;
      const input = kind === 'ine' ? name : plate;
      const label = kind === 'ine' ? 'el nombre' : 'las placas';
      status.textContent = 'Leyendo '+label+'…';
      try {
        const value = await recognize(blob, {signal, onStatus:text => {
          if (!signal.aborted) status.textContent = text;
        }});
        if (signal.aborted) return;
        if (value) {
          input.value = value;
          if (kind === 'ine') nameFromOcr = true;
        }
        status.textContent = value ? 'Revisa o corrige '+label+' antes de continuar.' :
          'La lectura no fue clara. Puedes escribir el dato o tomar otra foto.';
      } catch {
        if (!signal.aborted) status.textContent = 'Lectura no disponible. Puedes capturar el dato a mano o tomar otra foto.';
      }
    } catch (error) {
      if (!signal.aborted) onChange(error.message);
    } finally {
      if (pending.get(kind) === attempt) {
        pending.delete(kind);
        update();
      }
    }
  }
  shutter.onclick = () => take(snapshot);
  medium.onchange = update;
  file.onchange = () => {
    const selected = file.files[0];
    file.value = '';
    if (selected) take(() => selected);
  };
  clear();
  return {
    setMode(value) { mode = value; update(); },
    setLive(value) { live = value; update(); },
    hasChanges() { return ineTaken || !!front || !!pending.size || name.value.trim() !== (initial.name || ''); },
    clear,
    result() {
      if (pending.size) return null;
      if (front && !medium.value) {
        find('[data-capture-mode="vehicle"]').click();
        medium.focus();
        medium.reportValidity();
        return null;
      }
      const result = {action:'capture'};
      const reviewedName = name.value.trim();
      if ((ineTaken || reviewedName !== (initial.name || '')) && reviewedName) {
        result.name = reviewedName;
        result.inePhotographed = ineTaken;
        result.nameFromOcr = nameFromOcr;
      }
      if (front) result.vehicle = {blob:front, plate:plate.value.trim(), medium:medium.value};
      return result;
    }
  };
}
