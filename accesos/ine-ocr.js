// Source pixels and complete OCR output stay in browser memory.
const modelDir = new URL('./ocr/', import.meta.url);
const key = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();

const controlsCaseta = () => navigator.serviceWorker?.controller?.scriptURL === new URL('./sw.js',import.meta.url).href;
async function waitForOcrCache(signal) {
  if(!navigator.serviceWorker || controlsCaseta())return;
  const registration=await navigator.serviceWorker.getRegistration(location.href).catch(()=>null);
  if(!registration || controlsCaseta())return;
  // On a first visit the page can accept a photo before the static app finishes
  // installing. Let the worker claim the page before loading the OCR modules.
  await new Promise(resolve=>{
    const timeout=setTimeout(finish,6500);
    function finish(){
      clearTimeout(timeout);
      navigator.serviceWorker.removeEventListener('controllerchange',finish);
      signal?.removeEventListener('abort',finish);
      resolve();
    }
    navigator.serviceWorker.addEventListener('controllerchange',finish,{once:true});
    signal?.addEventListener('abort',finish,{once:true});
    if(controlsCaseta() || signal?.aborted)finish();
  });
}

// If the first online scan had to start before the SW could control the page,
// fill only missing public runtime files. No photograph is part of this cache.
async function warmOcrCache() {
  if(!navigator.onLine || !globalThis.caches || !controlsCaseta())return;
  const exists=name=>caches.match(new URL(name,modelDir).href);
  const core=['tesseract-core-simd-lstm.wasm.js','tesseract-core-lstm.wasm.js'];
  const paths=['tesseract.esm.min.js','worker.min.js','spa.traineddata.gz'];
  if(!(await Promise.all(core.map(exists))).some(Boolean))paths.push(...core);
  await Promise.all(paths.map(async name=>{
    if(!await exists(name))await fetch(new URL(name,modelDir),{cache:'force-cache',signal:AbortSignal.timeout(10000)});
  }));
}
let pendingWarmup;
function ensureOcrCache(){
  if(!navigator.serviceWorker || !navigator.onLine)return;
  if(controlsCaseta())return warmOcrCache().catch(()=>{});
  if(!pendingWarmup){
    pendingWarmup=()=>{
      pendingWarmup=null;
      void warmOcrCache().catch(()=>{});
    };
    navigator.serviceWorker.addEventListener('controllerchange',pendingWarmup,{once:true});
  }
}

export function nameFromIneText(text) {
  const lines = text.split(/[\r\n]+/).map(line => line.trim()).filter(Boolean);
  const head = lines.findIndex(line => /^N[O0]MBRE(?:\(S\)|S)?\b/i.test(key(line)));
  if (head < 0) return '';
  const parts = [];
  for (const [index, raw] of lines.slice(head, head+5).entries()) {
    let line = index === 0 ? raw.replace(/^N[O0]MBRE(?:\(S\)|S)?\s*[:.\-]?\s*/i, '') : raw;
    if (/^(DOMICILIO|DESTINO|COTO|CALLE|CASA|CLAVE|SECCION|FECHA|CURP|ANO|VIGENCIA|ESTADO|MUNICIPIO|LOCALIDAD|EMISION|REGISTRO|ELECTOR)\b/.test(key(line))) break;
    line = line.replace(/\s+\b(?:SEXO|DOMICILIO|DESTINO|COTO|CALLE)\b.*$/i,'').trim();
    if (!line) continue;
    // Stop at other fields and ambiguous rows instead of guessing personal data.
    if (!/^[\p{L}][\p{L}\p{M} '\u2019-]{0,65}$/u.test(line)) return '';
    parts.push(line.replace(/\s+/g, ' '));
    if (parts.length === 3) break;
  }
  if (!parts.length) return '';
  // The usual INE block is paternal surname, maternal surname, given name(s).
  const name = (parts.length === 3 ? [parts[2], parts[0], parts[1]] : parts).join(' ');
  return /\p{L}.*\p{L}/u.test(name) && name.length <= 120 ? name : '';
}

export function readIneName(blob, options = {}) {
  return recognizeLocally(blob, {
    ...options, label:'el nombre',
    extract: data => data.confidence >= 45 ? nameFromIneText(data.text) : ''
  });
}

export async function recognizeLocally(blob, {signal, onStatus = () => {}, label, extract, regions}) {
  if (!blob?.size || blob.size > 24*1024*1024) throw Error('Elige una imagen de hasta 24 MB.');
  signal?.throwIfAborted();
  const url = URL.createObjectURL(blob);
  const image = new Image();
  const canvas = document.createElement('canvas');
  let worker;
  const stop = () => { if (worker) void worker.terminate(); };
  let cancel;
  const cancelled = new Promise((_, reject) => { cancel = () => reject(new DOMException('Lectura cancelada', 'AbortError')); });
  signal?.addEventListener('abort', cancel, {once:true});
  try {
    image.src = url;
    await Promise.race([image.decode(), cancelled]);
    const scale = Math.min(1, 2400/Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1,Math.round(image.naturalWidth*scale));
    canvas.height = Math.max(1,Math.round(image.naturalHeight*scale));
    const ctx = canvas.getContext('2d',{alpha:false});
    ctx.fillStyle='white'; ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    if (typeof globalThis.TextDetector === 'function') {
      try {
        const rows = await Promise.race([new TextDetector().detect(canvas),cancelled]);
        const text = rows.sort((a,b)=>a.boundingBox.y-b.boundingBox.y || a.boundingBox.x-b.boundingBox.x).map(r=>r.rawValue).join('\n');
        const result = extract({text, confidence:100});
        if (result) return result;
      } catch { signal?.throwIfAborted(); }
    }
    onStatus('Preparando el lector de español en este dispositivo…');
    await waitForOcrCache(signal);
    signal?.throwIfAborted();
    const firstVisitWithoutControl=!controlsCaseta();
    const {default: Tesseract} = await import('./ocr/tesseract.esm.min.js');
    signal?.throwIfAborted();
    const start = Tesseract.createWorker('spa', Tesseract.OEM.LSTM_ONLY, {
      workerPath:new URL('worker.min.js',modelDir).href, workerBlobURL:false,
      corePath:modelDir.href.replace(/\/$/,''), langPath:modelDir.href.replace(/\/$/,''),
      logger:progress => {
        if (progress.status === 'recognizing text' && !signal?.aborted) onStatus('Leyendo '+label+' · '+Math.round(progress.progress*100)+' %');
      }, errorHandler:()=>{}
    }).then(instance => {
      if (signal?.aborted) { void instance.terminate(); signal.throwIfAborted(); }
      return instance;
    });
    worker = await Promise.race([start, cancelled]);
    if(firstVisitWithoutControl)await ensureOcrCache();
    if(regions){
      // Small plate regions need a single-line pass. The surrounding bodywork
      // can otherwise be interpreted as graphics by page segmentation.
      const choices=new Map();
      await Promise.race([worker.setParameters({tessedit_pageseg_mode:Tesseract.PSM.SINGLE_LINE}),cancelled]);
      for(const region of regions(canvas)){
        const crop=document.createElement('canvas');
        const scale=Math.min(3,Math.max(1,100/region.height));
        const width=Math.round(region.width*scale),height=Math.round(region.height*scale);
        crop.width=width+24;crop.height=height+24;
        const ctx=crop.getContext('2d',{alpha:false});
        ctx.fillStyle='white';ctx.fillRect(0,0,crop.width,crop.height);
        ctx.drawImage(canvas,region.left,region.top,region.width,region.height,12,12,width,height);
        const {data}=await Promise.race([worker.recognize(crop,{}, {blocks:true}),cancelled]);
        crop.width=crop.height=0;
        const choice=extract(data);
        if(choice)choices.set(choice.replace(/-/g,''),choice);
      }
      if(choices.size)return choices.size===1 ? choices.values().next().value : '';
    }
    const pageMode = regions ? Tesseract.PSM.SPARSE_TEXT : Tesseract.PSM.SINGLE_BLOCK;
    await Promise.race([worker.setParameters({tessedit_pageseg_mode:pageMode}),cancelled]);
    const {data} = await Promise.race([worker.recognize(canvas, {}, regions ? {blocks:true} : {}),cancelled]);
    return extract(data);
  } finally {
    signal?.removeEventListener('abort',cancel);
    stop();
    image.removeAttribute('src');
    URL.revokeObjectURL(url);
    canvas.width=canvas.height=0;
  }
}
