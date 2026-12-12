import {createScannerCamera, decodeImage} from '/scanner/media.js';
import {identificationOptions, readIdentity} from './lectura-identificacion.js?v=caseta-turno-38';
import {readVehicle} from './lectura-vehiculo.js?v=caseta-placa-47';
import {normalizePlate,isMotorized} from './vehiculo.js';
import {recognizeLocally} from './ine-ocr.js?v=caseta-cotejo-28';
import {plateFromOcr} from './placas.js';
import {addressFromVisitText} from './texto-visita.js';
import {destLabel} from './model.js';
import {readDemoPass} from '/scanner/demo-qr.js?v=caseta-placas-cotos-4';

// The reader owns a candidate until the guard accepts the review.
export function openPassReader(host, {begin, describe, onPhoto, onBackground, onPartial, initialPhoto, autoStart = false, initialCapture = {}, scope = 'registro'}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'qr-reader';
  dialog.setAttribute('aria-labelledby', 'qr-title');
  dialog.innerHTML = `
    <div class="qr-scroll"><h2 id="qr-title" tabindex="-1">Cámara de entrada</h2>
    <p id="qr-status" aria-live="polite" role="status"></p>
    <section id="qr-source">
      <img data-frozen hidden alt="Foto en proceso"><label for="qr-camera-device" hidden>Cámara</label>
      <select id="qr-camera-device" aria-label="Cámara"><option value="">Cámara predeterminada</option></select>
      <video muted playsinline hidden aria-label="Vista de la cámara"></video>
      <button type="button" class="btn primary" id="qr-camera">Abrir cámara</button>
      <button type="button" class="btn primary" data-capture-shutter hidden>Tomar foto</button>
      <label for="qr-image">Elegir archivo</label>
      <input type="file" accept="image/*,.txt,text/plain" id="qr-image">
      ${captureFields}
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
      <button type="button" class="btn primary" data-qr-background hidden>Seguir llenando</button>
      <button type="button" class="btn primary" data-capture-continue>Continuar sin foto</button>
    </div>`;
  host.append(dialog);
  const find = selector => dialog.querySelector(selector);
  const video = find('video');
  const message = find('#qr-status');
  const apply = find('[data-qr-action="apply"]');
  const retry = find('[data-qr-action="retry"]');
  const backgroundButton=find('[data-qr-background]');
  const frozen=find('[data-frozen]');
  let freezeUrl,autoBackground,autoFinish;
  const clearFrame=()=>{if(freezeUrl)URL.revokeObjectURL(freezeUrl);freezeUrl=null;frozen.hidden=true;};
  let background,processing=false,readingResult='';
  const setProcessing=(active,result=null)=>{
    processing=active;
    readingResult=result;
    backgroundButton.hidden=!(active && scope==='registro' && onBackground);
    if(!active && background)onBackground({...background,status:readingResult?'ready':'unreadable',preview:readingResult});
  };
  let pass = null;
  let session = null;
  let candidate = null;
  let sequence = 0;
  let cameraGeneration = 0;
  let cameraState = 'idle';
  const device=find('#qr-camera-device');
  const deviceKey='neibora-caseta-camera';
  let selectedDevice=localStorage.getItem(deviceKey) || '';
  async function listDevices(){
    if(!navigator.mediaDevices?.enumerateDevices)return;
    const cameras=(await navigator.mediaDevices.enumerateDevices()).filter(item=>item.kind==='videoinput' && item.deviceId);
    if(!dialog.isConnected)return;
    device.replaceChildren(new Option('Cámara predeterminada',''));
    cameras.forEach((item,index)=>device.add(new Option(item.label || 'Cámara '+(index+1),item.deviceId)));
    device.value=cameras.some(item=>item.deviceId===selectedDevice)?selectedDevice:'';
  }
  const camera = createScannerCamera(video, {onInterrupted() {
    resetRead();
    message.textContent = 'La cámara se detuvo. Puedes volver a abrirla.';
  }});
  const photos=createPhotoCapture(dialog,{initial:initialCapture,scope});
  photos.reset();
  const shutter=find('[data-capture-shutter]');
  function stopCamera() {
    cameraGeneration += 1;
    camera.stop();
    cameraState = 'idle';
    shutter.hidden=true;
    video.hidden = true;
    find('#qr-camera').hidden = false;
    find('#qr-camera').disabled = false;
  }
  function resetRead() {
    stopCamera();
    setProcessing(false);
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
  async function verify(raw,attempt){
    if(attempt!==sequence)return;
    message.textContent='Comprobando la firma del pase…';
    try{
      const verified=await readDemoPass(raw);
      if(attempt!==sequence)return;
      camera.pauseScan();
      if(scope==='registro'){
        stopCamera();
        showReview(verified);
      }else photos.reviewPass(verified);
    }catch(error){showError(error,attempt);}
  }
  async function readPhoto(load){
    clearFrame();
    const attempt=++sequence;
    camera.pauseScan();
    photos.reset();
    message.innerHTML='<span class="photo-spinner" aria-hidden="true"></span> Procesando foto…';
    try{
      const blob=await load();
      if(attempt!==sequence)return;
      if(!blob?.size || blob.size>24*1024*1024)throw Error('Elige una imagen o texto de hasta 24 MB.');
      const isText=blob.type==='text/plain' || /\.txt$/i.test(blob.name || '');
      if(!isText){
        onPhoto?.(blob);
        frozen.src=freezeUrl=URL.createObjectURL(blob);
        frozen.hidden=false;stopCamera();
      }
      const raw=isText?(await blob.text()).trim():await decodeImage(blob);
      if(attempt!==sequence)return;
      if(raw?.startsWith('NBD1.'))await verify(raw,attempt);
      else {
        message.textContent='';
        await recognizePhoto(blob,isText?raw:null,attempt);
      }
    }catch(error){showError(error,attempt);}
  }
  async function recognizePhoto(blob,text,attempt){
    setProcessing(true);
    if(scope==='registro' && onBackground)autoBackground();
    const preview=await photos.recognize(blob,text,part=>{
      if(sequence===attempt && scope==='registro')onPartial?.(part);
    });
    if(attempt!==sequence)return;
    setProcessing(false,preview);
    if(scope==='registro' && find('[data-capture-login]').hidden){
      const value=photos.result();
      if(value)autoFinish({...value,image:text===null?blob:null,unreadable:!preview});
    }
  }
  function startScanning(){
    const attempt=sequence;
    camera.scan(raw=>{
      if(attempt!==sequence)return;
      if(raw.startsWith('NBD1.'))void verify(raw,attempt);
      else message.textContent='Toma una foto para leer los datos visibles.';
    },error=>showError(error,attempt));
  }
  async function startCamera() {
    if (cameraState !== 'idle') return;
    const generation = ++cameraGeneration;
    cameraState = 'starting';
    video.hidden = false;
    find('#qr-camera').disabled = true;
    message.textContent = 'Esperando permiso de cámara…';
    try {
      try{await camera.start(selectedDevice);}
      catch(error){
        if(generation!==cameraGeneration || !selectedDevice || !['OverconstrainedError','NotFoundError'].includes(error.name))throw error;
        selectedDevice='';
        localStorage.removeItem(deviceKey);
        await camera.start();
      }
      if (generation !== cameraGeneration) return;
      cameraState = 'live';
      shutter.hidden=false;
      selectedDevice=camera.deviceId() || selectedDevice;
      if(selectedDevice)localStorage.setItem(deviceKey,selectedDevice);
      void listDevices().catch(()=>{});

      find('#qr-camera').hidden = true;
      message.textContent = '';
      startScanning();
    } catch (error) {
      if (generation !== cameraGeneration) return;
      showError(error, sequence);
    }
  }
  find('#qr-camera').onclick = startCamera;
  shutter.onclick=()=>readPhoto(()=>camera.snapshot());
  device.onchange=()=>{
    selectedDevice=device.value;
    localStorage.setItem(deviceKey,selectedDevice);
    resetRead();
    photos.reset();
    void startCamera();
  };
  void listDevices().catch(()=>{});
  find('#qr-image').onchange=event=>{
    const file=event.target.files[0];
    event.target.value='';
    if(file)void readPhoto(()=>file);
  };
  find('#qr-review').oninput = refreshPreview;
  retry.onclick = () => { resetRead(); resetReview(); };
  return new Promise(resolve => {
    let result = null;
    function cleanup(){
      clearFrame();background=null;
      onBackground?.(null);
      resetRead();
      cancelSession();
      camera.dispose();
      photos.reset();
      window.removeEventListener('pagehide', dismiss);
      dialog.remove();
      resolve(result);
    }
    function dismiss(){
      background=null;
      if(dialog.open)dialog.close();
      else cleanup();
    }
    function continueInBackground(){
      if(!processing || background)return;
      stopCamera();
      background={
        resume(){
          background=null;
          onBackground(null);
          dialog.showModal();
          find('#qr-title').focus();
        },
        cancel:dismiss
      };
      if(dialog.open)dialog.close();
      onBackground({...background,status:'processing'});
    }
    autoFinish=value=>{result=value;dismiss();};
    autoBackground=continueInBackground;
    backgroundButton.onclick=continueInBackground;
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
    dialog.addEventListener('close',()=>{if(!background && !dialog.open)cleanup();});
    dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
    window.addEventListener('pagehide', dismiss);
    if(initialPhoto){
      void recognizePhoto(initialPhoto,null,++sequence);
      continueInBackground();
      return;
    }
    dialog.showModal();
    find('#qr-title').focus();
    if (autoStart) startCamera();
  });
}

const captureFields=`
  <section data-capture-review hidden>
    <h3>Revisa los datos</h3>
    <p role="status" data-capture-status="ine"></p>
    <button type="button" class="btn" data-capture-login hidden>Iniciar sesión</button>
    <div data-capture-auth hidden></div>
    <div data-capture-identity hidden>
      <label for="capture-ine-name">Nombre</label>
      <input id="capture-ine-name" maxlength="120" autocomplete="off" data-capture-name>
      <label for="capture-document-type">Tipo de identificación</label>
      <select id="capture-document-type">${identificationOptions}</select>
    </div>
    <label class="check" data-capture-address-label hidden>
      <input type="checkbox" data-capture-address><span></span>
    </label>
    <div data-capture-vehicle hidden>
      <label for="capture-front-plate">Placa</label>
      <input id="capture-front-plate" maxlength="30" autocomplete="off" data-capture-plate>
      <label for="capture-front-medium">Tipo de vehículo</label>
      <select id="capture-front-medium" data-capture-medium>
        <option value="">Selecciona el tipo</option><option>Bicicleta</option><option>Moto</option><option>Automóvil</option><option>Vehículo de carga</option>
      </select>
    </div>
  </section>`;

function createPhotoCapture(dialog,{initial,scope}){
  const find=selector=>dialog.querySelector(selector);
  const name=find('[data-capture-name]'),type=find('#capture-document-type');
  const plate=find('[data-capture-plate]'),medium=find('[data-capture-medium]');
  const review=find('[data-capture-review]'),identity=find('[data-capture-identity]');
  const addressLabel=find('[data-capture-address-label]'),addressCheck=find('[data-capture-address]');
  const vehicle=find('[data-capture-vehicle]'),status=find('[data-capture-status]');
  const continueButton=find('[data-capture-continue]');
  const loginButton=find('[data-capture-login]');
  const authHost=find('[data-capture-auth]');
  let pending,proposal,blob,retryImage,authAttempt;
  function reset(){
    pending?.abort();
    authAttempt?.abort();
    pending=proposal=blob=retryImage=authAttempt=null;
    authHost.replaceChildren();
    review.hidden=identity.hidden=vehicle.hidden=addressLabel.hidden=loginButton.hidden=authHost.hidden=true;
    continueButton.disabled=false;
    continueButton.textContent='Continuar sin archivo';
  }
  function show(data,image){
    proposal=data;
    blob=image;
    review.hidden=false;
    name.value=data.name || initial.name || '';
    type.value=data.type || initial.identificacion || '';
    plate.value=data.plate || '';
    medium.value=data.medium || (isMotorized(initial.medium)?initial.medium:'');
    identity.hidden=scope==='vehiculo' || !(data.name || data.type || scope==='identificacion');
    vehicle.hidden=scope==='identificacion' || !(data.plate || data.platePartial || data.medium || scope==='vehiculo');
    find('label[for="capture-front-plate"]').textContent=data.plate?'Placa sugerida':'Placa (opcional)';
    addressLabel.hidden=scope!=='registro' || !data.address;
    addressCheck.checked=!addressLabel.hidden;
    addressLabel.querySelector('span').textContent=data.address?'Usar '+destLabel(data.address):'';
    const hasSuggestion=Boolean(data.name || data.type || data.plate || data.medium || !addressLabel.hidden);
    loginButton.hidden=!data.loginRequired;
    status.textContent=data.loginRequired
      ? 'Inicia sesión para usar el reconocimiento.'
      : [
        hasSuggestion?'Confirma o corrige los datos antes de continuar.':'Sin datos legibles.',
        data.plateError || (!hasSuggestion && data.readError)
      ].filter(Boolean).join(' ');
    continueButton.textContent=hasSuggestion?'Usar datos y continuar':'Continuar';
    return hasSuggestion?[data.name,data.medium,data.plate,data.address && destLabel(data.address)].filter(Boolean).join(' · ') || 'Identificación detectada':null;
  }
  async function recognize(image,text,onPartial){
    reset();
    const attempt=new AbortController();
    pending=attempt;
    const {signal}=attempt;
    review.hidden=false;
    status.innerHTML='<span class="photo-spinner" aria-hidden="true"></span> Leyendo los datos…';
    continueButton.disabled=true;
    try{
      if(text!==null){
        return show({address:addressFromVisitText(text)},null);
      }
      const readings=await Promise.allSettled([
        scope==='vehiculo'?null:readIdentity(image,{signal}).then(id=>{if(!signal.aborted)onPartial?.(id);return id;}),
        scope==='registro'?recognizeLocally(image,{signal,label:'los datos de la visita',
          extract:({text,confidence,blocks})=>confidence>=65?{text,plate:plateFromOcr({text,confidence,blocks})}:null}):null,
        scope==='identificacion'?null:readVehicle(image,{signal}).then(v=>{if(!signal.aborted)onPartial?.(v);return v;})
      ]);
      signal.throwIfAborted();
      const id=readings[0].value || {}, printed=readings[1].value || {};
      const address=id.type && !/\b(coto|destino)\b/i.test(printed.text || '')?null:addressFromVisitText(printed.text);
      const vehicleRead=readings[2].value || {}, vehicleError=readings[2].reason;
      const detectedPlate=vehicleRead.plate || (!vehicleRead.plateUncertain && printed.plate) || '';
      const loginRequired=id.loginRequired || vehicleError?.status===401;
      const plateError=detectedPlate?'':vehicleRead.platePartial?'Placa parcial · '+vehicleRead.platePartial+' · Completa la placa.':vehicleError?.message || (vehicleRead.plateUncertain
        ? 'La placa no se distinguió con confianza. Puedes escribirla en Datos del vehículo.' : '');
      if(loginRequired)retryImage=image;
      return show({...id,...vehicleRead,plate:detectedPlate,address,plateError,loginRequired},scope==='vehiculo'?image:null);
    }catch(error){if(!signal.aborted)status.textContent=error.message;}
    finally{if(pending===attempt){continueButton.disabled=false;pending=null;}}
  }
  loginButton.onclick=async()=>{
    if(!retryImage || authAttempt)return;
    const image=retryImage;
    const attempt=new AbortController();
    authAttempt=attempt;
    loginButton.hidden=true;
    authHost.hidden=false;
    status.textContent='La lectura está pendiente.';
    try{
      const {login}=await import('./google-session.js?v=caseta-sesion-33');
      await login(authHost,{force:true,signal:attempt.signal});
      if(!attempt.signal.aborted)void recognize(image,null);
    }catch(error){
      if(attempt.signal.aborted)return;
      authHost.hidden=true;
      loginButton.hidden=false;
      status.textContent=error.message;
    }finally{if(authAttempt===attempt)authAttempt=null;}
  };
  return {reset,recognize,reviewPass(pass){
    show(scope==='identificacion'?{name:pass.data.name}:{plate:pass.data.plate},null);
    if(scope==='vehiculo' && isMotorized(pass.data.medium))medium.value=pass.data.medium;
  },result(){
    if(pending)return null;
    const result={action:'capture'};
    if(!proposal)return result;
    if(!identity.hidden){
      result.name=name.value.trim();
      result.identification=type.value;
      result.identityCaptured=true;
      result.identitySource=result.name===proposal.name && proposal.source || 'manual';
    }
    if(addressCheck.checked && proposal.address)result.address=proposal.address;
    if(proposal.platePartial && !plate.value.trim())result.platePartial=proposal.platePartial;
    if(!vehicle.hidden && (plate.value.trim() || medium.value)){
      try{
        const value=plate.value.trim()?normalizePlate(plate.value):'';
        if(medium.value)Object.assign(result,{vehiclePhoto:blob,medium:medium.value,plate:isMotorized(medium.value)?value:''});
        else if(value)result.plateWithoutMedium=value;
      }
      catch(error){status.textContent=error.message;plate.focus();return null;}
    }
    return result;
  }};
}
