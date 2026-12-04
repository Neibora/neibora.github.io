import {createScannerCamera, decodeImage} from './media.js';
import {SAMPLES, verifyDemoQR} from './demo-qr.js';

const byId = id => document.getElementById(id);
const video = byId('camera');
const message = byId('message');
const input = byId('image-file');
const openButton = byId('open-camera');
const photo = byId('snapshot');
const result = byId('result');
const tabs = [...document.querySelectorAll('[data-mode]')];
const cotos = new Map(SAMPLES.map(sample=>[sample.slug,sample.coto]));
let mode = 'qr';
let coto = '';
let phase = 'idle';
let epoch = 0;
let photoURL = '';
const camera = createScannerCamera(video, {onInterrupted() {
  reset();
  notify('La cámara se cerró. Puedes volver a abrirla.');
}});

function notify(text = '', isError = false) {
  message.hidden = !text;
  message.textContent = text;
  message.dataset.kind = isError ? 'error' : 'info';
}

function clearPhoto() {
  if (photoURL) URL.revokeObjectURL(photoURL);
  photoURL = '';
  photo.removeAttribute('src');
}

function paint() {
  const reading = phase === 'live';
  const starting = phase === 'opening';
  tabs.forEach(tab => tab.setAttribute('aria-pressed', String(tab.dataset.mode === mode)));
  byId('camera-prompt').hidden = reading || !!photoURL;
  byId('camera-caption').textContent = mode === 'qr' ? 'Coloca un código frente a la cámara.' : 'Encuadra la identificación o las placas.';
  openButton.textContent = starting ? 'Abriendo cámara…' : 'Abrir cámara';
  openButton.disabled = starting || phase === 'busy';
  byId('camera-live').hidden = !reading;
  video.hidden = !reading;
  photo.hidden = !photoURL;
  document.querySelector('.corners').hidden = !!photoURL;
  byId('take-photo').hidden = !reading || mode !== 'foto';
  byId('stop-camera').hidden = !reading && !starting;
  byId('delete-photo').hidden = !photoURL;
  byId('choose-image').textContent = mode === 'qr' ? 'Leer QR de una imagen' : 'Elegir foto del teléfono';
  byId('camera-note').textContent = mode === 'qr'
    ? 'También puedes elegir un QR guardado en tu teléfono.'
    : 'La foto sirve para revisión visual. Se descarta al salir o al cambiar de modo.';
}

function reset() {
  epoch += 1;
  camera.stop();
  clearPhoto();
  result.hidden = true;
  byId('fields').replaceChildren();
  byId('issuer').textContent = '';
  phase = 'idle';
  notify();
  paint();
  return epoch;
}

function setCoto() {
  let fragment;
  try { fragment = decodeURIComponent(location.hash.slice(1)); } catch { fragment = '?'; }
  coto = (fragment || 'cantabria').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  reset();
  byId('coto').value = cotos.has(coto) ? coto : '';
  byId('sample-list').replaceChildren(...SAMPLES.filter(sample=>sample.slug===coto).map(makeSample));
  if (!cotos.has(coto)) notify('El coto del enlace no se reconoce. Selecciona el coto de la caseta.', true);
}

function cameraError(error) {
  switch (error?.name) {
    case 'NotAllowedError': case 'SecurityError': return 'No hay permiso de cámara. Habilítalo en tu navegador o elige una imagen del teléfono.';
    case 'NotFoundError': case 'OverconstrainedError': return 'No se encontró una cámara disponible. Puedes elegir una imagen del teléfono.';
    case 'NotReadableError': return 'La cámara está ocupada. Cierra la otra aplicación y vuelve a intentar.';
    default: return error?.message || 'No se pudo abrir la cámara. Puedes elegir una imagen del teléfono.';
  }
}

async function showPass(raw, token) {
  try {
    const pass = await verifyDemoQR(raw, coto);
    if (token !== epoch) return;
    const rows = document.createDocumentFragment();
    for (const [label, value] of pass.fields) {
      const term = document.createElement('dt'), description = document.createElement('dd');
      term.textContent = label;
      description.textContent = value;
      rows.append(term, description);
    }
    byId('fields').replaceChildren(rows);
    byId('issuer').textContent = pass.issuer + ' · ' + pass.reference;
    byId('result-title').textContent = pass.fields.length + ' datos recuperados';
    result.hidden = false;
    notify();
    byId('result-title').focus();
  } catch (error) {
    if (token === epoch) notify('Pase sin verificar. ' + error.message, true);
  } finally {
    if (token === epoch) { phase = 'idle'; paint(); }
  }
}

async function openCamera() {
  const token = reset();
  phase = 'opening';
  paint();
  try {
    await camera.start();
    if (token !== epoch) return;
    phase = 'live';
    paint();
    if (mode === 'qr') camera.scan(raw => {
      if (token !== epoch) return;
      camera.stop();
      phase = 'busy';
      paint();
      notify('Comprobando la firma del pase…');
      void showPass(raw, token);
    }, error => {
      if (token !== epoch) return;
      reset();
      notify(cameraError(error), true);
    });
  } catch (error) {
    if (token !== epoch) return;
    reset();
    notify(cameraError(error), true);
  }
}

async function readQRImage(blob, token) {
  const raw = await decodeImage(blob);
  if (token !== epoch) return;
  if (!raw) throw new Error('No se detectó un QR. Elige una imagen nítida donde se vean las cuatro esquinas.');
  await showPass(raw, token);
}

async function showPhoto(blob, token) {
  if (!blob.type.startsWith('image/') || blob.size > 20 * 1024 * 1024) throw new Error('Elige una foto de hasta 20 MB.');
  const url = URL.createObjectURL(blob);
  const probe = new Image();
  try {
    probe.src = url;
    await probe.decode();
    if (token !== epoch) { URL.revokeObjectURL(url); return; }
    clearPhoto();
    photoURL = url;
    photo.src = url;
    phase = 'idle';
    notify('Foto lista para revisar en este teléfono.');
    paint();
  } catch {
    URL.revokeObjectURL(url);
    throw new Error('No se pudo mostrar la foto. Prueba una imagen JPEG o PNG.');
  }
}

async function readFile(getBlob, qr) {
  const token = reset();
  phase = 'busy';
  paint();
  notify(qr ? 'Leyendo el código en este teléfono…' : 'Abriendo la foto…');
  try {
    const blob = await getBlob();
    if (token !== epoch) return;
    if (qr) await readQRImage(blob, token);
    else await showPhoto(blob, token);
  } catch (error) {
    if (token === epoch) { phase = 'idle'; paint(); notify(error.message, true); }
  }
}

function showSample(sample) {
  mode = 'qr';
  return readFile(async () => {
    const response = await fetch(new URL(sample.src, document.baseURI));
    if (!response.ok) throw new Error('No se pudo cargar el QR de prueba. Abre el escáner una vez con conexión.');
    return response.blob();
  }, true);
}

function makeSample(sample) {
  const article = document.createElement('article');
  article.className = 'sample';
  const title = document.createElement('h3'), description = document.createElement('p');
  title.textContent = sample.title;
  description.textContent = sample.description;
  const actions = document.createElement('div'), tryButton = document.createElement('button');
  actions.className = 'sample-actions';
  tryButton.type = 'button';
  tryButton.className = 'button secondary';
  tryButton.textContent = 'Probar lectura';
  tryButton.setAttribute('aria-label', 'Probar lectura: ' + sample.title);
  tryButton.addEventListener('click', () => showSample(sample));
  actions.append(tryButton);
  const details = document.createElement('details'), summary = document.createElement('summary');
  summary.textContent = 'Mostrar código QR';
  const qr = new Image();
  qr.className = 'sample-qr';
  qr.src = sample.src;
  qr.alt = 'Código QR de demostración. ' + sample.title;
  const print = document.createElement('button');
  print.type = 'button';
  print.className = 'button secondary';
  print.dataset.print = '';
  print.textContent = 'Imprimir este pase';
  print.addEventListener('click', () => {
    document.querySelectorAll('[data-printing]').forEach(el => el.removeAttribute('data-printing'));
    article.dataset.printing = '';
    window.print();
  });
  details.append(summary, qr, print);
  article.append(title, description, actions, details);
  return article;
}

tabs.forEach(tab => tab.addEventListener('click', () => {
  if (mode === tab.dataset.mode) return;
  mode = tab.dataset.mode;
  reset();
}));
openButton.addEventListener('click', openCamera);
byId('stop-camera').addEventListener('click', () => { reset(); notify('Cámara cerrada.'); });
byId('delete-photo').addEventListener('click', () => { reset(); openButton.focus(); });
byId('choose-image').addEventListener('click', () => {
  input.value = '';
  input.click();
});
input.addEventListener('change', () => {
  const file = input.files?.[0];
  input.value = '';
  if (file) void readFile(() => file, mode === 'qr');
});
byId('take-photo').addEventListener('click', async () => {
  const token = epoch;
  const shutter = byId('take-photo');
  shutter.disabled = true;
  try {
    const blob = await camera.snapshot();
    if (token !== epoch) return;
    camera.stop();
    await showPhoto(blob, token);
  } catch (error) {
    if (token === epoch) { reset(); notify(cameraError(error), true); }
  } finally { shutter.disabled = false; }
});
window.addEventListener('pagehide', reset);
window.addEventListener('hashchange', setCoto);
byId('coto').append(...[...cotos].map(([slug,label]) => new Option(label,slug)));
byId('coto').addEventListener('change', event => { location.hash=event.target.value; });
setCoto();
