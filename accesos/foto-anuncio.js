// Photos are kept in memory while editing. Saved records reference a single local blob.
const pending = new Map();
let database;
function photos() {
  return database ||= new Promise((resolve, reject) => {
    const open = indexedDB.open('neibora-caseta-fotos-demo', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('fotos');
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => { database = null; reject(open.error); };
  });
}
async function storage(mode, operation) {
  const db = await photos();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('fotos', mode);
    const request = operation(transaction.objectStore('fotos'));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error || new Error('No se pudo guardar la foto.'));
  });
}
export const photoOf = data => data?.evidencias_bitacora?.find(x => x.categoria === 'foto_anuncio');
export async function photoBlob(id) {
  return pending.get(id) || storage('readonly', store => store.get(id));
}
export function clearTemporaryPhotos() { pending.clear(); }
export async function clearSavedPhotos() {
  await storage('readwrite', store => store.clear());
  pending.clear();
}
export async function savePhoto(data) {
  for (const id of new Set([photoOf(data)?.id,data.ficha_vehiculo?.foto?.id,data.foto_objeto?.id,
    ...(data.integrantes||[]).map(r=>r.foto?.id),...[...data.fotos_entrada||[],...data.fotos_salida||[],...data.fotos_vehiculo||[]].map(photo=>photo.id)])) {
    const blob = pending.get(id);
    if (blob) await storage('readwrite', store => store.put(blob, id));
  }
}
export async function preparePhoto(file, categoria='foto_anuncio') {
  if (!file?.size || file.size > 24 * 1024 * 1024) throw Error('Elige una imagen de hasta 24 MB.');
  const url = URL.createObjectURL(file);
  const image = new Image();
  try {
    image.src = url;
    await image.decode();
    const longestSide = categoria==='frente_vehiculo' ? 2048 : 1280;
    const scale = Math.min(1, longestSide / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d', {alpha:false});
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .84));
    if (!blob) throw Error('Foto vacía');
    const id = crypto.randomUUID();
    pending.set(id, blob);
    return {id, categoria, ref:'local://fotos/' + id, tipo:'image/jpeg', simulation:true};
  } catch {
    throw Error('No se pudo abrir la foto. Prueba con una imagen JPG o PNG.');
  } finally { URL.revokeObjectURL(url); }
}
export function showPhotos(container) {
  for (const image of container.querySelectorAll('img[data-announcement-photo], img[data-vehicle-photo], img[data-object-photo]')) {
    if(image.hasAttribute('src'))continue;
    const id = image.dataset.announcementPhoto || image.dataset.vehiclePhoto || image.dataset.objectPhoto;
    photoBlob(id).then(blob => {
      if (!image.isConnected) return;
      if (!blob) throw Error('Foto fuera del almacenamiento local');
      const url = URL.createObjectURL(blob);
      image.onload = image.onerror = () => URL.revokeObjectURL(url);
      image.src = url;
    }).catch(() => { image.alt = 'La foto guardada no está disponible en este navegador.'; });
  }
}

// The same camera lifecycle as QR scanning, with a separate, deliberate shutter.
export async function takePhoto(host, {title='Foto para el anuncio'}={}) {
  const {createScannerCamera} = await import('/scanner/media.js');
  const dialog = document.createElement('dialog');
  dialog.className = 'qr-reader photo-reader';
  dialog.setAttribute('aria-labelledby', 'photo-title');
  dialog.innerHTML = `<h2 id="photo-title">Foto para el anuncio</h2>
    <video playsinline muted aria-label="Vista de la cámara"></video>
    <p role="status" aria-live="polite"><span class="photo-spinner" aria-hidden="true" hidden></span><span data-camera-status>Abriendo la cámara…</span></p>
    <div class="photo-actions"><button class="btn" type="button" data-cancel>Cancelar</button>
    <button class="btn primary" type="button" data-shutter disabled>Tomar foto</button></div>`;
  dialog.querySelector('#photo-title').textContent=title;
  host.append(dialog);
  const video = dialog.querySelector('video');
  const status = dialog.querySelector('[data-camera-status]');
  const spinner = dialog.querySelector('.photo-spinner');
  const shutter = dialog.querySelector('[data-shutter]');
  const camera = createScannerCamera(video, {onInterrupted() {
    shutter.disabled = true;
    status.textContent = 'Se interrumpió la cámara. Cierra y vuelve a abrirla.';
  }});
  let photo = null;
  return new Promise(resolve => {
    dialog.addEventListener('close', () => {
      camera.dispose(); dialog.remove(); resolve(photo);
    }, {once:true});
    dialog.querySelector('[data-cancel]').onclick = () => dialog.close();
    shutter.onclick = async () => {
      shutter.disabled = true;
      spinner.hidden=false;
      status.textContent='Procesando foto…';
      try { photo = await camera.snapshot(); if (dialog.open) dialog.close(); }
      catch (error) { spinner.hidden=true;status.textContent = error.message; shutter.disabled = false; }
    };
    dialog.showModal();
    camera.start().then(() => {
      shutter.disabled = false; status.textContent = 'Encuadra la foto y toca Tomar foto.';
    }).catch(error => {
      if (!dialog.open) return;
      status.textContent = error.name === 'NotAllowedError' ? 'Permite el uso de la cámara o cierra y elige una foto.' : 'La cámara no está disponible. Cierra y elige una foto.';
    });
  });
}

export async function photoBase64(blob,{vehicle=false}={}){
 if(blob.size>1125000){
  const image=await createImageBitmap(blob);
  try{
   const canvas=document.createElement('canvas');
   const sizes=vehicle?[[2048,.9],[1920,.81],[1600,.8],[1280,.78],[900,.72]]:[[900,.72]];
   for(const [limit,quality] of sizes){
    const scale=Math.min(1,limit/Math.max(image.width,image.height));
    canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
    canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
    blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
    if(blob && blob.size<=1125000)break;
   }
  }finally{image.close();}
  if(!blob || blob.size>1125000)throw Error('Elige una foto más pequeña para continuar.');
 }
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(Error('No se pudo leer la foto.'));
  reader.readAsDataURL(blob);
 });
}
