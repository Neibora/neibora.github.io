import './vendor/jsQR.js';

// jsQR 1.4.0 ships as a UMD bundle. Its pixels and results stay in this tab.
const readQr = globalThis.jsQR;
const frameInterval = 240;
const maxFileBytes = 24 * 1024 * 1024;

function draw(source, canvas, longestSide) {
  const width = source.videoWidth || source.naturalWidth;
  const height = source.videoHeight || source.naturalHeight;
  if (!width || !height) return null;
  const scale = Math.min(1, longestSide / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const context = canvas.getContext('2d', {willReadFrequently: true});
  if (!context) throw new Error('No se pudo preparar la imagen.');
  context.drawImage(source, 0, 0, w, h);
  return context;
}

function decode(source, canvas, longestSide) {
  const context = draw(source, canvas, longestSide);
  if (!context) return null;
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  return readQr(pixels.data, pixels.width, pixels.height, {inversionAttempts: 'attemptBoth'})?.data ?? null;
}

/** Reads the selected image locally. Returns null if it contains no readable QR. */
export async function decodeImage(blob) {
  if (!(blob instanceof Blob) || !blob.size) throw new Error('Selecciona una imagen para leer.');
  if (blob.size > maxFileBytes) throw new Error('Elige una foto de menos de 24 MB.');
  const url = URL.createObjectURL(blob);
  const image = new Image();
  const canvas = document.createElement('canvas');
  try {
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error('El navegador no pudo abrir la imagen. Prueba con JPG o PNG.'));
      image.src = url;
    });
    const result = decode(image, canvas, 1100);
    if (result !== null || Math.max(image.naturalWidth, image.naturalHeight) <= 1100) return result;
    // A distant or dense code can disappear in the smaller preview.
    return decode(image, canvas, 2200);
  } finally {
    URL.revokeObjectURL(url);
    image.removeAttribute('src');
    canvas.width = canvas.height = 0;
  }
}

function release(stream) {
  stream?.getTracks().forEach(track => track.stop());
}

function cancelled() {
  return new DOMException('Se cerró la cámara.', 'AbortError');
}

export function createScannerCamera(video, {onInterrupted} = {}) {
  const canvas = document.createElement('canvas');
  let generation = 0;
  let stream = null;
  let timer = 0;
  let waiting = false;

  function stop() {
    generation += 1;
    clearTimeout(timer);
    waiting = false;
    const previous = stream;
    stream = null;
    release(previous);
    video.pause();
    video.srcObject = null;
    canvas.width = canvas.height = 0;
  }

  function interrupt() {
    if (!stream && !waiting) return;
    stop();
    onInterrupted?.();
  }

  function onVisibilityChange() {
    if (document.hidden) interrupt();
  }

  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('pagehide', interrupt);

  async function start(deviceId) {
    stop();
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Abre el escáner con HTTPS en un navegador con acceso a la cámara.');
    }
    const current = generation;
    waiting = true;
    try {
      const incoming = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {...(deviceId?{deviceId:{exact:deviceId}}:{facingMode:{ideal:'environment'}}),
          width:{ideal:1600},height:{ideal:1200}}
      });
      // A permission prompt may finish after Cancel, navigation, or a change of mode.
      if (current !== generation) {
        release(incoming);
        throw cancelled();
      }
      stream = incoming;
      incoming.getVideoTracks().forEach(track => track.addEventListener('ended', () => {
        if (current === generation) interrupt();
      }, {once: true}));
      video.muted = true;
      video.playsInline = true;
      video.srcObject = incoming;
      await video.play();
      if (current !== generation) throw cancelled();
    } catch (error) {
      if (current !== generation) throw cancelled();
      stop();
      throw error;
    } finally {
      if (current === generation) waiting = false;
    }
  }

  function scan(onText, onError) {
    clearTimeout(timer);
    if (!stream) throw new Error('Primero abre la cámara.');
    const current = generation;
    function tick() {
      if (current !== generation) return;
      let value = null;
      try {
        if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) value = decode(video, canvas, 1080);
      } catch (error) {
        stop();
        onError?.(error);
        return;
      }
      if (value !== null) onText(value);
      else timer = setTimeout(tick, frameInterval);
    }
    timer = setTimeout(tick, 0);
  }

  async function snapshot() {
    const current = generation;
    if (!stream || !draw(video, canvas, 2048)) throw new Error('Espera a que aparezca la imagen de la cámara.');
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    if (current !== generation) throw cancelled();
    if (!blob) throw new Error('No se pudo tomar la foto. Vuelve a intentar.');
    return blob;
  }

  function dispose() {
    stop();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('pagehide', interrupt);
  }
  return {start, stop, scan, pauseScan: () => clearTimeout(timer), snapshot, dispose,
    deviceId:()=>stream?.getVideoTracks()[0]?.getSettings?.().deviceId || ''};
}
