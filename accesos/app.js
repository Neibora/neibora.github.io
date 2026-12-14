import {expiryDialog} from './vencimiento.js?v=1';
import {stepHistory} from './historial.js';
import {photoNotice,configure,device,presence} from './configuracion.js?v=caseta-equipo-44';
import {members,counts,memberPanel} from './integrantes.js?v=caseta-grupo-40';
const readingMembers=new WeakMap(),holderReads=new WeakMap(),holderAuto=new WeakMap();
import {synchronize,validId} from './sincronizacion.js?v=caseta-sync-39';
import {withdrawalQueue} from './retiros.js?v=caseta-realtime-43';
let feed,withdrawals,syncState={},syncNote='',incoming=false;
import * as M from './model.js';
import * as E from './engine.js?v=caseta-tag-45';
import {scenarios} from './examples.js';
import * as W from './comunicaciones.js?v=caseta-objetos-48';
import * as Photos from './foto-anuncio.js?v=caseta-placa-47';
import {stepsTrigger,stepsDialog,answerBadge} from './respuestas.js?v=caseta-placa-47';
import * as Vehicle from './vehiculo.js?v=caseta-placa-47';
const app=document.querySelector('#app'), storageKey='neibora-accesos-demo-v2';
let db, flow, draft, cursor=0, view='home', saved, filter='Todos', query='', error='', saveBusy=false, destinationMenu=null;
let activeCallId = null;
const activeTransfers=new Set();
const obsolete=r=>['Cancelada','Invalidada por cambios','Vencida'].includes(r.status);
const liveEntry=e=>e?.action==='entrada' && e.data.operacion==='entrada' && !e.data.ensayo_local && flow?.querySelector('Comunicaciones')?.getAttribute('modo')==='real';
const receiptText=row=>row?.delivered_at?'Entrega confirmada por WhatsApp':row?.sent_at || row?.publication_state==='sent'?'Enviado a WhatsApp':({
 pending:'En cola en Caseta',claimed:'En cola en Caseta',sending:'Enviando',unknown:'Envío sin confirmación',send_unknown:'Envío sin confirmación',failed:'WhatsApp no pudo enviar',send_failed:'WhatsApp no pudo enviar',waiting_photo:'Falta la foto del anuncio',awaiting_photo:'Falta la foto del anuncio',cancelled:'Cancelado'
}[row?.publication_state] || 'Recibido por Caseta');
const openCaseKey='neibora-caseta-captura-activa';
function rememberCase(){
 if(view!=='wizard' || draft.data.operacion!=='entrada' || !draft.data.caso_id)return;
 if(!incoming)publishCase(draft.data,'draft');
 const json=JSON.stringify({draft,cursor,user:guardName()});
 sessionStorage.setItem(openCaseKey,json);
 snapshot(openCaseKey,json);
 Photos.savePhoto(draft.data).catch(()=>{if(view==='wizard')draft.readNotice='Error al guardar la foto.';});
}
function activeRequest(owner,r){
 return view==='wizard' && draft===owner && owner.data.solicitudes_whatsapp?.includes(r) && !obsolete(r);
}
function updateSendWarning(){
 const dock=app.querySelector('.wizard-dock');
 if(!dock)return;
 dock.querySelector('.send-warning:not([data-sync-status])')?.remove();
 const cancelled=!pendingRemoval(draft.data) && draft.data.solicitudes_whatsapp?.find(r=>r.cancelError);
 if(cancelled){
   dock.insertAdjacentHTML('afterbegin','<div class="send-warning" role="alert">Cancelación pendiente · '+esc(cancelled.destinationLabel)+'<button class="btn" data-retry-cancel="'+esc(cancelled.id)+'">Reintentar</button></div>');
   return;
 }
 const failed=draft.data.solicitudes_whatsapp?.find(r=>r.apiError && !obsolete(r));
 if(!failed)return;
 const notice=document.createElement('div');
 notice.className='send-warning';notice.setAttribute('role','status');
 const action=/sesión/.test(failed.apiError)
  ? (['neibora.panax.io','neibora.com'].includes(location.hostname)?button('Iniciar sesión','portal-login'):'<a href="https://neibora.com/accesos/">Abrir portal</a>')
  : '<button type="button" class="link" data-retry-request="'+esc(failed.id)+'">Reintentar</button>';
 notice.innerHTML='<span>'+ (failed.apiAccepted?'Sin actualizar la autorización':'WhatsApp sin confirmar')+'</span>'+action;
 dock.prepend(notice);
}
function showReply(owner){
 if(view!=='wizard' || owner!==draft)return;
 rememberCase();
 if(destinationMenu){
   for(const tile of app.querySelectorAll('[data-menu-numero][aria-pressed=true]')){
     const home=destinationMenu.rows.find(x=>x.domicilio===tile.dataset.menuNumero);
     const req=home&&owner.data.solicitudes_whatsapp?.findLast(r=>r.destinationId===home.id&&!obsolete(r));
     if(req)tile.querySelector('small').textContent='✓ '+(decisionLabel(owner.data.autorizaciones?.find(a=>a.solicitud_id===req.id))||deliveryLabel(req));
   }
 }
 for(const slot of app.querySelectorAll('[data-current-homes]'))if(!destinationMenu)slot.innerHTML=homeRows(owner.data);
 app.querySelector('.full-review')?.refreshSubmit?.();
 if(app.querySelector('dialog[open]'))return;
 if(app.querySelector('.wizard-dock [data-act="commit:entrada"]')){cursor=current().length-1;render(false);return;}
 const card=app.querySelector('.communications');
 if(card)card.outerHTML=communicationsPanel(owner.data);
 updateSendWarning();
}
function reconcileReply(owner,r,result){
 if(!activeRequest(owner,r))return;
 const stepKey=current()[cursor]?.key;
 applyReply(owner,r,result.request);
 const position=current().findIndex(step=>step.key===stepKey);if(position>=0)cursor=position;
}
function applyReply(owner,r,row){
 if(!row || String(row.request_id).toLowerCase()!==r.serverId || Number(row.revision)!==r.serverRevision)throw Error('La respuesta del servidor corresponde a otra revisión.');
 if((row.visit_id && owner.data.caso_id && String(row.visit_id).toLowerCase()!==owner.data.caso_id) ||
    (row.coto_id && r.payload?.cotoId && row.coto_id!==r.payload.cotoId) ||
    (row.domicile && r.payload?.domicile && row.domicile!==r.payload.domicile))throw Error('La respuesta corresponde a otra visita o domicilio.');
 const destination=owner.data.destinos?.find(x=>x.id===r.destinationId);
 if(destination && typeof row.domicile_blocked==='boolean')destination.bloqueoServidor=row.domicile_blocked;
 r.lastChecked=Date.now();
 r.apiAccepted=true;
 r.delivery=receiptText(row);
 delete r.apiError;
 if(row.sent_at)r.sentAt=row.sent_at;
 if(row.expires_at)r.expiresAt=row.expires_at;
 if(row.last_phone_outcome)r.phoneFollowUp={result:({approved:'Autorizado',denied:'No autorizado',no_answer:'No contesta'})[row.last_phone_outcome],time:row.phone_recorded_at,simulation:false};
 if(row.decision==='approved' || row.decision==='denied'){delete r.unconfirmedPhone;delete r.expired;}
 if(typeof row.caption==='string')r.text=row.caption;
 if(row.removed===true){
   r.cancelledOnServer=true;r.status='Cancelada';
   forgetDestination(owner.data,r.destinationId);return;
 }
 const prior=owner.data.autorizaciones?.find(a=>a.solicitud_id===r.id && a.simulation===false);
 const withdrawn=row.decision==='cancelled' && row.decision_source==='whatsapp';
 const expected={approved:'Autorizado',denied:'No autorizado'}[row.decision];
 if(expected && !prior && ['Autorizado','No autorizado','Resuelta por llamada','Autorización retirada'].includes(r.status))r.status='Esperando respuesta';
 if(prior && prior.resultado!==expected){
  owner.data.autorizaciones=owner.data.autorizaciones.filter(a=>a.solicitud_id!==r.id);
  delete owner.data.alcance_limitado;
  r.status='Esperando respuesta';
 }
 if(row.decision==='approved' || row.decision==='denied'){
  const decision=row.decision==='approved'?'Autorizado':'No autorizado';
  W.applyServerDecision(owner.data,r,decision,row.decision_source);
  const grant=owner.data.autorizaciones.find(a=>a.solicitud_id===r.id);
  if(grant){
    if(['web','app'].includes(row.decision_source)){
      grant.origen=row.decision_source;
      grant.canal=row.decision_source==='app'?'Aplicación':'Web';
      grant.respaldo='Respuesta de residente';
    }
    if(row.authorizer_name)grant.autoriza_nombre=row.authorizer_name;
    if(row.authorizer_phone)grant.autoriza_telefono=row.authorizer_phone;
    if(row.decision_source==='phone'){
      grant.operador=row.decision_actor||r.operador;
      if(!grant.autoriza_nombre && grant.operador)grant.autoriza_nombre='Guardia '+grant.operador;
    }
  }
 }else if(withdrawn){
   r.status='Autorización retirada';
   delete r.expired;
   delete owner.data.alcance_limitado;
 }else if(row.decision==='cancelled'){
   r.status='Cancelada';r.cancelledOnServer=true;

 }
 else if(row.decision==='expired'){r.status='No contesta';r.expired=true;}
 else r.status='Esperando respuesta';
}
function phoneBody(r,result){
 const key=JSON.stringify([result,r.phoneName,r.phoneNumber]);
 const operationId=r.phoneOperation?.key===key?r.phoneOperation.id:M.uid();
 r.phoneOperation={id:operationId,result,key};
 return {operationId,revision:r.serverRevision,outcome:({'Autorizado':'approved','No autorizado':'denied','No contesta':'no_answer'})[result]};
}
async function contactGroup(owner,r,poll=false){
 if(r.simulation!==false || obsolete(r))return;
 const key='request:'+r.serverId;
 if(activeTransfers.has(key) || (poll && activeTransfers.has('phone:'+r.id)))return;
 activeTransfers.add(key);
 const phoneOperation=r.phoneOperation,epoch=r.decisionEpoch;
 const before=[r.status,r.delivery,r.apiError,r.apiAccepted].join('|');
 try{
  const path='requests/'+r.serverId;
  if(!r.apiAccepted && r.serverRevision>1 && !r.submitted){
   let last;
   try{last=(await W.casetaApi(path)).request;}catch(e){if(e.status!==404)throw e;}
   r.serverRevision=last?Number(last.revision)+1:1;
   r.payload.revision=r.serverRevision;
  }
  if(obsolete(r))return;
  r.submitted=true;
  const response=r.apiAccepted || poll?await readRequest(r.serverId):await W.casetaApi('requests',r.payload);
  const currentRecord=owner.data.solicitudes_whatsapp?.find(row=>row.id===r.id);
  if(currentRecord)r=currentRecord;
  if(obsolete(r)){r.apiAccepted=true;return;}
  if(poll && (r.phoneOperation!==phoneOperation || r.decisionEpoch!==epoch))return;
  if(activeRequest(owner,r))reconcileReply(owner,r,response);
  else{
    const paused=db.drafts.find(x=>x.data.caso_id===r.caseId);
    const savedRequest=paused?.data.solicitudes_whatsapp?.find(x=>x.id===r.id);
    if(savedRequest && !obsolete(savedRequest)){
      applyReply(paused,savedRequest,response.request);publishCase(paused.data,'draft');persist();redrawQueue();
    }
  }
 }catch(e){if(activeRequest(owner,r))r.apiError=e.message;}
 finally{
  activeTransfers.delete(key);
  if(activeRequest(owner,r) && before!==[r.status,r.delivery,r.apiError,r.apiAccepted].join('|'))showReply(owner);
  else if(obsolete(r)){void cancelServerRequest(r);
   if(draft===owner && view==='wizard')sendReadyRequests(owner);
  }
 }
}
async function cancelServerRequest(r,force=false){
 if(!withdrawals || !obsolete(r) || r.cancelledOnServer || r.simulation!==false)return;
 withdrawals.enqueue(r);
 if(!activeTransfers.has('request:'+r.serverId))await withdrawals.flush(force);
}
function forgetDestination(d,id){
 const dest=d.destinos?.find(x=>x.id===id);
 if(!dest)return;
 M.invalidateDestination(d,id);
 const ids=new Set((d.solicitudes_whatsapp||[]).filter(r=>r.destinationId===id).map(r=>r.id));
 d.autorizaciones=(d.autorizaciones||[]).filter(a=>!ids.has(a.solicitud_id) && (a.alcance?.length||!a.solicitud_id));
 d.solicitudes_whatsapp=(d.solicitudes_whatsapp||[]).filter(r=>r.destinationId!==id);
 d.destinos=d.destinos.filter(x=>x.id!==id);
 if(!d.destinos.length)d.destinos_confirmados=false;
 if(d.pase_qr?.destino_id===id)delete d.pase_qr;
 if(d===draft?.data && destinationMenu){
   destinationMenu.rows=destinationMenu.rows.filter(x=>x.id!==id);
   for(const level of destinationMenu.stack)level.before=level.before?.filter(x=>x.id!==id);
 }
}
function pendingRemoval(d){return withdrawals?.pending().some(job=>job.visit===d.caso_id);}
async function withdrawalResult(job,result){
 if(result.superseded){
   for(const owner of matchingOwners()){
     const d=owner.data;
     if(d.caso_id!==job.visit)continue;
     const old=d.solicitudes_whatsapp?.find(x=>x.serverId===job.id && x.serverRevision===job.revision);
     if(old){
       old.cancelledOnServer=true;
       old.status='Invalidada por cambios';
       d.autorizaciones=(d.autorizaciones||[]).filter(a=>a.solicitud_id!==old.id);
       delete d.alcance_limitado;
     }
     if(owner===draft || draft?.data?.caso_id!==job.visit)publishCase(d,'draft');
     updateRemoteUI(owner);
   }
   return;
 }
 syncNote=!result.removed?'Retiro pendiente':({revoked:'Solicitud retirada · WhatsApp aceptó el borrado',pending:'Solicitud retirada · borrado de WhatsApp pendiente',not_needed:'Solicitud retirada'})[result.revocation] || 'Solicitud retirada · borrado de WhatsApp sin confirmar';
 if(result.receipt){displaySync();return;}
 const affected=matchingOwners().findLast(o=>o.data.caso_id===job.visit);
 const prior=affected?.data.solicitudes_whatsapp?.find(r=>r.serverId===job.id);
 const cotoId=prior?.payload?.cotoId;
 const meta=affected?.data.syncCases?.[cotoId];
 if(result.removed && meta && feed?.available){
   try{
     const row=await feed.afterRemoval(meta.id);
     if(row)meta.version=row.version;
   }catch{void feed.pull();}
 }
 const owners=[...db.drafts,...(view==='wizard'?[draft]:[])];
 for(const owner of owners){
   const d=owner.data;
   if(d.caso_id!==job.visit)continue;
   const r=d.solicitudes_whatsapp?.find(x=>x.serverId===job.id && x.serverRevision===job.revision);
   if(!r)continue;
   if(result.removed){
     r.cancelledOnServer=true;delete r.cancelError;
     if(!obsolete(r) && !d.solicitudes_whatsapp.some(x=>x!==r && x.destinationId===r.destinationId && !obsolete(x)))forgetDestination(d,r.destinationId);
     d.solicitudes_whatsapp=d.solicitudes_whatsapp.filter(item=>item!==r);
   }else r.cancelError=true;
 }

 if(result.removed && affected && !pendingRemoval(affected.data))publishCase(affected.data,'draft');
 db.drafts=db.drafts.filter(row=>row.data.caso_id!==job.visit||row.data.destinos?.length||!result.removed);
 persist();redrawQueue();
 if(view==='wizard'){rememberCase();updateSendWarning();}
 displaySync();
}
async function readRequest(id){
 if(feed?.available)return W.casetaApi('v2/requests/'+encodeURIComponent(id));
 return W.casetaApi('requests/'+encodeURIComponent(id));
}
function sendReadyRequests(owner){
 const list=owner.data.solicitudes_whatsapp || [];
 for(const r of list){
  if(obsolete(r)){void cancelServerRequest(r);continue;}
  if(r.simulation!==false || r.apiAccepted)continue;
  if(!r.payload){
   const body=W.requestBody(owner.data,r);
   const previous=list.slice(0,list.indexOf(r)).findLast(old=>old.payload?.cotoId===body.cotoId && old.payload?.domicile===body.domicile);
   r.serverId=previous?.serverId || r.id;
   r.serverRevision=(previous?.serverRevision || 0)+1;
   r.payload={...body,requestId:r.serverId,revision:r.serverRevision};
  }
  rememberCase();
  if(!r.apiError)void contactGroup(owner,r);
 }
}
function refreshPending(force=false){
 if(document.hidden || !flow)return;
 feed?.tick();void withdrawals?.flush();
 refreshPaused();
 if(view==='saved' && liveEntry(saved) && saved.whatsapp?.accepted && !saved.whatsapp.complete && !saved.whatsapp.error){
  if(Date.now()-(saved.whatsapp.checked || 0)>4000)void notifyEntry(saved,true);
  return;
 }
 if(view!=='wizard')return;
 for(const r of draft.data.solicitudes_whatsapp || []){
  if(r.simulation!==false || !r.submitted || !r.serverId || obsolete(r) || r.expired)continue;
  if(force!==true && Date.now()-(r.lastChecked || 0)<(feed?.connected?30000:4000))continue;
  r.lastChecked=Date.now();void contactGroup(draft,r,true);
 }
}
setInterval(refreshPending,5000);
for(const event of ['focus','online','pageshow'])window.addEventListener(event,()=>refreshPending(true));
document.addEventListener('visibilitychange',()=>refreshPending(true));
function entryStatus(record){
 if(!liveEntry(record))return '';
 const state=record.whatsapp || {};
 const rows=(state.rows||[]).map(row=>'<p>'+esc(row.coto_id)+' · '+esc(receiptText(row))+'</p>').join('');
 return '<section class="card" aria-live="polite"><b>Estado en WhatsApp</b>'+rows+
  (state.error?'<p>'+esc(state.error)+'</p><button class="btn" data-retry-entry="'+esc(record.id)+'">Reintentar</button>':
   (!rows?'<p>Pendiente de confirmación del servidor</p>'+(activeTransfers.has('entry:'+record.id)?'':'<button class="btn" data-retry-entry="'+esc(record.id)+'">Consultar o reintentar</button>'):''))+'</section>';
}
async function photoBase64(ref){
 let blob=await Photos.photoBlob(ref.id);
 if(!blob)throw Error('No se encontró la foto del anuncio en este dispositivo.');
 return Photos.photoBase64(blob);
}
async function notifyEntry(record,poll=false){
 const key='entry:'+record.id;
 if(activeTransfers.has(key))return;
 activeTransfers.add(key);
 const state=record.whatsapp ||= {};
 const path='entries/'+record.id;
 try{
  const allowed=M.allowedDestinations(record.data);
  const requests=allowed.map(dest=>record.data.solicitudes_whatsapp?.findLast(r=>r.destinationId===dest.id && r.simulation===false && r.apiAccepted && !obsolete(r) && ['Autorizado','Resuelta por llamada'].includes(r.status)));
  if(!requests.length || requests.some(r=>!r))throw Error('Falta un respaldo confirmado por Caseta para el anuncio de esta entrada.');
  const photo=savedPosts(record).flatMap(post=>post.media).find(item=>item.categoria==='foto_anuncio');
  let result;
  if(poll)result=await W.casetaApi(path);
  else if(state.accepted && photo && !state.photo)result=await W.casetaApi(path+'/photo',{photoBase64:await photoBase64(photo)});
  else if(state.accepted)result=await W.casetaApi(path);
  else result=await W.casetaApi('entries',{entryId:record.id,visitId:record.data.caso_id,requestIds:requests.map(r=>r.serverId),partialAccepted:!!record.data.alcance_limitado,...(photo?{photoBase64:await photoBase64(photo)}:{})});
  const rows=result.destinations;
  if(!Array.isArray(rows)|| !rows.length || rows.some(row=>String(row.entry_id).toLowerCase()!==record.id))throw Error('Caseta no confirmó el estado del anuncio.');
  for(const post of savedPosts(record)){
   const coto=post.coto?.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
   const row=rows.find(item=>String(item.coto_id)===coto);
   if(row?.caption)post.text=row.caption;
  }
  Object.assign(state,{accepted:true,photo:rows.every(row=>!!row.has_photo),rows,complete:rows.every(row=>!!row.delivered_at)});
  delete state.error;
  publishPresence(db.entries.find(x=>x.id===record.id));
 }catch(e){state.error=e.message;}
 finally{
  activeTransfers.delete(key);state.checked=Date.now();
  const event=db.events.find(row=>row.id===record.id);
  if(event){event.whatsapp=state;Object.values(db.commits).filter(row=>row.id===record.id).forEach(row=>row.whatsapp=state);persist();}
  if(saved?.id===record.id && view==='saved'){saved.whatsapp=state;render(false);}
 }
}

let storeDB,writeQueue=Promise.resolve();
function localSnapshots(key,value){
  storeDB ||= new Promise((resolve,reject)=>{
    const request=indexedDB.open('neibora.caseta.storehouse',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('registros');
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>resolve(request.result);
  });
  return storeDB.then(connection=>new Promise((resolve,reject)=>{
    const tx=connection.transaction('registros',value===undefined?'readonly':'readwrite');
    const records=tx.objectStore('registros');
    const op=value===undefined?records.get(key):records.put(value,key);
    tx.oncomplete=()=>resolve(op.result);
    tx.onabort=()=>reject(tx.error);
  }));
}
function snapshot(key,json){
  const path='caseta/'+encodeURIComponent(guardName())+'/'+key+'.json';
  writeQueue=writeQueue.then(async()=>{
    await localSnapshots(path,json);
    if(globalThis.xover?.storehouse)await xover.storehouse.write('sources',path,json,'application/json');
  }).catch(()=>{if(view==='wizard')draft.readNotice='No se pudo respaldar el registro.';});
}
async function readSnapshot(key){
  const path='caseta/'+encodeURIComponent(guardName())+'/'+key+'.json';
  return localSnapshots(path).catch(()=>null);
}
try {db=JSON.parse(localStorage.getItem(storageKey)) || M.newDatabase();if(db.version!==2) db=M.newDatabase();} catch {db=M.newDatabase();}
if(W.removeLegacyGroupIdentities(db)){
  try {persist();} catch { /* The in-memory view already uses the updated records. */ }
}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(label,act,primary=false)=>'<button type="button" class="btn '+(primary?'primary':'')+'" data-act="'+act+'">'+esc(label)+'</button>';
const timestamp=t=>new Date(t).toLocaleString('es-MX',{timeZone:'America/Mexico_City',dateStyle:'medium',timeStyle:'short'});
const current=()=>E.steps(flow,draft.data,db).filter(s=>
  !(draft.data.operacion==='entrada' && ['tiene_placas','placas'].includes(s.key)) &&
  !(draft.data.operacion==='entrada' && s.collection==='personas' && s.manage) &&
  !(s.collection==='destinos' && s.field && s.group.getAttribute('selector')==='jerarquico') &&
  !(s.collection==='autorizaciones' && draft.data.destinos?.every(dest=>dest.tipo_destino==='Domicilio') && hasRequestsForAllDestinations(draft.data)));
const homeOptions=()=>[...flow.querySelector('Campo[name="operacion"]').children].filter(n=>n.nodeName==='Opcion');
function persist(){storeRecords(db);}
function storeRecords(data){
 const text=JSON.stringify(data);
 localStorage.setItem(storageKey,text);snapshot(storageKey,text);
}
function forgetCapture(){sessionStorage.removeItem(openCaseKey);snapshot(openCaseKey,'null');}
function start(operation,data) {
  dismissPlateReview();
  activeCallId = null;
  draft={id:M.uid(),data:data?M.clone(data):{operacion:operation},changes:[],created:M.now()};
  draft.data.operacion=operation;W.retireSimulatedRequests(draft.data,W.policyFromFlow(flow));cursor=0;view='wizard';saved=null;error='';destinationMenu=null;render();
  draft.data.caso_id ||= draft.id;
}
function catalog(step) {
  const f=step.field,d=draft.data,local=step.local;
  switch(f?.getAttribute('catalogo')) {
    case 'calles':return (M.streets[local.coto]||[]).map(c=>({value:c,label:c}));
    case 'domicilios':return (M.houses[local.coto]||[]).filter(h=>!local.calle||h.calle===local.calle);
    case 'destinos':return (d.destinos||[]).map(x=>({value:x.id,label:M.destLabel(x)}));
    case 'origenes':return (d.destinos||[]).filter(x=>x.tipo_destino==='Domicilio').map(x=>({value:x.id,label:M.destLabel(x)}));
    case 'personas':return (d.personas||[]).map(x=>({value:x.id,label:[x.nombre,x.identificacion].filter(Boolean).join(' · ')})).concat(f.getAttribute('name')==='responsable_tag' && Vehicle.isMotorized(d.medio_ingreso)?[{value:'conductor',label:'Conductor · taxi o transporte'}]:[]);
    case 'personas_dentro': {
      const entry=db.entries.find(x=>x.id===d.ingreso_id);
      return (entry?.data.personas||[]).filter(x=>entry.inside.includes(x.id)).map(x=>({value:x.id,label:x.nombre}));
    }
    case 'tags':return ['T-01','T-02','T-03','T-04','T-05','T-06'].filter(n=>!db.tags.some(t=>t.number===n && t.status!=='Devuelto')).map(n=>({value:n,label:n}));
    case 'ingresos':return [...db.entries.filter(M.stillInside).map(x=>({value:x.id,label:[x.data.personas.map(p=>p.nombre).join(', '),x.data.placas,db.tags.find(t=>t.entryId===x.id && t.status!=='Devuelto')?.number,x.data.destinos?.map(M.destLabel).join('; ')].filter(Boolean).join(' · ')})),{value:'sin_ingreso',label:'No se encuentra el ingreso · registrar incidencia'}];
    case 'objetos':return db.objects.filter(x=>x.status==='En resguardo').map(x=>({value:x.id,label:[x.data.tipo_objeto,x.data.descripcion_objeto,x.data.referencia_objeto,x.data.destinos?.map(M.destLabel).join('; ')].filter(Boolean).join(' · ')}));
    default:return [...f?.children||[]].filter(n=>n.nodeName==='Opcion' && E.visible(n,M.derived(d,db),local)).map(n=>({value:n.getAttribute('valor')||n.textContent.trim(),label:n.textContent.trim()}));
  }
}
function title(step) {
  if(step.collection==='destinos') {
    const op=draft.data.operacion;
    return step.field.getAttribute('etiqueta_'+(op==='salida'?'salida':op==='objetos'?'objetos':'entrada'))||step.field.getAttribute('etiqueta');
  }
  return step.field.getAttribute('etiqueta');
}
function notices(step) {
  const g=M.derived(draft.data,db),local=step.local||{};
  return [...step.group?.children||[]].filter(n=>['Aviso','Descripcion'].includes(n.nodeName)&&E.visible(n,g,local)).map(n=>'<div class="notice '+esc(n.getAttribute('clase')||'')+'">'+esc(n.textContent.trim())+'</div>').join('');
}
function decisionLabel(grant){
  if(!grant)return '';
  const channel=({WhatsApp:'WA',Web:'WEB',Aplicación:'APP',Llamada:'teléfono'})[grant.canal];
  const result=grant.resultado==='Autorizado'?'Autorizado':grant.resultado==='No autorizado'?'Rechazado':'';
  return result && channel?result+' por '+channel:result;
}
function deliveryLabel(r){
  if(r?.expired)return 'Solicitud vencida';
  if(r?.status==='Autorización retirada')return 'Autorización retirada';
  if(r?.delivery?.includes('Enviado')||r?.delivery?.includes('Entrega confirmada'))return 'Solicitud enviada';
  return r?.apiError?'Sin actualizar':r?.delivery||'Pendiente';
}
function destinationBadge(destination,authorizations=[],detail='',request){
  const state=M.destinationState(destination,authorizations);
  const grant=authorizations.find(a=>M.authorizationValid(a,destination)) ||
    authorizations.find(a=>a.alcance?.includes(destination.id)&&a.resultado==='No autorizado');
  const mark=state==='Autorizado'?'<span aria-hidden="true">✓</span> ':'';
  const label=decisionLabel(grant)||(request?.simulation===false?deliveryLabel(request):state);
  const note=detail && detail!==state && !grant && request?.simulation!==false?' · '+esc(detail):'';
  if(request?.expired && request.simulation===false&&!grant)return expiredButton(request);
  return '<span class="badge" data-destination-id="'+esc(destination.id)+'" data-destination-state="'+esc(state)+'">'+mark+esc(label)+note+'</span>';
}
function liveSummary(d,compact=false) {
  if(d.objeto_recuperado)d={...d.objeto_recuperado,...d,entrega_nombre:'Caseta',foto_objeto:d.foto_objeto};
  const allowed=M.allowedDestinations(d);
  let html='<p><b>Operación:</b> '+esc(homeOptions().find(n=>n.getAttribute('valor')===d.operacion)?.textContent||d.operacion)+'</p>';
  if(d.servicio) html+='<p><b>Servicio:</b> '+esc(d.servicio)+' · '+(d.emergencia_activa==='Sí'?'Emergencia activa':'Visita ordinaria')+'</p>';
  if(d.asunto) html+='<p><b>Asunto:</b> '+esc(d.asunto)+' '+esc(d.movimiento_muebles||d.movimiento_vehiculo||d.trabajo_servicio||'')+'</p>';
  if(d.tipo_salida) html+='<p><b>Salida:</b> '+esc(d.tipo_salida)+'</p>';
  const counts = M.groupLabel(d.operacion === 'salida' ? d.grupo_salen : d.grupo);
  if (counts) html += '<p><b>' + (d.operacion === 'salida' ? 'Grupo que sale' : 'Grupo que entra') + '</b><br>' + esc(counts) + '</p>';
  if(d.ubicacion_aproximada) html+='<p><b>Ubicación por precisar:</b> '+esc(d.ubicacion_aproximada)+'</p>';
  for(const p of d.personas||[]) html+='<p><b>'+esc(p.nombre||'Persona por identificar')+'</b>'+(!compact?'<br>'+esc([p.empresa,p.identificacion,p.identificacion_verificada==='Sí'?'Identificación verificada':'Revisión pendiente',p.relacion_residente,p.tag_residente].filter(Boolean).join(' · ')):'')+'</p>';
  for(const r of d.integrantes||[])if(r.nombre && !d.personas?.some(p=>p.id===r.id))html+='<p>'+esc([r.nombre,r.identificacion].filter(Boolean).join(' · '))+'</p>';
  if(d.nombre_salida) html+='<p>'+esc(d.nombre_salida)+' · Sin ingreso localizado</p>';
  for(const x of d.destinos||[]) {
    const special = d.operacion==='objetos'?'Destino del objeto':d.emergencia_activa==='Sí'?'Atención prioritaria':'';
    html+='<div class="card"><b>'+esc(M.destLabel(x))+'</b><br>'+(special?'<span class="badge">'+special+'</span>':destinationBadge(x,d.autorizaciones))+'</div>';
  }
  if(!compact) {
    for(const a of d.autorizaciones||[]) html+='<div class="card"><b>'+esc(a.respaldo||'Respaldo incompleto')+'</b>'+(a.autoriza_nombre?' · '+esc(a.autoriza_nombre):'')+'<p>'+esc(a.resultado||'Pendiente')+' · '+esc(a.canal)+' · '+esc(a.verificado==='Sí'?'Verificado':'Sin verificar')+'</p><p>'+esc((a.alcance||[]).map(id=>M.destLabel((d.destinos||[]).find(x=>x.id===id)||{})).join('; '))+'</p><p>'+esc([a.folio,a.documento?.name,a.relacion_residente,a.relacion_titular,a.coto_admin].filter(Boolean).join(' · '))+'</p>'+(a.hora?'<small>'+timestamp(a.hora)+'</small>':'')+'</div>';
    for(const f of d.documentos||[]) html+='<div class="card"><b>Formato de muebles</b> · '+esc(f.folio||f.documento?.name||'Faltante')+'<p>'+esc(f.autoriza_nombre)+' · '+esc(f.descripcion)+'</p><p>'+esc((f.alcance||[]).map(id=>M.destLabel((d.destinos||[]).find(x=>x.id===id)||{})).join('; '))+'</p><span class="badge">'+(f.verificado==='Sí'?'Verificado':'Pendiente de verificar')+'</span></div>';
    if(d.operacion==='objetos') html+=objectPhotoMarkup(d.foto_objeto)+(d.foto_objeto?.tipo_documento?'<small>'+esc(d.foto_objeto.tipo_documento)+'</small>':'')+'<div class="card"><b>'+esc(d.movimiento_objeto)+'</b><p>'+esc([d.tipo_objeto,d.descripcion_objeto,'Cantidad: '+(d.cantidad_objeto||'—'),d.referencia_objeto,d.referencia_entrega,d.lugar_hallazgo,d.titular_objeto].filter(Boolean).join(' · '))+'</p><p>Entrega: '+esc(d.entrega_nombre)+'<br>Recibe: '+esc(d.recibe_nombre)+'</p><p>'+esc(d.receptor_verificado==='Sí'?'Receptor verificado':M.receivesObject(d)?'Recepción del vigilante; todavía no entregado al destinatario':'Receptor pendiente de verificar')+'</p></div>';
    if(d.personas_salen?.length) html+='<p><b>Personas que salen:</b> '+esc((d.personas||[]).filter(p=>d.personas_salen.includes(p.id)).map(p=>p.nombre).join(', '))+'</p>';
    if(d.vehiculo_sale) html+='<p><b>Sale el vehículo:</b> '+esc(d.vehiculo_sale)+'</p>';
    if(d.devolvio_tag) html+='<p><b>Devuelve tag:</b> '+esc(d.devolvio_tag)+' · '+esc(d.incidencia_tag)+'</p>';
    html+='<p><b>Observaciones / incidencias:</b> '+esc([d.observaciones,d.incidencias,d.incidencia_sin_ingreso,d.incidencia_hechos].filter(Boolean).join(' · ')||'Sin observaciones')+'</p>';
    if(d.operacion==='salida' && d.ingreso_id!=='sin_ingreso') html+='<p><b>Origen recuperado del ingreso.</b> Agregar destinos exige iniciar una nueva verificación.</p>';
  }
  if(d.medio_ingreso) html+='<p><b>Medio:</b> '+esc([d.medio_ingreso,d.placas,d.descripcion_vehiculo,d.motivo_sin_placas].filter(Boolean).join(' · '))+'</p>';
  if(d.entrega_tag) html+='<p><b>Tag temporal:</b> '+esc(d.entrega_tag==='Sí'?d.numero_tag||'Por seleccionar':'Sin préstamo · '+(d.motivo_sin_tag||''))+'</p>';
  if(d.numero_tag && !compact) html+='<p>Responsable: '+esc(holderName(d))+'</p>';
  return html;
}
function home() {
  const tiles = homeOptions().map(option => {
    const value = option.getAttribute('valor');
    return `<button class="tile${value === 'emergencia' ? ' emergency' : ''}" data-start="${esc(value)}">
      <span class="icon" aria-hidden="true">${esc(option.getAttribute('icono'))}</span>
      <strong>${esc(option.textContent.trim())}</strong>
      <small>${esc(option.getAttribute('detalle'))}</small>
    </button>`;
  });
  return `<div class="tiles operation-grid" role="group" aria-label="Operaciones de caseta">${tiles.join('')}
    <button type="button" class="tile" data-tags="Todos"><span class="icon">▤</span><strong>Tarjetones</strong><small>Préstamos por coto</small></button>
    <button type="button" class="btn primary qr-home-camera" data-act="qr-home">
      <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-width="1.8" stroke-linejoin="round" aria-hidden="true" focusable="false">
        <path d="M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/>
        <circle cx="12" cy="13" r="4"/>
      </svg>
      <span>Cámara de entrada</span>
    </button>
  </div>`;
}

function demoTools() {
  const options = scenarios.map((scenario, index) =>
    `<option value="${index}">${scenario.id}. ${esc(scenario.label)}</option>`
  );
  return `<details class="demo-tools">
    <summary>Herramientas de demo</summary>
    <label for="example">Escenario ficticio</label>
    <select id="example">${options.join('')}</select>
    <div class="actions">
      ${button('Abrir escenario en el resumen', 'example', true)}
      <a class="btn" href="/accesos/pases.html">Ver pases QR de prueba</a>
      ${button('Exportar registros ficticios', 'export')}
      ${button('Reiniciar demostración', 'reset')}
    </div>
  </details>`;
}
const countLabels = {adultos:'Adultos', ninos:'Niños', mascotas:'Mascotas'};
function groupCounters(step, name) {
  if(name==='grupo')return memberPanel(step.local,catalog(step),esc,photoIcon,readingMembers,catalog({field:flow.querySelector('Campo[name="identificacion"]')}));
  const outgoing = name === 'grupo_salen';
  const remaining = outgoing && db.entries.find(row => row.id === draft.data.ingreso_id)?.grupoDentro;
  const value = (!outgoing && step.local.grupo_edicion) || step.local[name] || {adultos:0, ninos:0, mascotas:0};
  const controls = M.groupCategories.map(key => `<div class="count-row">
    <label for="count-${key}">${countLabels[key]}</label>
    <button type="button" class="btn" data-count-step="-1" data-category="${key}" aria-label="Restar uno en ${countLabels[key]}">−</button>
    <input id="count-${key}" type="number" inputmode="numeric" step="1" min="0" max="${remaining ? remaining[key] : M.groupMax}" value="${esc(value[key])}" data-count="${key}">
    <button type="button" class="btn" data-count-step="1" data-category="${key}" aria-label="Sumar uno en ${countLabels[key]}">+</button>
  </div>`).join('');
  return (remaining ? '<p>Quedan dentro · ' + esc(M.groupLabel(remaining)) + '</p>' : '') +
    '<div data-group-counters>' + controls + '</div><p data-group-total aria-live="polite">' + esc(M.groupLabel(value)) + '</p>' +
    '<button type="button" class="btn" data-count-preset>' + (outgoing ? 'Sale todo el grupo' : 'Solo una persona adulta') + '</button>';
}
function counterValues() {
  return Object.fromEntries([...app.querySelectorAll('[data-count]')].map(input => [input.dataset.count, input.value === '' ? null : input.valueAsNumber]));
}
function counterFeedback() {
  const value = counterValues();
  app.querySelector('[data-group-total]').textContent = M.groupLabel(value) || 'Revisa las cantidades.';
  app.querySelector('[data-group-counters]').dataset.edited = 'true';
  const badge=app.querySelector('[data-answer-state]');
  if(badge)badge.textContent='Editando respuesta';

}
function captureDefaults(data) {
  return {...data.captura_inicial, nombre:data.personas?.[0]?.nombre ?? data.nombre_aviso ?? data.captura_inicial?.nombre ?? '',
    identificacion:data.personas?.[0]?.identificacion || '', medio_ingreso:data.medio_ingreso || '',
    placas:Vehicle.isMotorized(data.medio_ingreso) ? data.placas || data.placa_detectada || '' : ''};
}
function question(step) {
  const f=step.field,name=f.getAttribute('name'),type=f.getAttribute('tipo'),value=step.local[name],options=catalog(step);
  let html='<h2 id="question-title" tabindex="-1" data-question="'+name+'">'+esc(name==='descripcion_vehiculo'?'Datos del vehículo':title(step))+'</h2>'+(notices(step)?'<button class="btn question-help" aria-label="Ayuda" data-act="help">?</button>':'')+answerBadge(step,draft.data,catalog);
  if(name==='descripcion_vehiculo')return html+
    '<div class="vehicle-fields"><label>Descripción<input id="answer" placeholder="Marca y modelo" value="'+esc(value)+'"></label>'+
    '<label>Placas<input id="capture-plate" value="'+esc(draft.data.placas)+'"></label></div>'+
    Vehicle.editor(draft.data,esc,false)+evidenceEditor(false);
  if(name==='identificacion_tag')return html+holderPanel(draft.data);
  if(name==='entrega_tag' && M.cannotLend(draft.data))return html+'<p>Sin préstamo · '+(draft.data.destinos?.some(x=>x.bloqueado||x.bloqueoServidor)?'Domicilio bloqueado':'Se requiere INE verificada')+'</p>';
  if(type==='fotos_salida')return html+evidenceEditor(true);
  if(type==='foto_objeto') html += objectPhotoEditor(draft.data);
  else if(type==='foto_entrada') html += entryPhotoStep(draft.data);
  else if(type==='conteo_grupo') html += groupCounters(step, name);
  else if(type==='captura') {
    const c=captureDefaults(draft.data);
    const choices = (field, selected) => [...flow.querySelectorAll('Campo[name="'+field+'"] > Opcion')].filter(o=>field!=='identificacion'||o.textContent!=='No presenta')
      .map(o=>'<option '+(o.textContent===selected?'selected':'')+'>'+esc(o.textContent)+'</option>').join('');

    html+='<label for="capture-name">Nombre (puede ser parcial)</label><input id="capture-name" value="'+esc(c.nombre)+'" maxlength="120" autocomplete="off">';
    html+='<label for="capture-id">Identificación presentada</label><select id="capture-id"><option value="No presenta">Sin identificación</option>'+choices('identificacion',c.identificacion)+'</select>';
    html+='<label for="capture-medium">Medio de ingreso</label><select id="capture-medium"><option value="">Selecciona cómo ingresa</option>'+choices('medio_ingreso',c.medio_ingreso)+'</select>';
  } else if(['opcion','si_no','checklist','catalogo','referencia'].includes(type)) {
    const opts=type==='si_no'?[{value:'Sí',label:'Sí'},{value:'No',label:'No'}]:options;
    if(type==='referencia') html+='<label for="reference-search">Buscar por nombre, placas, tag o destino</label><input class="search" id="reference-search" placeholder="Escribe para filtrar" type="search">';
    if(type==='checklist') html+='<p class="muted">Puedes elegir varias.</p>';
    html+='<div class="tiles" id="options">'+opts.map(o=>{
      const chosen=Array.isArray(value)?value.includes(o.value):value===o.value;
      return '<button type="button" class="tile" data-value="'+esc(o.value)+'" aria-pressed="'+chosen+'" data-search="'+esc(o.label.toLowerCase())+'"><strong>'+esc(o.label)+'</strong>'+(chosen?'<small>✓ Seleccionado</small>':'')+'</button>';
    }).join('')+'</div>';
    if(!opts.length) html+='<p class="empty">No hay opciones disponibles. Vuelve para revisar el origen o guarda el borrador.</p>';

  } else {
    html+='<label for="answer">'+esc(title(step))+(f.getAttribute('obligatorio')==='true'?' · obligatorio':' · opcional')+'</label>';
    if(type==='archivo') html+='<input id="answer" type="file" accept=".pdf,.png,.jpg,.jpeg"><p class="muted mini">Usa un archivo ficticio. Se conserva solo su nombre, tamaño y tipo; no se sube su contenido.</p>'+(value?'<div class="notice">Referencia guardada: '+esc(value.name)+'. Puedes continuar sin adjuntarla otra vez.</div>'+button('Quitar referencia','clear-file'):'');
    else html+='<input id="answer" type="'+(type==='numero'?'number':'text')+'" '+(type==='numero'?'min="'+esc(f.getAttribute('min')||0)+'" step="1"':'')+' value="'+esc(value)+'" autocomplete="off">';
  }
  if(['autorizaciones','documentos'].includes(step.collection))html+='<div class="actions">'+button('Continuar con respaldo pendiente','defer-backing')+'</div>';
  return html;
}
function manage(step) {
  const list=draft.data[step.collection]||[],g=step.group;
  return '<h2 id="question-title" tabindex="-1">'+esc(g.getAttribute('nombre'))+'</h2>'+notices(step)+list.map((x,i)=>'<div class="card"><b>'+esc(step.collection==='destinos'?M.destLabel(x):step.collection==='personas'?x.nombre:step.collection==='autorizaciones'?[x.respaldo,x.autoriza_nombre,x.resultado].filter(Boolean).join(' · '):[x.folio||x.documento?.name||'Sin documento',x.verificado==='Sí'?'Verificado':'Pendiente'].join(' · '))+'</b>'+'<div class="actions"><button class="link" data-edit="'+i+'">Revisar</button><button class="link" data-remove="'+i+'">Eliminar</button></div></div>').join('')+(!list.length?'<p class="empty">Sin registros. Puedes continuar pendiente si falta el formato.</p>':'')+'<div class="actions">'+button(g.getAttribute('etiqueta_agregar'),'add')+'</div>';
}
function summary() {
  const d=draft.data,allowed=M.allowedDestinations(d),ordinary=M.derived(d,db).necesita_autorizacion==='Sí';
  let html=d.operacion==='entrada'
    ? '<h2 id="question-title" tabindex="-1">¿Está autorizada la entrada?</h2>'+communicationsPanel(d)+'<details><summary>Datos de la entrada</summary>'+liveSummary(d)+'</details>'
    : '<h2 id="question-title" tabindex="-1">Revisa antes de registrar</h2>'+liveSummary(d);
  if(ordinary && allowed.length<(d.destinos||[]).length && allowed.length) html+='<div class="notice warn"><b>Acceso limitado a los destinos autorizados.</b><p>Permitidos: '+esc(allowed.map(M.destLabel).join('; '))+'</p><p>Excluidos: '+esc(d.destinos.filter(x=>!allowed.includes(x)).map(M.destLabel).join('; '))+'</p><label class="check"><input type="checkbox" id="limited" '+(d.alcance_limitado?'checked':'')+'>Confirmo expresamente el alcance limitado; los demás destinos quedan excluidos.</label></div>';
  if(M.derived(d,db).requiere_muebles==='Sí'&&!M.furnitureValid(d)) html+='<div class="notice warn">Formato de muebles faltante o sin verificar. Guarda pendiente. Si una salida física ya ocurrió, registra sus hechos e incidencia sin autorizar el movimiento.</div>';
  const action=d.operacion==='entrada'?'entrada':d.operacion==='salida'?'salida':d.operacion==='objetos'?'objeto':d.operacion==='emergencia'?(d.emergencia_activa==='Sí'?'emergencia':'entrada'):null;
  if(action && d.operacion!=='entrada')html+=publicationPanel(W.publications(d,{id:'vista_previa',action,time:M.now(),status:action==='entrada'?'Entrada propuesta; aún no registrada':action==='salida'?'Salida propuesta; aún no registrada':'Movimiento propuesto',vigilante:'Vigilante Demo'},W.policyFromFlow(flow)),'Mensaje para el grupo');
  if(d.operacion==='entrada')html+=guardControl(d);
  if (action === 'entrada') html += '<p id="entry-permission" class="notice" aria-live="polite" hidden></p>';
  html+='<div class="actions">'+[...flow.querySelectorAll('Acciones > Accion')].filter(n=>E.visible(n,M.derived(d,db))).map(n=>d.operacion==='entrada' && n.getAttribute('id')==='pendiente'?button('Pausar','pause'):button(n.getAttribute('etiqueta'),'commit:'+n.getAttribute('id'),!['pendiente','denegacion'].includes(n.getAttribute('id')))).join('')+'</div>';
  return html;
}
function savedPosts(record){return record?.publicaciones || (record?.publicacion?[record.publicacion]:[]);}
function entryPhotoControls(photo){
  return '<div class="photo-actions"><label class="btn photo-file">Elegir foto<input type="file" data-photo-input accept="image/*"></label>'+
    (photo?'<button type="button" class="btn" data-photo-remove>Quitar foto</button>':'')+
    '<button type="button" class="btn primary" data-photo-camera>Tomar foto para el anuncio</button></div><p class="mini" role="status" data-photo-status></p>';
}
function entryPhotoImage(photo){
  return photo?'<img class="announcement-photo" data-announcement-photo="'+esc(photo.id)+'" alt="Foto del anuncio de entrada">':'';
}
const photoIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h4l2-3h4l2 3h4a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="14" r="3.5"/></svg>';
const galleryIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m4 17 4-4 3 3 4-5 5 6"/></svg>';
async function keepCapture(owner,blob){
  try{
    const photo=await Photos.preparePhoto(blob);
    if(view!=='wizard'||draft!==owner)return;
    (owner.data.fotos_entrada ||= []).push({...photo,origen:'camara',privada:true});
    rememberCase();
    const panel=app.querySelector('[data-entry-photo-step]');
    if(panel){panel.outerHTML=entryPhotoStep(owner.data);Photos.showPhotos(app);}
  }catch{if(draft===owner){owner.readNotice='No se guardó la foto. Vuelve a tomarla.';refreshDeferredRead();}}
}
function entryPhotoOptions(data){
  const photo=Photos.photoOf(data);
  const partial=W.policyFromFlow(flow).perfiles?.[data.tipo_persona]==='parcial';
  const front=!partial && Vehicle.canShareFront(data)?data.ficha_vehiculo?.foto:null;
  const people=(data.integrantes||[]).filter(r=>r.foto?.id).map(r=>({...r.foto,categoria:'foto_anuncio',origen:'persona'}));
  const options=[photo,...people,...(data.fotos_entrada || []).toReversed().filter(x=>!partial||!x.vehiculo),...(!partial?data.fotos_vehiculo||[]:[]).map(x=>({...x,categoria:'foto_anuncio'}))].filter(item=>item?.id && item.origen!=='ficha_vehiculo');
  if(front)options.push({...front,categoria:'foto_anuncio',origen:'ficha_vehiculo'});
  const unique=new Map(options.map(item=>[item.id,item]));
  const selected=unique.get(photo?.id);
  unique.delete(photo?.id);
  return selected?[selected,...unique.values()]:[...unique.values()];
}
function entryPhotoStep(data,page=0){
  const photo=Photos.photoOf(data),options=entryPhotoOptions(data),pageSize=2;
  const pages=Math.max(1,Math.ceil(options.length/pageSize));
  page=Math.max(0,Math.min(page,pages-1));
  const cards=options.slice(page*pageSize,(page+1)*pageSize).map((item,index)=>{
    const selected=item.id===photo?.id;
    const label=item.privada?'Captura '+(page*pageSize+index+1):item.origen==='ficha_vehiculo'?'Frente del vehículo':'Foto '+(page*pageSize+index+1);
    return '<button type="button" class="entry-photo-card" data-entry-photo-select="'+esc(item.id)+'" aria-pressed="'+selected+'">'+
      '<img data-announcement-photo="'+esc(item.id)+'" alt=""><span>'+label+(selected?' · ✓ Elegida':'')+'</span></button>';
  }).join('');
  const pager=pages>1?'<nav class="entry-photo-pages" aria-label="Fotos disponibles">'+
    '<button class="btn" type="button" data-entry-photo-page="'+(page-1)+'" aria-label="Fotos anteriores" '+(page===0?'disabled':'')+'>‹</button>'+
    '<span>'+(page+1)+' / '+pages+'</span><button class="btn" type="button" data-entry-photo-page="'+(page+1)+'" aria-label="Más fotos" '+(page===pages-1?'disabled':'')+'>›</button></nav>':'';
  const hint=photoNotice();
  return '<section data-entry-photo-step>'+(hint?'<p class="mini" data-photo-notice>'+esc(hint)+'</p>':'')+'<div class="entry-photo-grid">'+cards+'</div>'+pager+
    '<div class="entry-photo-grid"><button type="button" class="entry-photo-card entry-photo-new" data-photo-camera>'+photoIcon+'<span>Tomar foto</span></button>'+
    '<label class="entry-photo-card entry-photo-new photo-file">'+galleryIcon+'<span>Elegir archivo</span><input type="file" data-photo-input accept="image/*"></label></div>'+
    (photo?'<button type="button" class="entry-photo-clear" data-photo-remove>Quitar del anuncio</button>':'')+
    '<p class="mini entry-photo-status" role="status" data-photo-status></p></section>';
}
function publicationPanel(posts,title){
  const post=posts[0];if(!post)return '';
  const photo=post.media.find(item=>item.categoria==='foto_anuncio');
  const canEdit=post.requiresPhoto && (view==='wizard' || (view==='saved' && !photo));
  const picture=entryPhotoImage(photo);
  const controls=canEdit?entryPhotoControls(photo):'';
  const hint=canEdit ? '<p class="mini">'+(post.profile==='parcial'?'Fotografía el paquete o la mercancía. Deja fuera la identificación y las placas.':'Fotografía la llegada o el vehículo. Deja fuera la identificación.')+'</p>' : '';
  const state=post.requiresPhoto && !photo ? '<p class="mini"><b>Foto pendiente para el anuncio</b></p>' : '';
  const messages=posts.map(item=>'<section><p class="muted mini"><b>'+esc(item.recipientLabel||'Grupo de bitácora')+'</b></p><pre class="whatsapp-preview">'+esc(item.text)+'</pre></section>').join('');
  return '<section class="post-preview"><h3>'+esc(title)+'</h3>'+picture+state+messages+hint+controls+'</section>';
}
let objectPhotoRead;
function objectPhotoMarkup(photo) {
  return photo?.id?'<img class="vehicle-front-photo" data-object-photo="'+esc(photo.id)+'" alt="Foto del objeto">':'';
}
function objectPhotoEditor(data) {
  return objectPhotoMarkup(data.foto_objeto || data.objeto_recuperado?.foto_objeto)+
    '<label for="object-photo-kind">¿Qué aparece en la foto?</label>'+
    '<select id="object-photo-kind"><option value="evidence">Solo objeto</option><option value="combined">Objeto + identificación · guardar foto y leer nombre</option><option value="text">Etiqueta o referencia</option><option value="plate">Placa</option><option value="ine">INE · solo leer nombre</option></select>'+
    '<div class="photo-actions"><label class="btn photo-file">Elegir foto<input type="file" data-object-photo-file accept="image/*"></label>'+button('Tomar foto','object-photo-camera')+'</div>'+
    '<p role="status" id="object-photo-status"></p><div id="object-photo-review" hidden>'+
    '<label for="object-photo-value">Dato sugerido</label><input id="object-photo-value" maxlength="120">'+button('Usar dato','object-photo-apply')+'</div>';
}
async function captureObjectPhoto(load) {
  const owner=draft;
  const kind=app.querySelector('#object-photo-kind').value;
  const status=app.querySelector('#object-photo-status');
  const review=app.querySelector('#object-photo-review');
  objectPhotoRead?.controller.abort();
  const state={controller:new AbortController(),kind,owner};
  objectPhotoRead=state;
  const {signal}=state.controller;
  const active=()=>draft===owner && view==='wizard' && !signal.aborted && status.isConnected;
  review.hidden=true;
  review.querySelector('label').textContent='Dato sugerido';
  try {
    const image=await load();
    if(!image || !active())return;
    if(kind!=='ine'){
      const photo=await Photos.preparePhoto(image,'foto_objeto');
      if(!active())return;
      recordChange('foto_objeto',photo.id,owner.data.foto_objeto?.id);
      owner.data.foto_objeto=photo;
      delete owner.data.receptor_verificado;
      app.querySelector('img[data-object-photo]')?.remove();
      app.querySelector('#object-photo-kind').previousElementSibling.insertAdjacentHTML('beforebegin',objectPhotoMarkup(photo));
      Photos.showPhotos(app);
    }
    if(kind==='evidence'){status.textContent='Foto lista para guardar.';return;}
    status.textContent='Leyendo la foto…';
    let value;
    if(kind==='combined'){
      const {readIdentity}=await import('./lectura-identificacion.js?v=caseta-turno-38');
      const result=await readIdentity(image,{signal});
      if(!active())return;
      value=result.name;
      const role=owner.data.movimiento_objeto==='Registrar objeto encontrado'?'Titular del objeto':M.receivesObject(owner.data)?'Entrega':'Recibe';
      review.querySelector('label').textContent=[role,result.type].filter(Boolean).join(' · ');
      if(result.type)owner.data.foto_objeto.tipo_documento=result.type;
    }else if(kind==='plate'){
      const {readVehiclePlate}=await import('./lectura-vehiculo.js?v=caseta-placa-47');
      value=await readVehiclePlate(await Photos.photoBlob(owner.data.foto_objeto.id),{signal});
    }else{
      const {readIneName,recognizeLocally}=await import('./ine-ocr.js');
      value=kind==='ine'?await readIneName(image,{signal}):await recognizeLocally(image,{
        signal,label:'la referencia',
        extract:({text,confidence})=>confidence>=65?text.trim().replace(/\s+/g,' ').slice(0,120):''
      });
    }
    if(!active())return;
    review.hidden=!value;
    if(value)review.querySelector('input').value=value;
    status.textContent=value?'Revisa el dato antes de usarlo.':'La lectura no fue clara. Puedes capturar el dato a mano.';
  }catch(error){if(active())status.textContent=error.message+' Puedes capturar el dato a mano.';}
}
function useObjectPhotoValue() {
  const state=objectPhotoRead;
  const review=app.querySelector('#object-photo-review');
  if(state?.owner!==draft || !review || review.hidden)return;
  const value=review.querySelector('input').value.trim();
  if(!value)return;
  const data=draft.data;
  const key=(state.kind==='ine'||state.kind==='combined')?(data.movimiento_objeto==='Registrar objeto encontrado'?'titular_objeto':M.receivesObject(data)?'entrega_nombre':'recibe_nombre')
    :M.receivesObject(data)?'referencia_objeto':'referencia_entrega';
  if(key==='recibe_nombre' && value!==data[key])delete data.receptor_verificado;
  recordChange(key,value,data[key]);
  data[key]=value;
  review.hidden=true;
  app.querySelector('#object-photo-status').textContent='Dato incorporado al registro.';
}
function openDestinations() {
  const original=M.clone(draft.data.destinos||[]);
  const level=draft.data.operacion==='entrada'?'cantidad':'coto';
  destinationMenu={original,rows:[...original],stack:[{level,before:original}]};error='';render();
}
function menuDown(level,values={}) {
  const parent=destinationMenu.stack.at(-1);
  destinationMenu.stack.push({...parent,...values,level,before:M.clone(destinationMenu.rows)});
  error='';render();
}
function toggleDestination(candidate) {
  const key=M.destinationKey(candidate),i=destinationMenu.rows.findIndex(x=>M.destinationKey(x)===key);
  error='';
  if(destinationMenu.quantity==='uno'){
    destinationMenu.rows=[destinationMenu.rows[i] || destinationMenu.original.find(row=>M.destinationKey(row)===key) || {...candidate,id:M.uid()}];
  }else if(i>=0)destinationMenu.rows.splice(i,1);
  else if(destinationMenu.rows.length<Number(flow.querySelector('Grupo[name="destinos"]').getAttribute('maximo')))destinationMenu.rows.push(destinationMenu.original.find(row=>M.destinationKey(row)===key) || {...candidate,id:M.uid()});
  else error='Puedes seleccionar hasta 20 destinos.';
  render();
}
function replaceDestinations(rows) {
  const d=draft.data;
  const removed=(d.destinos||[]).filter(old=>!rows.some(row=>row.id===old.id));
  for(const old of removed){
    M.invalidateDestination(d,old.id);
    if(d.pase_qr?.destino_id===old.id)delete d.pase_qr;
  }
  if(removed.length || rows.some(row=>!d.destinos?.some(old=>old.id===row.id)))delete d.alcance_limitado;
  for(const request of d.solicitudes_whatsapp||[]){
    if(!removed.some(old=>old.id===request.destinationId) || ['Cancelada','Invalidada por cambios','Vencida'].includes(request.status))continue;
    request.status='Cancelada';request.cancelled=M.now();
    d.autorizaciones=(d.autorizaciones||[]).filter(a=>a.solicitud_id!==request.id);
  }
  d.destinos=rows;
  if(!rows.length)d.destinos_confirmados=false;
  W.syncRequests(d);
  for(const r of d.solicitudes_whatsapp||[])if(obsolete(r))void cancelServerRequest(r);
}
function destinationPicker() {
  const state=destinationMenu.stack.at(-1),rows=destinationMenu.rows,g=flow.querySelector('Grupo[name="destinos"]'),field=name=>g.querySelector('Campo[name="'+name+'"]');
  const tiles=(values,attr)=>'<div class="tiles">'+values.map(({value,label,candidate})=>{
    const selected=candidate&&rows.find(x=>M.destinationKey(x)===M.destinationKey(candidate));
    const request=selected && draft.data.solicitudes_whatsapp?.findLast(r=>r.destinationId===selected.id && !['Cancelada','Invalidada por cambios','Vencida'].includes(r.status));
    const status=request?.simulation===false?decisionLabel(draft.data.autorizaciones?.find(a=>a.solicitud_id===request.id))||deliveryLabel(request):request?.status==='Esperando respuesta simulada'?'Solicitud simulada':request?.status;
    return '<button class="tile" data-menu-'+attr+'="'+esc(value)+'" aria-pressed="'+!!selected+'"><strong>'+esc(label)+'</strong>'+(selected?'<small>✓ '+esc(status||'Seleccionado')+'</small>':'')+'</button>';
  }).join('')+'</div>';
  const {quantity}=destinationMenu;
  const titles={cantidad:'¿A cuántos domicilios viene?',coto:'¿Qué coto?',lugar:draft.data.operacion==='salida'?'¿De dónde sale?':draft.data.operacion==='objetos'?'¿A qué destino corresponde?':'¿Qué lugar?',calle:'¿Qué calle?',numero:quantity==='uno'?'Selecciona un número':'Selecciona uno o varios números',detalle:'Detalle de ubicación'};
  let html='<h2 id="question-title" tabindex="-1">'+esc(titles[state.level])+'</h2><p>'+esc([state.coto,state.lugar,state.calle].filter(Boolean).join(' › '))+'</p>';
  html+='<section class="chosen-homes" aria-label="Destinos seleccionados"><h3>Destinos · '+rows.length+'</h3>'+
    rows.map(row=>'<div class="card chosen-home"><span>'+esc(M.destLabel(row))+'</span><button type="button" class="btn" data-menu-remove="'+esc(row.id)+'" aria-label="Quitar '+esc(M.destLabel(row))+'">Quitar</button></div>').join('')+'</section>';
  if(state.level==='cantidad')html+=tiles([{value:'uno',label:'Un domicilio'},{value:'varios',label:'Varios domicilios'}],'cantidad');
  if(state.level==='coto')html+=tiles([...field('coto').children].map(n=>({value:n.textContent,label:n.textContent})),'coto');
  if(state.level==='lugar')html+=tiles([...field('tipo_destino').children].filter(n=>n.nodeName==='Opcion'&&n.textContent!=='Toda la calle').map(n=>({value:n.textContent,label:n.textContent})),'lugar');
  if(state.level==='calle')html+=tiles(M.streets[state.coto].map(c=>({value:c,label:c})),'calle');
  if(state.level==='numero'){
    const numbers=M.houses[state.coto].filter(h=>h.calle===state.calle).map(h=>({value:h.value,label:'Casa '+h.numero,candidate:{coto:state.coto,tipo_destino:'Domicilio',calle:state.calle,domicilio:h.value}}));
    if(M.streetWork(draft.data))numbers.push({value:'toda',label:'Toda la calle · trabajos',candidate:{coto:state.coto,tipo_destino:'Toda la calle',calle:state.calle}});
    html+=''+tiles(numbers,'numero')+'';
  }
  if(state.level==='detalle')html+='<label for="menu-detail">Detalle opcional</label><input id="menu-detail" autocomplete="off">';
  const canContinue=draft.data.operacion!=='entrada' || ['numero','detalle'].includes(state.level) || (state.level==='coto' && quantity==='varios' && rows.length);
  const label=state.level==='coto' && quantity==='varios'?'Terminar destinos':'Continuar';
  html+='<div role="alert">'+esc(error)+'</div><div class="actions">'+(canContinue?button(label,'menu-next',true):'')+button('Cancelar','menu-cancel')+'</div>';
  return html;
}
function requestsWhenReady() {
  const d=draft.data;
  if(d.operacion==='entrada' && flow.querySelector('Comunicaciones')?.getAttribute('solicitud_en')==='continuar_con_datos'){
    if(d.destinos?.length){
      W.prepareRequests(d,draft.id,{policy:W.policyFromFlow(flow)});
      sendReadyRequests(draft);
    }
    return;
  }
  if(d.grupo_edicion) return;
  if(d.destinos_confirmados && (!d.captura_inicial||d.captura_inicial.revisado) && M.derived(d,db).necesita_identificacion==='Sí' && d.personas?.[0]?.nombre && d.tipo_persona && d.asunto)W.prepareRequests(d,draft.id,{policy:W.policyFromFlow(flow)});
}
// Back and section links keep the whole form available for explicit edits.
function nextQuestionIndex(list, index, fromStep) {
  const d = draft.data;
  while (index < list.length - 1) {
    const step = list[index];
    if(d.sin_prestamo && ['entrega_tag','motivo_sin_tag'].includes(step.key)){index++;continue;}
    if(step.key==='captura_inicial' && d.operacion==='entrada' && d.captura_inicial?.revisado && !E.fieldError(step)){
      index++;
      continue;
    }
    if (!d.pase_qr) break;
    if (step.key === 'grupo' && d.grupo && !d.grupo_edicion && !M.groupProblem(d, false)) {
      index++;
      continue;
    }
    const name = step.field?.getAttribute('name');
    const primary = step.collection === 'personas' && !step.manage && step.local.id === d.personas?.[0]?.id;
    const imported = primary ? ['nombre', 'empresa'].includes(name)
      : !step.collection && ['tipo_persona', 'asunto', 'medio_ingreso', 'tiene_placas', 'placas'].includes(name);
    const hasDestination = step.manage && step.collection === 'destinos' && d.destinos_confirmados && d.destinos?.length;
    if (!(hasDestination || (imported && M.present(step.local[name])))) break;
    index += 1;
  }
  return index;
}
function hasRequestsForAllDestinations(data) {
  if (data.operacion !== 'entrada' || !data.destinos?.length) return false;
  const manual = data.autorizaciones?.some(row => !row.solicitud_id && Object.keys(row).some(key => key !== 'id'));
  return !manual && data.destinos.every(dest => data.solicitudes_whatsapp?.some(request =>
    request.destinationId === dest.id && !['Cancelada','Invalidada por cambios','Vencida'].includes(request.status)));
}

let openingReader = false, deferredRead=null;
function refreshDeferredRead(){
  const control=app.querySelector('[data-act="qr-open"]');
  const status=app.querySelector('[data-deferred-read]');
  if(!control || !status)return;
  const state=deferredRead?.status;
  const spinner='<span class="photo-spinner" aria-hidden="true"></span> ';
  control.innerHTML=state==='processing'?spinner+' Foto':state?'Revisar':'Cámara';
  control.setAttribute('aria-label',state==='processing'?'Procesando foto · ver avance':control.textContent);
  if(!state){status.textContent=draft.readNotice||'';return;}
  const partial=draft.partial||{};
  status.textContent=state==='processing'?[partial.name,partial.type,partial.medium,partial.plate].filter(Boolean).join(' · '):state==='unreadable'?'No se pudo leer. Captura los datos o toma otra foto.':deferredRead?.preview || '';
}
function captureValues(data, confirming=false) {
  const saved = captureDefaults(data);
  const name = app.querySelector('#capture-name');
  if (!name) {
    if(app.querySelector('[data-question="nombre_aviso"]'))saved.nombre=app.querySelector('#answer').value.trim();
    return saved;
  }
  const medium = app.querySelector('#capture-medium').value;
  const fields={nombre:name.value.trim(), identificacion:app.querySelector('#capture-id').value==='No presenta' && !confirming && !saved.identificacion && !app.querySelector('#capture-id').dataset.manual?'':app.querySelector('#capture-id').value,
    medio_ingreso:medium, placas:Vehicle.isMotorized(medium) ? (app.querySelector('#capture-plate')?.value.trim() ?? (medium===saved.medio_ingreso?saved.placas:data.placa_detectada || '')) : ''};
  const unchanged=Object.keys(fields).every(key=>fields[key]===saved[key]);
  return {...fields, revisado:Boolean(fields.nombre && (confirming || (unchanged && saved.revisado))),
    fuente:name.dataset.source || saved.fuente || 'manual'};
}
async function applyCameraCapture(owner, result, previous, activeStep, fromHome) {
  const {name, medium, identityCaptured,address,plateWithoutMedium}=result;
  owner.readNotice=result.platePartial?'Placa parcial · '+result.platePartial+' · Completa la placa.':result.unreadable?'Sin lectura · captura los datos o toma otra foto.':'';
  if(!identityCaptured && !medium && !address && !plateWithoutMedium){
    if(app.querySelector('[data-entry-photo-step]') && !result.entryPhoto)render(false);
    refreshDeferredRead();rememberCase();return;
  }
  const photo=result.vehiclePhoto && Vehicle.isMotorized(medium) && await Photos.preparePhoto(result.vehiclePhoto,'frente_vehiculo');
  if (view !== 'wizard' || draft !== owner) return;
  if(current()[cursor]?.key!==activeStep){
    activeStep=current()[cursor]?.key;
    if(!destinationMenu)capture(current()[cursor]);
  }
  const data = owner.data;
  const captureStep = {key:'captura_inicial', field:flow.querySelector('Campo[name="captura_inicial"]'), local:data};
  const next = {...previous};
  if(plateWithoutMedium && !data.placas && data.placa_detectada!==plateWithoutMedium){
    recordChange('placa_detectada',plateWithoutMedium,data.placa_detectada || null);
    data.placa_detectada=plateWithoutMedium;
  }
  if(identityCaptured){
    next.nombre=name || previous.nombre;
    next.identificacion=result.identification || previous.identificacion;
    next.fuente=result.identitySource;
    next.revisado=false;
  }
  if (medium) Object.assign(next,{medio_ingreso:medium,placas:result.plate || (medium===previous.medio_ingreso?previous.placas:''),revisado:false});
  if(identityCaptured || medium)answer(captureStep,next);
  if(address){
    const rows=destinationMenu?.rows || data.destinos || [];
    const existing=rows.find(row=>M.destinationKey(row)===M.destinationKey(address));
    const maximum=Number(flow.querySelector('Grupo[name="destinos"]').getAttribute('maximo'));
    if(destinationMenu){
      const candidate=existing || {...address,id:M.uid()};
      if(destinationMenu.quantity==='uno'){
        destinationMenu.rows=[candidate];
        destinationMenu.readDestination=candidate.id;
      }else if(!existing && rows.length<maximum)destinationMenu.rows=[...rows,candidate];
    }else if(!existing && rows.length<maximum){
      const candidate={...address,id:M.uid()};
      replaceDestinations([...rows,candidate]);
      data.destinos_confirmados=true;
      recordChange('destinos',M.clone(data.destinos),M.clone(rows));
    }
  }
  if (photo) {
    const card = Vehicle.vehicleCard(data);
    recordChange('ficha_vehiculo.foto', photo.id, card.foto?.id || null);
    card.foto = photo;
    Vehicle.syncVehicle(data);
  }
  const list=current();
  const nextStep=list.findIndex(s=>s.field && E.fieldError(s,catalog(s)) || s.manage && s.collection==='destinos' && !data.destinos?.length);
  const same=list.findIndex(step=>step.key===activeStep);
  cursor=!fromHome && same>=0?same:nextStep>=0?nextStep:list.length-1;
  error = '';
  const modal=app.querySelector('dialog[open]');
  if(modal){
    rememberCase();
    const slot=app.querySelector('[data-deferred-read]');
    if(slot)slot.textContent='Lectura lista';
    if(modal.matches('.full-review')){modal.remove();fullReview();}
    return;
  }
  const focused=document.activeElement;
  const focusId=focused?.id,position=focused?.selectionStart;
  const detail=app.querySelector('#menu-detail')?.value;
  render(false);
  if(detail && app.querySelector('#menu-detail'))app.querySelector('#menu-detail').value=detail;
  const restore=focusId && document.getElementById(focusId);
  if(restore){restore.focus({preventScroll:true});if(position!=null)restore.setSelectionRange(position,position);}
}
async function scanEntryPass(autoStart = false, fromHome = false, scope='registro', entryPhoto) {
  if (openingReader || view !== 'wizard' || draft?.data.operacion !== 'entrada') return;
  openingReader = true;
  const editing = draft;
  const activeStep = current()[cursor].key;
  let filledInBackground=false;
  try {
    const [{openPassReader}, {openPassDraft}] = await Promise.all([import('./qr-reader.js?v=caseta-placa-47'), import('./qr-import.js?v=caseta-grupo-40')]);
    if (view !== 'wizard' || editing !== draft || (!entryPhoto && current()[cursor].key !== activeStep)) return;
    const captured = captureValues(editing.data);
    if(!destinationMenu)capture(current()[cursor]);
    editing.readNotice='';delete editing.partial;delete editing.manualIdentity;
    const initialDestinations=JSON.stringify(destinationMenu?.rows||editing.data.destinos||[]);
    const previousName = captured.nombre;
    const previousPlate = captured.placas;
    function describe(data) {
      const changes = [];
      if (previousName && previousName !== data.personas[0].nombre) changes.push('nombre');
      if (previousPlate && previousPlate !== data.placas) changes.push('placas');
      if (editing.data.asunto && editing.data.asunto !== data.asunto) changes.push('asunto');
      if (editing.data.pase_qr && editing.data.pase_qr.destino_clave !== data.pase_qr.destino_clave) changes.push('destino del pase');

      return {data,changes};
    }
    const accepted = await openPassReader(app.closest('main') || app, {
      onPhoto:!entryPhoto && scope==='registro'?blob=>void keepCapture(editing,blob):undefined,
      autoStart,scope,initialPhoto:entryPhoto?.blob,initialCapture:{name:previousName, plate:previousPlate, medium:captured.medio_ingreso,identificacion:captured.identificacion},
      begin:pass => {
        const baseData=destinationMenu?{...editing.data,destinos:M.clone(destinationMenu.rows),destinos_confirmados:false}:editing.data;
        return openPassDraft(flow, baseData, db, pass, editing.id);
      },
      onPartial(part){
        if(view!=='wizard'||editing!==draft||!part)return;
        const slot=app.querySelector('[data-deferred-read]');
        editing.partial={...editing.partial,...part};
        const v=editing.partial;
        if(slot)slot.textContent=[v.name,v.type,v.medium,v.plate].filter(Boolean).join(' · ');
        for(const [id,key,value] of [['capture-id','identificacion',part.type],['capture-medium','medio_ingreso',part.medium],['capture-name','nombre',part.name],['capture-plate','placas',part.plate]]){
          const control=app.querySelector('#'+id);
          if(control && (!control.value || id==='capture-id' && control.value==='No presenta' && !control.dataset.manual) && document.activeElement!==control && value)control.value=value;
        }
      },
      onBackground(read){
        if(view!=='wizard' || editing!==draft)return;
        const firstBackground=read && !filledInBackground;
        filledInBackground ||= Boolean(read);
        deferredRead=read && {...read,owner:editing,photoId:entryPhoto?.id};
        if(firstBackground && current()[cursor].key==='nombre_aviso' && !captureValues(editing.data).nombre){
          cursor++;render();
        }else refreshDeferredRead();
      },
      describe
    });
    if (!accepted || view !== 'wizard' || draft !== editing) return;
    if (accepted.action === 'capture') {
      const openStep=current()[cursor];
      const currentValues=filledInBackground?captureValues(editing.data):captured;
      if(filledInBackground && !destinationMenu)capture(openStep);
      accepted.entryPhoto=!!entryPhoto;
      if(filledInBackground){
        if(currentValues.nombre && currentValues.nombre!==captured.nombre)accepted.name=currentValues.nombre;
        if(currentValues.identificacion && currentValues.identificacion!==captured.identificacion && (currentValues.identificacion!=='No presenta'||editing.manualIdentity))accepted.identification=currentValues.identificacion;
        if(accepted.medium && currentValues.medio_ingreso && currentValues.medio_ingreso!==captured.medio_ingreso)accepted.medium=currentValues.medio_ingreso;
        if(accepted.medium && currentValues.placas && currentValues.placas!==captured.placas)accepted.plate=currentValues.placas;
        if(JSON.stringify(destinationMenu?.rows||editing.data.destinos||[])!==initialDestinations)delete accepted.address;
      }
      delete editing.partial;
      await applyCameraCapture(editing,accepted,currentValues,filledInBackground?openStep.key:activeStep,fromHome && !filledInBackground);
      return;
    }
    recordChange('pase_qr', accepted.pase_qr, draft.data.pase_qr || null);
    destinationMenu=null;
    draft.data = accepted;
    sendReadyRequests(editing);
    const list = current();
    const missing = list.findIndex(step =>
      (step.manage && step.collection === 'destinos' && draft.data.destinos_confirmados === false) ||
      (step.field && E.fieldError(step, catalog(step))));
    const photoStep=list.findIndex(step=>step.key==='foto_entrada');
    cursor=accepted.destinos_confirmados && !Photos.photoOf(accepted) && photoStep>=0
      ? photoStep : missing>=0 ? nextQuestionIndex(list,missing) : list.length-1;
    error = '';
    render();
  } catch (err) {
    const feedback = app.querySelector('#error');
    if (feedback) feedback.textContent = 'No se pudo abrir el lector. ' + err.message;
  } finally { openingReader = false; }
}
function finishMenu(cancel=false) {
  if(!cancel && draft.data.operacion==='entrada'){
    const {stack,quantity,original}=destinationMenu;
    const state=stack.at(-1);
    let rows=destinationMenu.rows;
    if(state.level==='detalle'){
      const candidate={coto:state.coto,tipo_destino:state.lugar,detalle_destino:document.querySelector('#menu-detail')?.value.trim()||''};
      const existing=rows.find(row=>M.destinationKey(row)===M.destinationKey(candidate));
      if(quantity==='uno')rows=[existing || {...candidate,id:M.uid()}];
      else if(!existing && rows.length<Number(flow.querySelector('Grupo[name="destinos"]').getAttribute('maximo')))rows=[...rows,{...candidate,id:M.uid()}];
    }
    const missingNumber=state.level==='numero' && !rows.some(row=>
      row.id===destinationMenu.readDestination || (row.coto===state.coto && row.calle===state.calle));
    if(!rows.length || missingNumber){error='Selecciona un destino.';render();return;}
    if(quantity==='varios' && state.level!=='coto'){
      destinationMenu.rows=rows;
      stack.length=2;
      error='';render();return;
    }
    destinationMenu=null;
    replaceDestinations(rows);
    draft.data.destinos_confirmados=true;
    recordChange('destinos',M.clone(rows),original);
    advance();
    return;
  }
  const state=destinationMenu.stack.pop();
  if(cancel)destinationMenu.rows=M.clone(state.before);
  else if(state.level==='detalle'){
    const x={id:M.uid(),coto:state.coto,tipo_destino:state.lugar,detalle_destino:document.querySelector('#menu-detail')?.value.trim()||''};
    if(!destinationMenu.rows.some(row=>M.destinationKey(row)===M.destinationKey(x)))destinationMenu.rows.push(x);
  }
  if(!destinationMenu.stack.length){
    if(!cancel){
      const rows=destinationMenu.rows;
      replaceDestinations(rows);draft.data.destinos_confirmados=true;recordChange('destinos',M.clone(rows),destinationMenu.original);
    }
    destinationMenu=null;
  }
  if(!cancel)requestsWhenReady();
  error='';render();
}
function visitContext(data){
  if(data.operacion!=='entrada')return '';
  const name=data.personas?.[0]?.nombre || 'Visita por identificar';
  const details=[data.tipo_persona,data.personas?.[0]?.empresa,data.asunto,data.personas?.[0]?.identificacion==='No presenta'?'Sin identificación':data.personas?.[0]?.identificacion,
    M.groupLabel(data.grupo),data.medio_ingreso,data.placas || (data.placa_detectada && 'Placa sugerida '+data.placa_detectada)].filter(Boolean).join(' · ');
  const destinations=destinationMenu?'':homeRows(data);
  return '<section class="visit-context" aria-label="Datos de la visita"><div class="visit-context-data">'+
    '<strong data-visit-name>'+esc(name)+'</strong>'+(details?'<span>'+esc(details)+'</span>':'')+
    '<span data-deferred-read aria-live="polite"></span></div>'+button('Cámara','qr-open',true)+'</section><div data-current-homes aria-live="polite">'+destinations+'</div>';
}
function wizard() {
  enforceTagPolicy(draft.data);
  const list=current();cursor=Math.max(0,Math.min(cursor,list.length-1));const step=list[cursor];

  return (destinationMenu?'':'<div class="step-line">'+stepsTrigger(list,cursor)+button('Resumen','review')+'</div>')+visitContext(draft.data)+'<div class="wizard-content"><section class="panel question">'+(destinationMenu?destinationPicker():(step.summary?summary():step.manage?manage(step):question(step))+'<div id="error" role="alert">'+(error?'<div class="error">'+esc(error)+'</div>':'')+'</div><div class="actions">'+button('Atrás','back')+(!step.summary?button(step.manage?step.group.getAttribute('etiqueta_listo')||'Continuar':'Continuar','next',true):'')+button('Cancelar','cancel')+'</div>')+'</section>'+(draft.data.operacion==='entrada'?'':communicationsPanel(draft.data))+'</div>';
}
function qrRequestStatus(request) {
  if (!request.qrPass || request.simulation===false) return '';
  const status = request.status === 'Autorizado'
    ? '<p><strong>Autorización recibida por WhatsApp simulado. Continúa sin llamar.</strong></p>' : '';
  return '<p>' + esc(request.contactLabel) + ' · Pase ' + esc(request.qrPass.reference) + '</p>' + status;
}
function refreshEntryPermission() {
  const confirm = app.querySelector('.wizard-dock [data-act="commit:entrada"]');
  const notice = app.querySelector('#entry-permission');
  if (!confirm || !notice) return;
  const data = draft.data;
  confirm.disabled = pendingRemoval(data) || (data.operacion==='entrada' && data.vigilante!==guardName()) || !!data.grupo_edicion || !M.ruleOperators.alcance_autorizado(data);
  if (confirm.disabled) {
    confirm.setAttribute('aria-describedby', 'entry-permission');
    notice.textContent = data.operacion==='entrada' && data.vigilante!==guardName()?'Confirma al vigilante.':data.grupo_edicion ? 'Toca Grupo que entra y confirma el conteo antes de registrar la entrada.' : M.allowedDestinations(data).length
      ? 'Confirma el alcance limitado para registrar la entrada únicamente a los destinos autorizados.'
      : 'Falta autorización para registrar la entrada. Puedes completar la captura o guardar el caso pendiente.';
  } else {
    confirm.removeAttribute('aria-describedby');
    notice.textContent = '';
  }
  notice.hidden = !confirm.disabled;
}
function callControls(destination,request){
    const label=M.destLabel(destination);
    const dial=dialLinks(destination);
    if(!request || request.expired&&request.simulation===false)return dial;
    const id=esc(request.id);
    const expanded = request.id === activeCallId;
    const disabled=activeTransfers.has('phone:'+request.id)?'disabled':'';
    const choices = [['Autorizado','Autorizado por teléfono'],['No autorizado','No autorizado'],['No contesta','No contesta']].map(([result,text]) =>
      `<button type="button" class="btn" data-call-id="${id}" data-call-result="${result}" ${disabled}>${text}</button>`
    ).join('');
    return `

      ${request.unconfirmedPhone ? '<p class="mini">Llamada anotada · '+esc(request.unconfirmedPhone.result)+' · pendiente de confirmación en Caseta</p>' : ''}
      ${dial}
      <button type="button" class="btn" data-call-request="${id}" aria-expanded="${expanded}" aria-label="Registrar llamada a ${esc(label)}">Registrar llamada</button>
      ${expanded ? `<div role="group" aria-label="Resultado de la llamada a ${esc(label)}">
        ${feed?.available && request.simulation===false?'<label>Quién respondió<input data-phone-name maxlength="100" value="'+esc(request.phoneName)+'"></label><label>Teléfono (opcional)<input data-phone-number type="tel" maxlength="16" value="'+esc(request.phoneNumber)+'"></label>':''}
        <div class="actions">${choices}<button type="button" class="btn" data-call-cancel>Cancelar llamada</button></div></div>` : ''}
    `;
 }
function communicationsPanel(d) {
  const requests = (d.solicitudes_whatsapp || []).filter(r=>!destinationMenu || destinationMenu.rows.some(row=>row.id===r.destinationId));
  const finalEntry=d.operacion==='entrada' && current()[cursor]?.summary;
  const pendingHomes=finalEntry?(d.destinos||[]).filter(dest=>dest.tipo_destino==='Domicilio' && M.destinationState(dest,d.autorizaciones)==='Pendiente'):[];
  if(!requests.length && !pendingHomes.length)return '';
  const relevant=requests.filter(r=>r.simulation!==false || !obsolete(r));
  if(!relevant.length && !pendingHomes.length)return '';
  const calls=finalEntry?W.pendingCalls(d):[];
  const cards = relevant.map(request => {
    const destination = d.destinos?.find(row => row.id === request.destinationId);
    const canReply = request.simulation!==false && !request.expired && ['Esperando respuesta simulada', 'No contesta'].includes(request.status);
    const response = d.autorizaciones?.find(a=>a.solicitud_id===request.id && a.sourceGroupRef);
    const needsCall=destination && request.status!=='No autorizado' && M.phoneOnly(d,destination) && !M.allowedDestinations(d).includes(destination);
    const options = [['Autorizado','Autorizar'], ['No autorizado','Denegar'], ['No contesta','Sin respuesta']].map(([result,label]) => {
      const quoted = result !== 'No contesta' && request.transportMode === 'texto_citado';
      const revision = quoted ? ' data-reply-revision="' + esc(request.dataRevision) + '"' : '';
      return `<button type="button" class="btn mini" data-reply="${esc(request.id)}" data-result="${result}"${revision}>${label}</button>`;
    });
    return `<div class="card"><b>${esc(destination ? M.destLabel(destination) : request.destinationLabel || request.coto)}</b><br>
      ${destination && !['Cancelada','Invalidada por cambios','Vencida'].includes(request.status) ? destinationBadge(destination, d.autorizaciones, request.status, request) : '<span class="badge">' + esc(request.status) + '</span>'}${qrRequestStatus(request)}
      ${finalEntry && destination?.tipo_destino==='Domicilio'?'<label class="check"><input type="checkbox" data-block-home="'+esc(destination.id)+'" '+(destination.bloqueoServidor?'checked disabled':destination.bloqueado?'checked':'')+'>Domicilio bloqueado</label>':''}
      ${needsCall?'<b>Requiere autorización telefónica</b>'+(!pendingHomes.includes(destination)?dialLinks(destination)+'<p>Solicitud ya resuelta. Se necesita otra solicitud vigente para registrar la llamada.</p>':''):''}
      ${pendingHomes.includes(destination) && !obsolete(request)?callControls(destination,calls.find(row=>row.destinationId===destination.id)):''}
      ${request.delivery && request.delivery!==deliveryLabel(request)?'<p class="mini">'+esc(request.delivery)+'</p>':''}
      ${request.apiError ? '<p class="mini" role="status">'+esc(request.apiError)+'</p>'+'<button class="btn" type="button" data-retry-request="'+esc(request.id)+'">Reintentar</button>' : ''}

      <p class="mini">${esc(request.recipientLabel || (request.audience==='domicilio'?'Contacto del domicilio':'Administración del coto'))}</p>

      ${response?.resultado==='Autorizado' && destination && M.destinationState(destination,d.autorizaciones)==='Pendiente' ? '<p class="mini">Verifica el respaldo de administración para el alcance general.</p>' : ''}
      ${canReply ? '<p class="mini">Simular respuesta citando el mensaje</p><div class="actions">' + options.join('') + '</div>' : ''}
      ${request.phoneFollowUp?.result==='No contesta' ? '<p>Sin respuesta por teléfono</p>' : ''}
    </div>`;
  });
  for(const dest of pendingHomes.filter(dest=>!relevant.some(r=>!obsolete(r) && r.destinationId===dest.id))){
    cards.push('<div class="card"><b>'+esc(M.destLabel(dest))+'</b><p>Pendiente de autorización</p>'+callControls(dest)+'</div>');
  }
  const prepare = requests.some(r => r.status === 'Invalidada por cambios') ? button('Revisar y continuar','prepare-requests') : '';
  return `<div class="communications panel"><h3>Autorizaciones por domicilio</h3>
    ${cards.join('')}${prepare}</div>`;
}
function searchable(value) {return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();}
function insideGroupCard(row) {
  if (row.kind !== 'entry' || !M.stillInside(row.source)) return '';
  const record = row.source;
  const summary = M.groupLabel(record.grupoDentro);
  const amount = record.inside.length;
  const legacy = amount + (amount === 1 ? ' persona identificada dentro' : ' personas identificadas dentro') + ' · sin desglose registrado';
  return '<p data-inside-group="' + esc(record.id) + '">' + (summary ? 'Dentro · ' + esc(summary) : esc(legacy)) + '</p>';
}
function entryTitle(record) {
  if (!M.stillInside(record)) return record.data.personas.map(p => p.nombre).join(', ');
  const names = record.data.personas.filter(p => record.inside.includes(p.id)).map(p => p.nombre);
  if (names.length) return names.join(', ');
  if (record.grupoDentro && M.peopleInGroup(record.grupoDentro)) return 'Acompañantes dentro';
  if (record.grupoDentro?.mascotas) return 'Mascotas dentro';
  return 'Vehículo dentro';
}
function listRecords() {
  const records=[
    ...db.entries.map(e=>({id:e.id,category:M.stillInside(e)?'Personas dentro':'Historial',title:entryTitle(e),searchNames:[...e.data.personas,...e.data.integrantes||[]].map(p=>p.nombre).join(' '),details:[...(e.vehicleInside ? [e.data.placas,e.data.color_vehiculo??e.data.ficha_vehiculo?.color,e.data.senas_vehiculo??e.data.ficha_vehiculo?.fascia,e.data.descripcion_vehiculo] : []),e.data.destinos?.map(M.destLabel).join('; '),db.tags.find(t=>t.entryId===e.id&&t.status!=='Devuelto')?.number].filter(Boolean).join(' · '),status:e.status,kind:'entry',source:e})),
    ...Object.entries(db.remotePresence||{}).filter(([,e])=>e.account===guardName()).map(([id,e])=>({id,category:'Personas dentro',title:e.name,details:[e.plate,e.homes].filter(Boolean).join(' · '),status:e.status+' · Caseta',kind:'remote',source:e})),
    ...db.drafts.filter(e=>!e.remoteCase||e.user===guardName()).map(e=>({id:e.id,category:e.status==='Borrador'?'Borradores':['Denegado','Entrada registrada'].includes(e.status)?'Historial':'Accesos pendientes',title:e.data.personas?.map(p=>p.nombre).join(', ')||e.data.contacto_referencia||'Caso '+e.data.operacion,details:[e.data.placas,e.data.destinos?.map(M.destLabel).join('; ')].filter(Boolean).join(' · '),status:e.status,kind:e.linkedEntryId?'closed':'draft',source:e})),
    ...db.objects.map(e=>({id:e.id,category:e.status==='En resguardo'?'Objetos en resguardo':'Historial',title:e.data.tipo_objeto+' · '+e.data.descripcion_objeto,details:[e.data.referencia_objeto,e.data.lugar_hallazgo,e.data.titular_objeto,e.referencia_entrega,e.data.destinos?.map(M.destLabel).join('; ')].filter(Boolean).join(' · '),status:e.status,kind:'object',source:e})),
    ...db.tags.filter(t=>t.status!=='Devuelto').map(t=>({id:t.id,category:'Tags por recuperar',title:'Tag '+t.number,details:(db.entries.find(e=>e.id===t.entryId)?.data.personas||[]).map(p=>p.nombre).join(', '),status:t.status,kind:'tag',source:t})),
    ...db.events.filter(e=>e.action==='emergencia').map(e=>({id:e.id,category:'Atenciones',title:e.data.servicio,details:e.data.destinos?.map(M.destLabel).join('; ')||e.data.ubicacion_aproximada,status:e.status,kind:'emergency',source:e}))
  ].filter(x=>(filter==='Todos'||x.category===filter)&&searchable([x.title,x.details,x.searchNames].filter(Boolean).join(' ')).includes(searchable(query)));
  return records.length?records.map(recordCard).join(''):'<p class="empty">Sin registros para esta búsqueda.</p>';
}
function recordCard(record){
  const {id,kind,category,status,source}=record;
  const actions=[];
  const primary=(attr,label)=>'<button type="button" class="btn primary" '+attr+'="'+esc(id)+'">'+label+'</button>';
  if(kind==='entry' && category==='Personas dentro')actions.push(primary('data-exit','Registrar salida'));
  if(kind==='draft')actions.push(primary('data-resume','Revisar / continuar'));
  if(kind==='object' && status==='En resguardo')actions.push(primary('data-deliver','Entregar objeto'));
  if(kind==='tag')actions.push(primary('data-return','Registrar recuperación'));
  if(kind==='emergency')actions.push(primary('data-attention','Completar atención'));
  const announcement=postLink(record);
  if(announcement)actions.push(announcement);
  const photos=kind==='object' && (source.data.foto_objeto || source.foto_entrega)
    ? '<details><summary>Fotos</summary>'+objectPhotoMarkup(source.data.foto_objeto)+objectPhotoMarkup(source.foto_entrega)+'</details>':'';
  return '<article class="card record-card"><header><h2>'+esc(record.title)+'</h2><span class="badge">'+esc(status)+'</span></header>'+
    (record.details?'<p class="record-details">'+esc(record.details)+'</p>':'')+
    insideGroupCard(record)+photos+(kind==='entry'?Vehicle.comparison(source,esc):'')+
    (actions.length?'<div class="record-actions">'+actions.join('')+'</div>':'')+'</article>';
}
function listPage(){
  const categories=['Todos','Accesos pendientes','Personas dentro','Objetos en resguardo','Tags por recuperar','Borradores','Atenciones','Historial'];
  const filters=categories.map(category=>'<button type="button" class="btn" data-act="filter:'+esc(category)+'" aria-pressed="'+(category===filter)+'">'+esc(category)+'</button>').join('');
  return '<section class="records-view" aria-labelledby="records-title"><header class="records-heading"><h1 id="records-title">Personas dentro / pendientes</h1>'+
    '<div class="record-navigation">'+button('Volver al inicio','home')+button('Ver registros pendientes','queue',true)+'</div></header>'+
    '<label for="list-search">Buscar registros</label><input id="list-search" type="search" value="'+esc(query)+'" placeholder="Nombre, placa, tag o destino">'+
    '<div class="records-layout"><nav class="record-filters" aria-label="Filtrar registros">'+filters+'</nav>'+
    '<div id="records" class="record-results">'+listRecords()+'</div></div></section>';
}
function refreshListRecords(){
  const records=app.querySelector('#records');
  records.innerHTML=listRecords();
  Photos.showPhotos(records);
}
function postLink(record) {
  const post=record.kind==='entry' && db.publicaciones_whatsapp?.find(item=>item.eventId===record.id);
  if(!post)return '';
  return '<button class="btn" data-show-post="'+esc(record.id)+'">'+(post.state==='pendiente_foto'?'Completar foto del anuncio':'Ver anuncio')+'</button>';
}
let queuePage=0;
function pendingRecords(){
  return db.drafts.filter(row=>(!row.remoteCase||row.user===guardName()) && !row.linkedEntryId && !['Denegado','Entrada registrada'].includes(row.status)).slice().reverse();
}
function pendingStatus(row){
  const homes=row.data.destinos || [];
  if(!homes.length || !row.data.solicitudes_whatsapp?.length)return row.status;
  const states=homes.map(dest=>M.phoneOnly(row.data,dest) && !M.allowedDestinations(row.data).includes(dest)?'Pendiente':M.destinationState(dest,row.data.autorizaciones));
  if(homes.length===1){
    const r=row.data.solicitudes_whatsapp.findLast(x=>x.destinationId===homes[0].id && !obsolete(x));
    if(r?.simulation===false){
      const status=decisionLabel(row.data.autorizaciones?.find(a=>a.solicitud_id===r.id))||deliveryLabel(r);
      return status+(M.phoneOnly(row.data,homes[0])&&states[0]==='Pendiente'?' · Falta llamada':'');
    }
  }
  if(states.every(state=>state==='Autorizado'))return 'Autorizado';
  if(states.every(state=>state==='Pendiente'))return 'Esperando respuesta';
  if(states.every(state=>state==='Denegado'))return 'Denegado';
  return states.filter(state=>state==='Autorizado').length+' / '+states.length+' autorizados';
}
function pendingCell(row){
  const expired=row.data.solicitudes_whatsapp?.filter(r=>!obsolete(r)&&r.expired&&r.simulation===false)||[];
  return expired.length?expired.map(r=>(expired.length>1?'<small>'+esc(r.destinationLabel)+'</small>':'')+expiredButton(r,row.id)).join(''):esc(pendingStatus(row));
}
function queueGrid(){
  const rows=pendingRecords();
  const pages=Math.max(1,Math.ceil(rows.length/3));
  queuePage=Math.min(Math.max(0,queuePage),pages-1);
  return '<section class="panel queue-grid" aria-label="Registros pendientes"><header><h2>Pendientes ('+rows.length+')</h2>'+button('Nuevo registro','home',true)+'</header>'+
    (rows.length?'<table><thead><tr><th>Registro</th><th>Estado</th><th><span class="sr-only">Acción</span></th></tr></thead><tbody>'+rows.slice(queuePage*3,queuePage*3+3).map(row=>'<tr><td><b>'+esc(row.data.personas?.[0]?.nombre || row.data.contacto_referencia || row.data.operacion)+'</b><small>'+esc((row.data.destinos||[]).map(M.destLabel).join(' · '))+'</small></td><td>'+pendingCell(row)+'</td><td><button class="btn" data-resume="'+esc(row.id)+'">Retomar</button></td></tr>').join('')+'</tbody></table>':'<p>Sin registros pendientes.</p>')+
    (pages>1?'<nav aria-label="Páginas de pendientes">'+(queuePage?button('Anterior','queue-prev'):'')+' '+(queuePage+1)+' / '+pages+' '+(queuePage<pages-1?button('Siguiente','queue-next'):'')+'</nav>':'')+'</section>';
}
function refreshPaused(){
  for(const row of pendingRecords()){
    if(view==='wizard' && draft.sourceDraft===row.id)continue;
    for(const request of row.data.solicitudes_whatsapp||[]){
      if(request.simulation!==false || !request.submitted || !request.serverId || obsolete(request) || request.expired)continue;
      if(Date.now()-(request.lastChecked||0)<(feed?.connected?30000:4500))continue;
      const key='request:'+request.serverId;
      if(activeTransfers.has(key))continue;
      activeTransfers.add(key);
      request.lastChecked=Date.now();
      const epoch=request.decisionEpoch;
      readRequest(request.serverId).then(result=>{
        const owner=db.drafts.find(item=>item.id===row.id);
        const r=owner?.data.solicitudes_whatsapp?.find(item=>item.id===request.id && item.serverRevision===request.serverRevision);
        if(!r || r.decisionEpoch!==epoch || obsolete(r) || (view==='wizard' && draft.sourceDraft===owner.id))return;
        const before=[r.status,r.delivery,r.apiAccepted,r.apiError].join('|');
        applyReply(owner,r,result.request);
        if(before!==[r.status,r.delivery,r.apiAccepted,r.apiError].join('|')){
          persist();
          const grid=app.querySelector('.queue-grid');
          if(grid)grid.outerHTML=queueGrid();
        }
      }).catch(()=>{}).finally(()=>activeTransfers.delete(key));
    }
  }
}
function savedPage() {
  return '<section class="panel saved"><span class="success-icon" aria-hidden="true">✓</span><span class="eyebrow">Registro ficticio guardado</span><h1>'+esc(saved.status)+'</h1></section>'+queueGrid()+'<section class="panel"><details><summary>Datos del registro</summary><p>'+timestamp(saved.time)+' · '+esc(saved.vigilante)+'</p>'+liveSummary(saved.data)+'</details><div class="actions">'+(saved.action==='llamada'&&M.allowedDestinations(saved.data).length?button('Continuar a Entrada','call-entry',true):'')+button('Ver personas / pendientes','list')+'</div></section>';
}
function showCancelDialog(){
  if(app.querySelector('#cancel-dialog'))return;
  const dialog=document.createElement('dialog');
  dialog.id='cancel-dialog';
  dialog.setAttribute('aria-labelledby','cancel-title');
  dialog.innerHTML='<h2 id="cancel-title">¿Salir del registro?</h2>'+button('Guardar borrador','save-draft',true)+button('Seguir capturando','keep')+button('Descartar registro','discard');
  app.append(dialog);
  dialog.addEventListener('close',()=>{dialog.remove();app.querySelector('[data-act="cancel"]')?.focus({preventScroll:true});},{once:true});
  dialog.showModal();
}
let lastOptionsKey='', optionsPage=0;
let contentObserver;
function fitWizardContent(){
  contentObserver?.disconnect();
  const content=app.querySelector('.wizard-content');
  if(!content)return;
  const footer=app.querySelector('.wizard-dock');
  const pager=document.createElement('nav');
  pager.className='screen-pages';
  pager.setAttribute('aria-label','Contenido de la pregunta');
  pager.hidden=true;
  pager.innerHTML='<button type="button" aria-label="Ver parte anterior">‹</button><span aria-live="polite"></span><button type="button" aria-label="Ver parte siguiente">›</button>';
  footer.before(pager);
  function sync(){
    const extra=pager.hidden?0:pager.offsetHeight+(parseFloat(getComputedStyle(app).rowGap)||0);
    pager.hidden=content.scrollHeight-content.clientHeight<=extra+1;
    if(pager.hidden)return;
    const span=Math.max(1,content.clientHeight-48);
    const pages=Math.ceil((content.scrollHeight-content.clientHeight)/span)+1;
    const atEnd=content.scrollHeight-content.clientHeight-content.scrollTop<=1;
    pager.firstElementChild.disabled=content.scrollTop<=1;
    pager.lastElementChild.disabled=atEnd;
    pager.querySelector('span').textContent='Parte '+(atEnd?pages:1+Math.round(content.scrollTop/span))+' de '+pages;
  }
  function move(direction){
    content.scrollTop+=direction*Math.max(1,content.clientHeight-48);sync();
  }
  pager.firstElementChild.onclick=()=>move(-1);
  pager.lastElementChild.onclick=()=>move(1);
  content.addEventListener('scroll',sync,{passive:true});
  contentObserver=new ResizeObserver(sync);
  for(const element of [content,...content.children])contentObserver.observe(element);
  sync();
}

function pageOptions(){
  const grid=app.querySelector('.question .tiles');
  const content=app.querySelector('.wizard-content');
  if(!grid || !content)return;
  const menu=destinationMenu?.stack.at(-1);
  const key=JSON.stringify([draft.id,current()[cursor]?.key,menu?.level,menu?.coto,menu?.lugar,menu?.calle]);
  if(key!==lastOptionsKey){optionsPage=0;lastOptionsKey=key;}
  const buttons=[...grid.children];
  const picker=app.querySelector('#reference-search');
  const choices=buttons.filter(b=>!picker?.value || searchable(b.dataset.search).includes(searchable(picker.value)));
  let pager=content.querySelector('.option-pages');
  pager?.remove();
  for(const b of buttons)b.hidden=!choices.includes(b);
  if(!choices.length || content.scrollHeight<=content.clientHeight+1 || !matchMedia('(max-width: 850px), (max-height: 750px)').matches)return;
  pager=document.createElement('nav');
  pager.className='option-pages';
  pager.setAttribute('aria-label','Páginas de opciones');
  pager.innerHTML='<button type="button" aria-label="Opciones anteriores">‹</button><span aria-live="polite"></span><button type="button" aria-label="Opciones siguientes">›</button>';
  grid.after(pager);
  const cols=Math.max(1,getComputedStyle(grid).gridTemplateColumns.split(' ').length);
  let size=cols;
  // Measure the tallest tile so changing pages never hides the controls.
  const tallest=Math.max(...choices.map(b=>b.getBoundingClientRect().height));
  const spare=content.clientHeight-(content.scrollHeight-grid.offsetHeight);
  size=Math.max(cols,cols*Math.floor((spare+6)/(tallest+6)));
  const pages=Math.ceil(choices.length/size);
  optionsPage=Math.min(optionsPage,pages-1);
  function show(){
    choices.forEach((b,i)=>b.hidden=Math.floor(i/size)!==optionsPage);
    pager.firstElementChild.disabled=optionsPage===0;
    pager.lastElementChild.disabled=optionsPage===pages-1;
    pager.querySelector('span').textContent=(optionsPage+1)+' / '+pages;
    content.scrollTop=0;
  }
  pager.firstElementChild.onclick=()=>{optionsPage--;show();};
  pager.lastElementChild.onclick=()=>{optionsPage++;show();};
  pager.hidden=pages<=1;
  show();
}
window.addEventListener('resize',()=>{if(view==='wizard')pageOptions();});
const navigation=stepHistory((id,route)=>{
  if(draft?.id!==id || saveBusy || db.commits[id])return false;
  if(view==='wizard'){
    if(!destinationMenu)capture(current()[cursor]);
    else destinationMenu.detail=app.querySelector('#menu-detail')?.value||'';
    if(!route){
      const row={id:draft.sourceDraft||M.uid(),data:M.clone(draft.data),status:'En pausa',
        stepKey:current()[cursor].key,created:draft.created,updated:M.now(),changes:draft.changes,vigilante:guardName(),
        ...(draft.data.remoteCase?{remoteCase:true,user:guardName()}:{})};
      draft.sourceDraft=row.id;
      db.drafts=db.drafts.filter(x=>x.id!==row.id).concat(row);
      persist();forgetCapture();view='home';destinationMenu=null;render();return true;
    }
  }else if(view==='home' && route){
    const row=db.drafts.find(x=>x.id===draft.sourceDraft && !x.linkedEntryId);
    if(!row)return false;
    draft.data=M.clone(row.data);
    view='wizard';
  }else return false;
  const index=current().findIndex(s=>s.key===route.key);
  if(index<0)return false;
  cursor=index;error='';activeCallId=null;
  if(route.path){
    const original=M.clone(draft.data.destinos||[]);
    const rows=destinationMenu?.rows||[...original];
    const detail=destinationMenu?.detail;
    destinationMenu={original,rows,quantity:route.quantity,detail,
      stack:route.path.map(level=>({...level,before:M.clone(rows)}))};
  }else destinationMenu=null;
  render();
  const field=app.querySelector('#menu-detail');
  if(field)field.value=destinationMenu?.detail||'';
  return true;
});
function render(focus=true) {
  if(deferredRead && (view!=='wizard' || draft!==deferredRead.owner)){
    const reading=deferredRead;
    deferredRead=null;
    reading.cancel();
  }
  const controls = document.querySelector('#page_controls');
  controls.innerHTML = view === 'home' ? demoTools() : '';
  controls.closest('footer').hidden = view !== 'home';
  app.innerHTML=view==='tags'?tagPage(filter):view==='home'?home():view==='queue'?queueGrid():view==='list'?listPage():view==='saved'?savedPage()+publicationPanel(savedPosts(saved),liveEntry(saved)?'Anuncio de entrada':savedPosts(saved)[0]?.state==='pendiente_foto'?'WhatsApp pendiente · falta foto':'WhatsApp sin enviar · guardado en este navegador')+entryStatus(saved):wizard();
  Photos.showPhotos(app);
  refreshPlateReview();
  refreshDeferredRead();
  if(view==='home')Photos.clearTemporaryPhotos();
  if(view==='wizard'){
    const question=app.querySelector('.question');
    const next=question.querySelector(destinationMenu?'[data-act="menu-next"]':'[data-act="next"]');
    const nav=(next || question.querySelector(destinationMenu?'[data-act="menu-cancel"]':'[data-act="back"]'))?.closest('.actions');
    if(nav){
      if(!next){
        const commits=question.querySelector('[data-act^="commit:"]')?.closest('.actions');
        if(commits){commits.classList.add('dock-decisions');nav.prepend(commits);}
      }
      const cancel=nav.querySelector('[data-act="cancel"],[data-act="menu-cancel"]');
      if(cancel){
        if(destinationMenu){cancel.dataset.act='cancel-menu';nav.insertAdjacentHTML('beforeend',button('Atrás','menu-back'));}
        cancel.classList.add('danger');cancel.textContent='×';cancel.setAttribute('aria-label','Cancelar');nav.prepend(cancel);
      }
      if(next && next.textContent!=='Terminar destinos')next.textContent='Siguiente';
      if(!destinationMenu && current()[cursor].field?.getAttribute('tipo')==='captura'){
        nav.prepend(question.querySelector('#error'));
      }
      nav.classList.add('wizard-dock');app.append(nav);updateSendWarning();pageOptions();fitWizardContent();
    }
  }
  displaySync();
  if(view==='wizard')navigation.record(draft.id,current()[cursor].key,destinationMenu);
  else navigation.record(null);
  if (view === 'wizard') {rememberCase();refreshEntryPermission(); if(current()[cursor]?.summary)queueMicrotask(refreshPending);}
  if(focus) (app.querySelector('#question-title, h1') || app).focus({preventScroll:true});
}
function recordChange(key,value,previous) {
  draft.changes.push({key,previous,value,time:M.now(),vigilante:guardName()});
}
function answer(step,value) {
  const name=step.field.getAttribute('name'),old=M.clone(step.local[name]??null);
  if(E.setAnswer(flow,draft.data,db,step,value)) {
    recordChange(step.key,value,old);
    if(['captura_inicial','medio_ingreso'].includes(name) && !Vehicle.isMotorized(draft.data.medio_ingreso)){
      delete draft.data.fotos_vehiculo;
      if(draft.data.responsable_tag==='conductor'){delete draft.data.responsable_tag;delete draft.data.conductor;delete draft.data.identificacion_tag;}
    }
    if(step.field.getAttribute('accion')==='recuperar_ingreso') M.recoverEntry(draft.data,db,value);
    if(step.field.getAttribute('accion')==='recuperar_objeto') M.recoverObject(draft.data,db,value);
    W.syncRequests(draft.data);
  }
}
function capture(step, confirming=false) {
  if(!step?.field)return;
  if(step.key==='identificacion_tag'){if(app.querySelector('#holder-name'))saveHolder();return;}
  if(step.key==='descripcion_vehiculo' && app.querySelector('#capture-plate')){
    const d=draft.data,plate=app.querySelector('#capture-plate').value.trim().toUpperCase();
    if(plate!==(d.placas||'')){
      answer({field:flow.querySelector('Campo[name="tiene_placas"]'),local:d,key:'tiene_placas'},plate?'Sí':'');
      if(plate)answer({field:flow.querySelector('Campo[name="placas"]'),local:d,key:'placas'},plate);
    }
  }
  if(step.field.getAttribute('tipo')==='conteo_grupo') {
    if(step.key==='grupo'){
      if(confirming && app.querySelector('.party')){
        delete draft.data.grupo_edicion;
        answer(step,counts(members(draft.data)));
      }
      return;
    }
    const counters = app.querySelector('[data-group-counters]');
    if(!counters || !(confirming || counters.dataset.edited)) return;
    const value = counterValues();
    answer(step, value);
    return;
  }
  if(step.field.getAttribute('tipo')==='captura'){
    if(app.querySelector('#capture-name'))answer(step,captureValues(draft.data,confirming));
    return;
  }
  const input=document.querySelector('#answer');
  if(input&&step.field.getAttribute('tipo')!=='archivo')answer(step,input.value.trim());
}
function advance(onContinue=true) {
  const step=current()[cursor];capture(step,true);
  if(onContinue)requestsWhenReady();
  if(step.field) {
    error=E.fieldError(step,catalog(step));
    if(!error && step.key==='grupo_salen')error=M.groupProblem(draft.data, true, db.entries.find(row=>row.id===draft.data.ingreso_id));
    if(error){render();return;}
  }
  if(step.manage) {
    const rows=draft.data[step.collection]||[];
    if(rows.length<Number(step.group.getAttribute('minimo'))) {error='Agrega al menos un registro.';render();return;}
    if(step.collection==='destinos'&&!M.ruleOperators.destinos_unicos(draft.data)){error='Ese destino ya existe. Elimina el duplicado.';render();return;}
    if(step.collection==='autorizaciones') for(const a of rows) if(a.respaldo==='Formato'&&a.resultado==='Autorizado'&&!(a.folio||a.documento)){error='Un formato autorizado necesita folio o documento y verificación.';render();return;}
    if(step.collection==='destinos' && M.derived(draft.data,db).necesita_identificacion==='Sí'){
      draft.data.destinos_confirmados=true;
    }
  }
  const list=current(),index=list.findIndex(x=>x.key===step.key);
  cursor=nextQuestionIndex(list,index<0?Math.min(cursor,list.length-1):Math.min(index+1,list.length-1),step);
  if(list[cursor]?.key!==step.key)dismissPlateReview();
  error='';
  if(draft.data.operacion==='entrada' && list[cursor].key==='destinos.manage' && !draft.data.destinos?.length){openDestinations();return;}
  render();
}
async function checkServerGrants(owner){
 const ids=new Set(M.allowedDestinations(owner.data).map(dest=>dest.id));
 const requests=(owner.data.solicitudes_whatsapp||[]).filter(r=>ids.has(r.destinationId) && r.simulation===false && r.apiAccepted && !obsolete(r));
 if([...ids].some(id=>owner.data.destinos.find(d=>d.id===id)?.tipo_destino==='Domicilio' && !requests.some(r=>r.destinationId===id)))throw Error('Falta autorización vigente de Caseta.');
 const checks=await Promise.all(requests.map(r=>readRequest(r.serverId)));
 for(const [i,r] of requests.entries()){
  const response=checks[i];
  if(view!=='wizard' || owner!==draft)throw Error('Cambió el registro durante la consulta.');
  reconcileReply(owner,r,response);
  if(response.request.decision!=='approved')throw Error('Revisa la autorización vigente para '+r.destinationLabel+'.');
 }
}
async function close(action) {
  if(saveBusy)return;
  const d=draft.data;
  enforceTagPolicy(d);
  E.prune(flow,d,db);
  W.syncRequests(d);
  const errors=E.validate(flow,d,db,action,catalog);
  if(action==='entrada' && (draft.remoteUpdate||Object.values(d.syncCases||{}).some(x=>syncState.conflicts?.includes(x.id))))errors.push({message:'Revisa primero los cambios de Caseta.'});
  if(action==='entrada' && (pendingRemoval(d)||d.solicitudes_whatsapp?.some(r=>r.cancelError||r.cancelling)))errors.push({message:'Confirma primero la cancelación pendiente.'});
  if(action==='entrada' && d.operacion==='entrada' && d.vigilante!==guardName())errors.push({message:'Confirma al vigilante en Resumen.'});
  if(action==='salida' && (d.tipo_salida==='Salida de muebles' || d.asunto==='Movimiento de muebles' && d.vehiculo_sale==='Sí') && !d.fotos_salida?.length)errors.push({message:'Falta la foto de salida de la mudanza.'});
  if(action==='entrada' && d.asunto==='Movimiento de muebles' && !hasMovingPhoto(d))errors.push({message:'Falta la foto de entrada de la mudanza.'});
  if(errors.length){error=errors.map(e=>e.message).join(' ');render();return;}
  saveBusy=true;app.inert=true;app.setAttribute('aria-busy','true');
  try {
    if(action==='entrada' && d.operacion==='entrada' && !d.ensayo_local && W.policyFromFlow(flow).mode==='real'){
     await checkServerGrants(draft);
     if(!M.ruleOperators.alcance_autorizado(d))throw Error('Revisa los destinos autorizados antes de registrar la entrada.');
    }
    await Photos.savePhoto(d);
    const next=M.clone(db);
    if(draft.sourceAttention)d.atencion_id=draft.sourceAttention;
    saved=M.commit(next,d,action,draft.id);
    if(['entrada','salida','hechos','objeto','emergencia'].includes(action) && flow.querySelector('Comunicaciones')?.getAttribute('publicacion_en')==='movimiento_registrado'){
      next.publicaciones_whatsapp ||= [];
      if(!savedPosts(saved).length){
        saved.publicaciones=W.publications(saved.data,saved,W.policyFromFlow(flow)).map(post=>{
          const existing=next.publicaciones_whatsapp.find(p=>p.idempotencyKey===post.idempotencyKey);
          if(existing)return existing;
          next.publicaciones_whatsapp.push(post);
          return post;
        });
        saved.publicacion=saved.publicaciones[0];
      }
    }
    next.events.at(-1).changes=M.clone(draft.changes);
    if(draft.sourceDraft) next.drafts=next.drafts.filter(x=>x.id!==draft.sourceDraft);
    storeRecords(next);db=next;forgetCapture();view='saved';error='';render();
    if(liveEntry(saved))void notifyEntry(saved);
    else if(['salida','hechos'].includes(action))publishPresence(db.entries.find(x=>x.id===d.ingreso_id));
    else if(d.operacion==='entrada')publishCase(d,action==='denegacion'?'closed':'draft');
  } catch(e) {error='No se guardó: '+e.message;render();}
  finally{saveBusy=false;app.inert=false;app.removeAttribute('aria-busy');}
}
const sitemap = document.querySelector('#sitemap');
const menuToggle = document.querySelector('[aria-controls="sitemap"]');
function simulateMessageReply(data, id, result, revision) {
  const request = data.solicitudes_whatsapp?.find(r => r.id === id);
  if (revision !== undefined && String(request?.dataRevision) !== String(revision)) throw Error('La solicitud ha cambiado. Revisa el destino antes de continuar.');
  if (result === 'No contesta')return W.reply(data,id,result);
  const source=request.audience==='grupo_notificaciones_coto'
    ? {sourceGroupRef:request.recipientRef}
    : {actorRef:request.expectedActorRef};
  if(request?.transportMode==='botones_interactivos'){
    const option=request.quickReplies.find(row=>row.decision===result);
    return W.replyQuick(data,{...option,...source});
  }
  const text = result === 'Autorizado' ? 'AUTORIZAR' : 'DENEGAR';
  return W.replyQuoted(data, {
    text, requestId:id, destinationId:request.destinationId, dataRevision:request.dataRevision,
    quotedMessageId:request.outgoingMessageId,...source,
    responseMessageId:['demo',id,request.dataRevision,text].join('-')
  });
}
function setMenu(open) {
  sitemap.hidden = !open;
  menuToggle.setAttribute('aria-expanded',String(open));
  menuToggle.setAttribute('aria-label',open ? 'Cerrar navegación' : 'Abrir navegación');
  if (open) sitemap.querySelector('a:not([hidden])')?.focus();
}
if (location.hostname !== 'neibora.panax.io') {
  sitemap.querySelector('.portal-nav').hidden = true;
  document.querySelector('#logo').closest('a').href = '/accesos/';
}
document.querySelector('#caseta-settings').addEventListener('click',()=>{
  setMenu(false);
  configure(()=>{
    const panel=app.querySelector('[data-entry-photo-step]');
    if(panel){panel.outerHTML=entryPhotoStep(draft.data);Photos.showPhotos(app);}
    menuToggle.focus();
  });
});
menuToggle.addEventListener('click', () => setMenu(sitemap.hidden));
document.addEventListener('click', event => {
  if (!sitemap.hidden && !sitemap.contains(event.target) && !menuToggle.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !sitemap.hidden) {
    setMenu(false);
    menuToggle.focus();
  }
});

async function saveDraft(action) {
  if(saveBusy)return;
  saveBusy=true;
  const pausing=action==='pause',login=action==='portal-login';
  try{
    const step=current()[cursor];
    if((pausing || login) && !destinationMenu)capture(step);
    await Photos.savePhoto(draft.data);
    const next=M.clone(db);
    const row={id:draft.sourceDraft||M.uid(),...(draft.data.remoteCase?{remoteCase:true,user:guardName()}:{}),data:M.clone(draft.data),status:pausing?'En pausa':'Borrador',stepKey:step.key,created:draft.created,updated:M.now(),changes:draft.changes,vigilante:'Vigilante Demo'};
    if(login && destinationMenu){
      row.destinationMenu=M.clone(destinationMenu);
      row.destinationMenu.detail=app.querySelector('#menu-detail')?.value || '';
    }
    next.drafts=next.drafts.filter(item=>item.id!==row.id);
    next.drafts.push(row);
    publishCase(row.data,'draft');storeRecords(next);db=next;forgetCapture();
    if(login){
      sessionStorage.setItem('caseta-regreso',row.id);
      if(location.origin==='https://neibora.com'){
        (await import('./google-session.js?v=caseta-pwa-41')).forgetGoogleSession();
        location.reload();
      }else location.assign('/portal/#login');
      return;
    }
    view=pausing?'queue':'home';queuePage=0;render();refreshPending();
  }catch(e){error='No se guardó el borrador: '+e.message;render();}
  finally{saveBusy=false;}
}

async function handleAction(event) {
  const link=event.target.closest('[data-dial]');
  if(link){
    localStorage.setItem('caseta-dial',link.dataset.dial);
    for(const a of app.querySelectorAll('[data-dial]'))for(const cls of ['primary','preferred'])a.classList.toggle(cls,a.dataset.dial===link.dataset.dial);
    return;
  }
  const el=event.target.closest('button');if(!el)return;
  if(el.dataset.expired){
    const owner=el.dataset.source?db.drafts.find(x=>x.id===el.dataset.source):draft;
    const r=owner?.data.solicitudes_whatsapp?.find(x=>x.id===el.dataset.expired);
    if(r)showExpiry(owner,r,el.dataset.source);
    return;
  }
  if(el.hasAttribute('data-member-add')){addMember(el.dataset.memberAdd);return;}
  if(el.hasAttribute('data-member-remove')){
    const d=draft.data,id=el.dataset.memberRemove;
    if(d.personas[0].id===id)return;
    const row=members(d).find(r=>r.id===id);
    if(!row)return;
    readingMembers.get(row)?.abort();
    d.integrantes=d.integrantes.filter(r=>r!==row);
    d.personas=d.personas.filter(p=>p.id!==id);
    if(d.responsable_tag===id){delete d.responsable_tag;delete d.identificacion_tag;delete d.conductor;}
    updateGroup();return;
  }
  if(el.hasAttribute('data-view-update') && draft?.remoteUpdate){
    if(confirm('¿Cargar los cambios de la otra caseta?')){
      const row=draft.remoteUpdate;
      await receiveCase(row,true);delete draft.remoteUpdate;syncNote='';displaySync();
    }
    return;
  }
  if(el.hasAttribute('data-sync-retry')){
    await withdrawals?.flush(true);await feed?.pull();return;
  }
  if(el.dataset.syncResolve){
    if(confirm('¿Usar la versión de Caseta y descartar los cambios locales de este caso?')){
      try{await feed.acceptRemote(el.dataset.syncResolve);}catch{syncNote='No se pudo actualizar el caso';displaySync();}
    }
    return;
  }
  if(el.dataset.retryCancel){
    const req=draft.data.solicitudes_whatsapp.find(r=>r.id===el.dataset.retryCancel);
    if(req)await cancelServerRequest(req,true);return;
  }
  if(el.dataset.tags){filter=el.dataset.tags;view='tags';render();return;}
  if(el.dataset.act==='help'){
    const dialog=document.createElement('dialog');dialog.className='panel';
    dialog.innerHTML=notices(current()[cursor])+button('Cerrar','review-close');
    app.append(dialog);dialog.onclose=()=>dialog.remove();dialog.showModal();return;
  }
  if(el.dataset.act==='review-close'){el.closest('dialog').close();return;}
  if(el.hasAttribute('data-shot-camera')){await addShot(()=>Photos.takePhoto(app,{title:'Vehículo'}));return;}
  if(el.dataset.removeShot){
    capture(current()[cursor]);
    const field=draft.data.operacion==='salida'?'fotos_salida':'fotos_vehiculo';
    draft.data[field]=draft.data[field].filter(x=>x.id!==el.dataset.removeShot);
    render(false);return;
  }
  if(el.dataset.dropHome){
    if(!confirm('¿Quitar el domicilio y borrar su solicitud de entrada?'))return;
    capture(current()[cursor]);
    const key=current()[cursor].key;
    replaceDestinations(draft.data.destinos.filter(x=>x.id!==el.dataset.dropHome));
    if(!draft.data.destinos.length)draft.data.destinos_confirmados=false;
    cursor=Math.max(0,current().findIndex(x=>x.key===(draft.data.destinos.length?key:'destinos.manage')));
    render(false);return;
  }
  if(el.dataset.act==='review'||el.dataset.answerKey==='summary'){
    if(!destinationMenu)capture(current()[cursor]);
    el.closest('dialog')?.remove();fullReview();return;
  }
  if(el.dataset.answerKey==='summary-final'){cursor=current().length-1;render();return;}
  if(el.dataset.act==='menu-back'){if(!navigation.back())finishMenu(true);return;}
  if(el.dataset.act==='cancel-menu'){
    if(confirm('¿Descartar los cambios de destinos?')){destinationMenu=null;render();}
    return;
  }
  if(el.dataset.act==='object-photo-camera'){
    await captureObjectPhoto(()=>Photos.takePhoto(app.closest('main')||app,{title:'Foto del objeto o documento'}));
    return;
  }
  if(el.dataset.act==='object-photo-apply'){useObjectPhotoValue();return;}
  if(el.hasAttribute('data-count-step')) {
    const input = app.querySelector('[data-count="' + el.dataset.category + '"]');
    input.value = Math.max(0, Math.min(Number(input.max), (input.valueAsNumber || 0) + Number(el.dataset.countStep)));
    counterFeedback(); return;
  }
  if(el.hasAttribute('data-count-preset')) {
    const entry = draft.data.operacion === 'salida' && db.entries.find(row => row.id === draft.data.ingreso_id);
    const preset = entry ? entry.grupoDentro : {adultos:1, ninos:0, mascotas:0};
    if(entry) {
      const names = current().find(step=>step.key==='personas_salen');
      if(names) answer(names,[...entry.inside]);
    }
    for(const input of app.querySelectorAll('[data-count]')) input.value = preset[input.dataset.count];
    counterFeedback(); return;
  }
  if(el.hasAttribute('data-vehicle-zoom')){
    const dialog=Vehicle.openPhoto(app.closest('main')||app,db.entries.find(row=>row.id===el.dataset.vehicleZoom),esc);
    if(dialog)Photos.showPhotos(dialog);
    return;
  }
  if(el.hasAttribute('data-read-plate')){
    void startPlateReview(draft,draft.data.ficha_vehiculo?.foto?.id);
    return;
  }
  if(el.hasAttribute('data-plate-cancel')){
    dismissPlateReview();refreshPlateReview();app.querySelector('[data-read-plate]')?.focus();
    return;
  }
  if(el.hasAttribute('data-plate-apply')){
    applyPlateReview();
    return;
  }
  if(el.hasAttribute('data-vehicle-camera')){await scanEntryPass(true,false,'vehiculo');return;}
  if(el.matches('[data-vehicle-remove],[data-use-vehicle-photo]')){
    await editVehicle(el);
    return;
  }
  if(el.hasAttribute('data-show-post')) {
    saved=db.events.find(row=>row.id===el.dataset.showPost);
    if(saved?.publicacion){view='saved';render();}
    return;
  }
  if(el.hasAttribute('data-photo-remove') || el.hasAttribute('data-photo-camera')){
    if(el.hasAttribute('data-photo-remove')){await editPhoto(el,null);return;}
    await editPhoto(el,()=>Photos.takePhoto(app.closest('main')||app));return;
  }
  if(el.hasAttribute('data-entry-photo-select')){
    const photo=entryPhotoOptions(draft.data).find(item=>item.id===el.dataset.entryPhotoSelect);
    if(photo && photo.id!==Photos.photoOf(draft.data)?.id){
      await editPhoto(el,null,photo);
    }
    return;
  }
  if(el.hasAttribute('data-entry-photo-page')){
    if(changingPhoto)return;
    const direction=el.getAttribute('aria-label');
    el.closest('[data-entry-photo-step]').outerHTML=entryPhotoStep(draft.data,Number(el.dataset.entryPhotoPage));
    const panel=app.querySelector('[data-entry-photo-step]');
    Photos.showPhotos(panel);
    (panel.querySelector('[aria-label="'+direction+'"]:not(:disabled)') || panel.querySelector('[data-entry-photo-select]'))?.focus({preventScroll:true});
    return;
  }
  if(el.dataset.act==='steps'){
    const key=current()[cursor]?.key;
    capture(current()[cursor]);
    const list=current();
    const position=list.findIndex(step=>step.key===key);
    if(position>=0)cursor=position;
    const dialog=stepsDialog(list,draft,cursor,catalog);
    if(draft.data.operacion==='entrada')dialog.querySelector('footer').insertAdjacentHTML('afterbegin',button('Pausar','pause'));
    app.append(dialog);
    dialog.addEventListener('close',()=>{
      if(!dialog.isConnected)return;
      dialog.remove();render(false);
      app.querySelector('[data-act="steps"]')?.focus({preventScroll:true});
    },{once:true});
    dialog.showModal();
    dialog.querySelector('.answer-row[aria-current]')?.scrollIntoView({block:'nearest'});
    return;
  }
  if(el.hasAttribute('data-close-steps')){el.closest('dialog').close();return;}
  if(el.hasAttribute('data-answer-key')){
    const target=current().findIndex(step=>step.key===el.dataset.answerKey);
    if(target>=0){cursor=target;error='';render();}
    return;
  }
  if(el.dataset.act==='qr-open'){
    if(deferredRead)deferredRead.resume();
    else await scanEntryPass(true);
    return;
  }
  if(el.dataset.act==='menu-next'||el.dataset.act==='menu-cancel'){finishMenu(el.dataset.act==='menu-cancel');return;}
  if(destinationMenu && !el.hasAttribute('data-reply')){
    const s=destinationMenu.stack.at(-1);
    if(el.hasAttribute('data-menu-remove')){
      if(draft.data.destinos?.some(x=>x.id===el.dataset.menuRemove)){
        if(!confirm('¿Quitar el domicilio y borrar su solicitud de entrada?'))return;
        replaceDestinations(draft.data.destinos.filter(x=>x.id!==el.dataset.menuRemove));
        destinationMenu.original=destinationMenu.original.filter(x=>x.id!==el.dataset.menuRemove);
        for(const level of destinationMenu.stack)level.before=level.before.filter(x=>x.id!==el.dataset.menuRemove);
      }
      destinationMenu.rows=destinationMenu.rows.filter(row=>row.id!==el.dataset.menuRemove);
      error='';render();
      return;
    }
    if(el.hasAttribute('data-menu-cantidad')){
      destinationMenu.quantity=el.dataset.menuCantidad;
      menuDown('coto');
      if(destinationMenu.quantity==='uno' && destinationMenu.rows.length>1){
        destinationMenu.rows=[];render();
      }
    }
    if(el.hasAttribute('data-menu-coto'))menuDown('lugar',{coto:el.dataset.menuCoto});
    if(el.hasAttribute('data-menu-lugar'))menuDown(el.dataset.menuLugar==='Domicilio'?'calle':'detalle',{lugar:el.dataset.menuLugar});
    if(el.hasAttribute('data-menu-calle'))menuDown('numero',{calle:el.dataset.menuCalle});
    if(el.hasAttribute('data-menu-numero'))toggleDestination({coto:s.coto,calle:s.calle,tipo_destino:el.dataset.menuNumero==='toda'?'Toda la calle':'Domicilio',...(el.dataset.menuNumero==='toda'?{}:{domicilio:el.dataset.menuNumero})});
    return;
  }
  if(el.hasAttribute('data-start')) {const op=el.dataset.start;if(op==='lista'){filter='Todos';view='list';render();}else start(op);return;}
  if(el.hasAttribute('data-value')) {
    const step=current()[cursor],type=step.field.getAttribute('tipo'),value=el.dataset.value;
    if(type==='checklist') {const values=step.local[step.field.getAttribute('name')]||[];answer(step,values.includes(value)?values.filter(x=>x!==value):[...values,value]);render();}
    else{answer(step,value);advance(false);}
    return;
  }
  if(el.hasAttribute('data-retry-request')){
    const r=draft.data.solicitudes_whatsapp.find(row=>row.id===el.dataset.retryRequest);
    if(r && !obsolete(r))void contactGroup(draft,r);
    return;
  }
  if(el.hasAttribute('data-retry-entry')){
    if(saved?.id===el.dataset.retryEntry)void notifyEntry(saved);
    return;
  }
  if(el.hasAttribute('data-reply')){
    const step=current()[cursor],key=step.key;capture(step);
    try {
      simulateMessageReply(draft.data, el.dataset.reply, el.dataset.result, el.dataset.replyRevision);
      recordChange('whatsapp.respuesta', el.dataset.result, null);
      const index = current().findIndex(s => s.key === key);
      if (index >= 0) cursor = index;
      error = '';
    } catch(e) {error=e.message;}
    render();return;
  }
  if (el.hasAttribute('data-call-request') || el.hasAttribute('data-call-cancel')) {
    activeCallId = el.dataset.callRequest && el.dataset.callRequest !== activeCallId ? el.dataset.callRequest : null;
    error = ''; render(false);
    if (activeCallId) app.querySelector('[data-call-result]')?.focus();
    return;
  }
  if (el.hasAttribute('data-call-result')) {
    const owner=draft,result=el.dataset.callResult;
    const req=W.pendingCalls(owner.data).find(row=>row.id===el.dataset.callId);
    if(!req)return;
    const nameInput=el.closest('[role="group"]').querySelector('[data-phone-name]');
    if(nameInput && result!=='No contesta'){
      req.phoneName=nameInput.value.trim();
      req.phoneNumber=el.closest('[role="group"]').querySelector('[data-phone-number]').value.trim();
      nameInput.setCustomValidity(req.phoneName?'':'Indica quién respondió.');
      if(!nameInput.reportValidity())return;
    }
    const key='phone:'+req.id;
    if(activeTransfers.has(key))return;
    activeTransfers.add(key);
    for(const control of el.closest('[role="group"]').querySelectorAll('[data-call-result]'))control.disabled=true;
    try {
      if(req.simulation===false){
        if(!req.serverId)throw Error('Falta la solicitud de Caseta para confirmar la llamada.');
        req.operador=guardName();
        const payload=phoneBody(req,result);
        const useV2=Boolean(nameInput);
        if(useV2){
          payload.source='phone';
          if(result!=='No contesta'){
            payload.authorizerName=req.phoneName;
            if(req.phoneNumber)payload.authorizerPhone=req.phoneNumber;
          }
        }
        const response=await W.casetaApi((useV2?'v2/':'')+'requests/'+encodeURIComponent(req.serverId)+(useV2?'/decision':'/phone'),payload);
        if(view!=='wizard' || owner!==draft)return;
        reconcileReply(owner,req,response);
        if(result==='No contesta')req.phoneFollowUp={result,time:M.now(),simulation:false};
        delete req.unconfirmedPhone;
      }else W.phoneReply(owner.data,req.id,result);
      recordChange('llamada.seguimiento', {solicitud:req.id, resultado:result}, null);
      activeCallId = null;
      cursor = current().length - 1;
      error = '';
    } catch (err) {
      if(view!=='wizard' || owner!==draft)return;
      if(req.simulation===false && W.pendingCalls(owner.data).includes(req)){
        req.unconfirmedPhone={result,time:M.now()};
        recordChange('llamada.pendiente', {solicitud:req.id, resultado:result}, null);
      }
      error=err.status===404?'Caseta aún no tiene esta solicitud. La llamada quedó anotada.':err.message;
    } finally {activeTransfers.delete(key);}
    render(); return;
  }
  if(el.hasAttribute('data-evidence')){
    draft.data.evidencias_bitacora ||= [];
    draft.data.evidencias_bitacora.push({id:M.uid(),categoria:el.dataset.evidence,ref:'demo://medio/'+M.uid(),simulation:true});
    render();return;
  }
  if(el.hasAttribute('data-edit')) {
    const step=current()[cursor],item=draft.data[step.collection][Number(el.dataset.edit)];
    if(step.collection==='destinos'){openDestinations();return;}
    cursor=current().findIndex(x=>x.local?.id===item.id);render();return;
  }
  if(el.hasAttribute('data-remove')) {
    const step=current()[cursor],list=draft.data[step.collection],removed=list[Number(el.dataset.remove)];
    if(step.collection==='destinos'){replaceDestinations(list.filter(x=>x!==removed));render();return;}
    if(step.collection==='autorizaciones') delete draft.data.alcance_limitado;
    list.splice(Number(el.dataset.remove),1);recordChange(step.collection+'.remove',removed.id,null);
    W.syncRequests(draft.data);
    cursor=current().findIndex(x=>x.key===step.key);render();return;
  }
  if(el.hasAttribute('data-exit')) {start('salida');draft.data.ingreso_id=el.dataset.exit;M.recoverEntry(draft.data,db,el.dataset.exit);cursor=current().findIndex(x=>x.key==='tipo_salida');render();return;}
  if(el.hasAttribute('data-deliver')) {start('objetos');Object.assign(draft.data,{movimiento_objeto:'Entregar desde caseta',objeto_id:el.dataset.deliver});M.recoverObject(draft.data,db,el.dataset.deliver);cursor=current().findIndex(x=>x.key==='foto_objeto');render();return;}
  if(el.hasAttribute('data-resume')) {
    const source=db.drafts.find(x=>x.id===el.dataset.resume);start(source.data.operacion,source.data);draft.sourceDraft=source.id;draft.changes=M.clone(source.changes||[]);cursor=Math.max(0,current().findIndex(step=>step.key===source.stepKey));render();sendReadyRequests(draft);refreshPending();return;
  }
  if(el.hasAttribute('data-return')) {
    const t=db.tags.find(x=>x.id===el.dataset.return && x.status!=='Devuelto');if(t)releaseTag(t);return;
  }
  if(el.hasAttribute('data-attention')) {
    const source=db.events.find(x=>x.id===el.dataset.attention);start('emergencia',source.data);draft.sourceAttention=source.id;render();return;
  }
  const action=el.dataset.act;
  if(!action)return;
  if(action.startsWith('commit:')){close(action.split(':')[1]);return;}
  if(action.startsWith('filter:')){
    filter=action.slice(7);
    for(const control of app.querySelectorAll('.record-filters button')){
      control.setAttribute('aria-pressed',String(control===el));
    }
    refreshListRecords();
    return;
  }
  switch(action) {
    case 'qr-home': start('entrada'); scanEntryPass(true,true); break;
    case 'next':advance();break;
    case 'ine-read':await scanEntryPass(true,false,'identificacion');break;
    case 'prepare-requests':{
      if(draft.data.grupo_edicion){error='Confirma primero el conteo en Grupo que entra.';render();break;}
      capture(current()[cursor]);try{requestsWhenReady();error='';}catch(e){error=e.message;}render();break;
    }
    case 'defer-backing': {
      const step=current()[cursor];capture(step);
      requestsWhenReady();
      if(step.collection==='autorizaciones'){step.local.resultado='Pendiente de verificar';step.local.verificado='No';}
      else step.local.verificado='No';
      cursor=current().findIndex(x=>x.key===step.collection+'.manage')+1;error='';render();break;
    }
    case 'back':if(navigation.back())break;capture(current()[cursor]);cursor=Math.max(0,cursor-1);error='';render();break;
    case 'cancel':capture(current()[cursor]);showCancelDialog();break;
    case 'keep':app.querySelector('#cancel-dialog')?.close();break;
    case 'discard':if(draft.sourceDraft){db.drafts=db.drafts.filter(row=>row.id!==draft.sourceDraft);persist();}forgetCapture();W.cancelRequests(draft.data);for(const r of draft.data.solicitudes_whatsapp||[])void cancelServerRequest(r);view='home';render();break;
    case 'portal-login':
    case 'pause':
    case 'save-draft':await saveDraft(el.dataset.act);break;
    case 'add': {
      const step=current()[cursor],list=draft.data[step.collection],max=Number(step.group.getAttribute('maximo'));
      if(step.collection==='destinos'){openDestinations();break;}
      if(list.length>=max){error='Límite de registros alcanzado.';render();break;}
      const row={id:M.uid()};list.push(row);W.syncRequests(draft.data);cursor=current().findIndex(x=>x.local?.id===row.id);error='';render();break;
    }
    case 'clear-file':{const step=current()[cursor];answer(step,undefined);render();break;}
    case 'home':view='home';render();break;
    case 'list':view='list';render();break;
    case 'queue':view='queue';queuePage=0;render();refreshPending();break;
    case 'queue-next':queuePage++;render();break;
    case 'queue-prev':queuePage--;render();break;
    case 'reset':db=M.newDatabase();persist();render();await Photos.clearSavedPhotos().catch(()=>{});break;
    case 'example': {
      const index=Number(document.querySelector('#example').value),example=scenarios[index];
      start(example.data.operacion,{...example.data,ensayo_local:true});cursor=current().length-1;render();break;
    }
    case 'call-entry': {
      const data=M.clone(saved.data),reference=saved.id;start('entrada',data);draft.data.llamada_id=reference;
      // El contacto ya capturado se conserva; la identidad es un evento diferente.
      render();break;
    }
    case 'export': {
      const url=URL.createObjectURL(new Blob([JSON.stringify(db,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='neibora-registros-ficticios.json';link.click();URL.revokeObjectURL(url);break;
    }
  }
}
app.addEventListener('click',handleAction);
document.querySelector('#page_controls').addEventListener('click',handleAction);
app.addEventListener('input',event=>{
  const input=event.target;
  if(input.hasAttribute('data-count')) {counterFeedback();return;}
  if(input.id==='vehicle-color' || input.id==='vehicle-marks'){
    Vehicle.vehicleCard(draft.data);
    draft.data[input.id==='vehicle-color'?'color_vehiculo':'senas_vehiculo']=input.value.trim();
    return;
  }
  if(view==='wizard' && (input.id==='answer' || input.id.startsWith('capture-'))){
    if(input.id==='answer' && current()[cursor]?.key==='nombre_aviso' && !draft.data.solicitudes_whatsapp?.length){
      capture(current()[cursor]);rememberCase();
    }
    const badge=app.querySelector('[data-answer-state]');
    if(badge)badge.textContent='Editando respuesta';
  }
  if(input.id==='reference-search') {
    optionsPage=0;pageOptions();
  }
  if(view==='wizard' && (input.id==='capture-name' || (input.id==='answer' && app.querySelector('[data-question="nombre_aviso"]')))){
    const name=app.querySelector('[data-visit-name]');
    if(name)name.textContent=input.value.trim() || 'Visita por identificar';
  }
  if(input.id==='list-search') {
    query=input.value;refreshListRecords();
  }
});
app.addEventListener('change',event=>{
  if(event.target.matches('[data-holder-file]')){
    const file=event.target.files[0];
    if(file){event.target.value='';void readHolder(file);}
    return;
  }
  if(event.target.matches('#holder-name,#holder-type')){saveHolder();return;}
  if(event.target.hasAttribute('data-member-id')){
    const row=draft.data.integrantes?.find(r=>r.id===event.target.dataset.memberId);
    if(row){row.identificacion=event.target.value;rememberCase();}
    return;
  }
  if(event.target.hasAttribute('data-member-photo')){
    const file=event.target.files[0];
    if(file)void readMemberPhoto(event.target.dataset.memberPhoto,file);
    return;
  }
  if(event.target.matches('[data-shot-file]')){
    const file=event.target.files[0];if(file)void addShot(()=>file);return;
  }
  if(event.target.matches('[data-guard]')){
    draft.data.vigilante=event.target.checked?guardName():'';
    app.querySelectorAll('[data-guard]').forEach(box=>box.checked=event.target.checked);
    refreshEntryPermission();app.querySelector('.full-review')?.refreshSubmit?.();rememberCase();return;
  }
  if(event.target.matches('[data-block-home]')){
    const row=draft.data.destinos.find(x=>x.id===event.target.dataset.blockHome);
    if(row){row.bloqueado=event.target.checked;delete draft.data.alcance_limitado;render(false);}
    return;
  }
  if(event.target.hasAttribute('data-object-photo-file')){
    const file=event.target.files[0];
    event.target.value='';
    if(file)void captureObjectPhoto(()=>file);
    return;
  }
  if(event.target.id==='capture-id'){event.target.dataset.manual='1';draft.manualIdentity=true;}
  if(event.target.id==='capture-medium'){
    capture(current()[cursor]);
  }
  if(event.target.id==='vehicle-color' || event.target.id==='vehicle-marks'){
    const input=event.target,value=input.value.trim(),previous=input.dataset.original;
    if(value!==previous)recordChange(input.id==='vehicle-color'?'color_vehiculo':'senas_vehiculo',value,previous);
    input.dataset.original=value;
    return;
  }
  if(event.target.hasAttribute('data-vehicle-file')){
    if(event.target.files[0])void editVehicle(event.target,event.target.files[0]);
    return;
  }
  if(event.target.hasAttribute('data-photo-input')) {
    const file=event.target.files[0];
    if(file) void editPhoto(event.target,()=>file);
    return;
  }
  if(event.target.id==='limited'){draft.data.alcance_limitado=event.target.checked;recordChange('alcance_limitado',event.target.checked,null);refreshEntryPermission();}
  if(event.target.id==='answer' && event.target.type==='file') {
    const file=event.target.files[0];if(file){answer(current()[cursor],{name:file.name,size:file.size,type:file.type,soloReferencia:true});render();}
  }
});
let changingPhoto=false, plateReview=null;
function dismissPlateReview() {
  plateReview?.controller.abort();
  plateReview=null;
}
function refreshPlateReview() {
  if(plateReview && (view!=='wizard' || draft!==plateReview.owner || draft.data.ficha_vehiculo?.foto?.id!==plateReview.photoId))dismissPlateReview();
  const slot=app.querySelector('[data-plate-review]');
  if(!slot)return;
  const state=plateReview;
  if(!state){slot.replaceChildren();return;}
  const cancel='<button type="button" class="btn" data-plate-cancel>Descartar lectura</button>';
  slot.innerHTML='<p class="mini" role="status" data-plate-status>'+esc(state.status)+'</p>'+(state.reading?cancel:
    '<label for="vehicle-read-plate">'+(state.value?'Placa sugerida':'Placa manual')+'</label><input id="vehicle-read-plate" maxlength="30" autocapitalize="characters" autocomplete="off" data-plate-candidate value="'+esc(state.value)+'"><div class="actions"><button type="button" class="btn primary" data-plate-apply>Confirmar placa</button>'+cancel+'</div>');
  if(!state.reading)slot.querySelector('[data-plate-candidate]').oninput=event=>{state.value=event.target.value;};
}
async function startPlateReview(owner,photoId) {
  if(!photoId || view!=='wizard' || owner!==draft)return;
  dismissPlateReview();
  const state={owner,photoId,controller:new AbortController(),reading:true,value:'',status:'Leyendo las placas de la foto…'};
  plateReview=state;refreshPlateReview();
  try {
    const {readVehicle}=await import('./lectura-vehiculo.js?v=caseta-placa-47');
    const blob=await Photos.photoBlob(photoId);
    const {plate:value,platePartial}=await readVehicle(blob,{signal:state.controller.signal});
    state.value=value;
    state.status=platePartial?'Placa parcial · '+platePartial+' · Completa la placa.':value?'Lectura propuesta. Compárala con la foto antes de usarla.':'No se distinguió una placa con claridad. Puedes escribirla o tomar otra foto.';
  } catch(e) {
    state.status=e.message+' Puedes escribir la placa o tomar otra foto.';
  } finally {
    state.reading=false;
    if(plateReview===state)refreshPlateReview();
  }
}
function applyPlateReview() {
  const state=plateReview;
  if(!state || state.reading || view!=='wizard' || draft!==state.owner)return;
  const data=draft.data,step=current()[cursor];
  try {
    if(step.key!=='placas')capture(step);
    const previous=data.placas || '';
    const value=Vehicle.acceptPlate(data,state.photoId,state.value);
    recordChange('placas',value,previous);
    E.prune(flow,data,db);W.syncRequests(data);
    const list=current(),same=list.findIndex(item=>item.key===step.key);
    cursor=same>=0?same:Math.max(0,list.findIndex(item=>item.key==='descripcion_vehiculo'));
    dismissPlateReview();render(false);
    const status=app.querySelector('[data-vehicle-status]');
    if(status)status.textContent='Placas registradas: '+value;
  } catch(e) {
    const status=app.querySelector('[data-plate-status]');
    if(status)status.textContent=e.message;
  }
}
async function editVehicle(control,file) {
  const editor=control.closest('[data-vehicle-editor]');
  if(!editor || editor.dataset.busy || view!=='wizard' || saveBusy)return;
  const owner=draft;
  const status=editor.querySelector('[data-vehicle-status]');
  editor.dataset.busy='true';
  try{
    let photo;
    if(file){
      dismissPlateReview();refreshPlateReview();
      photo=await Photos.preparePhoto(file,'frente_vehiculo');
    }
    if(view!=='wizard'||draft!==owner||!editor.isConnected)return;
    capture(current()[cursor]);
    const d=owner.data,card=Vehicle.vehicleCard(d);
    if(control.hasAttribute('data-use-vehicle-photo')){
      const previous=Photos.photoOf(d)?.id;
      Vehicle.shareFront(d);
      recordChange('foto_anuncio',card.foto.id,previous||null);
    }else{
      const previous=card.foto?.id;
      if(photo)card.foto=photo;
      else delete card.foto;
      Vehicle.syncVehicle(d);
      recordChange('ficha_vehiculo.foto',photo?.id||null,previous||null);
    }
    render(false);
    const replacement=app.querySelector('[data-vehicle-status]');
    if(replacement)replacement.textContent=control.hasAttribute('data-use-vehicle-photo')?'Foto elegida para el anuncio.':photo?'Foto frontal guardada en la ficha.':'Foto frontal retirada.';
    app.querySelector('[data-vehicle-camera]')?.focus({preventScroll:true});
    if(photo)void startPlateReview(owner,photo.id);
  }catch(e){if(status.isConnected)status.textContent=e.message;}
  finally{delete editor.dataset.busy;}
}
async function editPhoto(control, source, selected) {
  if(changingPhoto || saveBusy || !['wizard','saved'].includes(view))return;
  changingPhoto=true;
  const owner=view==='saved'?saved:draft;
  const initialView=view;
  const panel=control.closest('.post-preview, [data-entry-photo-step]');
  const isEntryPhoto=panel.hasAttribute('data-entry-photo-step');
  const status=panel.querySelector('[data-photo-status]');
  try{
    const file=source && await source();
    if(source && !file)return;
    if(!panel.isConnected)return;
    if(file){
      status.innerHTML='<span role="presentation" class="photo-spinner"></span> Procesando foto…';
      panel.setAttribute('aria-busy','true');
    }
    const photo=selected || (file && await Photos.preparePhoto(file));
    if(selected && !await Photos.photoBlob(selected.id))throw Error('Esta foto ya no está disponible.');
    if(initialView!==view || owner!==(view==='saved'?saved:draft) || (!isEntryPhoto && !panel.isConnected))return;
    const media=(owner.data.evidencias_bitacora||[]).filter(item=>item.categoria!=='foto_anuncio');
    if(photo)media.push(photo);
    if(view==='saved'){
      const next=M.clone(db);
      const entry=next.entries.find(item=>item.id===owner.id);
      const recorded=next.events.find(item=>item.id===owner.id);
      const pending=savedPosts(recorded).filter(post=>post.state==='pendiente_foto');
      if(!entry || !pending.length || !photo)return;
      entry.data.evidencias_bitacora=media;
      recorded.data.evidencias_bitacora=M.clone(media);
      await Photos.savePhoto(recorded.data);
      for(const post of pending){post.media.push(photo);post.state='lista';}
      const refreshed=new Map(savedPosts(recorded).map(post=>[post.id,post]));
      recorded.publicacion=savedPosts(recorded)[0];
      recorded.changes||=[];
      recorded.changes.push({key:'foto_anuncio',value:photo.id,time:M.now(),vigilante:'Vigilante Demo'});
      next.publicaciones_whatsapp=next.publicaciones_whatsapp.map(p=>refreshed.get(p.id)||p);
      for(const key of Object.keys(next.commits))if(next.commits[key].id===owner.id)next.commits[key]=recorded;
      storeRecords(next);db=next;saved=recorded;render();if(liveEntry(recorded))void notifyEntry(recorded);return;
    }
    const old=Photos.photoOf(owner.data);
    if(isEntryPhoto){
      const options=new Map((owner.data.fotos_entrada || []).map(item=>[item.id,item]));
      for(const item of [old,photo]){
        if(item && !['persona','ficha_vehiculo'].includes(item.origen))options.set(item.id,item);
      }
      owner.data.fotos_entrada=[...options.values()];
    }
    owner.data.evidencias_bitacora=media;
    recordChange('foto_anuncio',photo?.id||null,old?.id||null);
    if(isEntryPhoto){
      const currentPanel=app.querySelector('[data-entry-photo-step]');
      if(currentPanel)currentPanel.outerHTML=entryPhotoStep(owner.data);
      if(deferredRead?.photoId && deferredRead.photoId!==photo?.id)deferredRead.cancel();
      rememberCase();
      if(file && photo && owner.data.operacion==='entrada' &&
        (!owner.data.medio_ingreso || (Vehicle.isMotorized(owner.data.medio_ingreso) && !owner.data.placas))){
        const blob=await Photos.photoBlob(photo.id);
        if(blob && view==='wizard' && owner===draft && Photos.photoOf(owner.data)?.id===photo.id){
          void scanEntryPass(false,false,'registro',{id:photo.id,blob});
        }
      }
    }
    // Only redraw publication previews. Unsubmitted text in the current question survives.
    for(const preview of app.querySelectorAll('.post-preview')){
      const title=preview.querySelector('h3').textContent;
      const post=
        W.publications(owner.data,{id:'vista_previa',action:'entrada',time:M.now(),status:'Entrada propuesta; aún no registrada',vigilante:'Vigilante Demo'},W.policyFromFlow(flow));
      preview.outerHTML=publicationPanel(post,title);
    }
    Photos.showPhotos(app);
    const replacement=app.querySelector('[data-photo-status]');
    if(replacement)replacement.textContent=photo?'Foto incorporada al anuncio.':'Foto retirada.';
    (selected?app.querySelector('[data-entry-photo-select][aria-pressed=true]'):app.querySelector('[data-photo-camera]'))?.focus({preventScroll:true});
  }catch(e){if(status?.isConnected)status.textContent=e.message;}
  finally{panel.removeAttribute('aria-busy');changingPhoto=false;}
}
try {
  if(location.origin==='https://neibora.com')await (await import('./google-session.js?v=caseta-pwa-41')).login(app);
  if(new URLSearchParams(location.search).get('vista')==='autorizaciones'){
    document.querySelector('#page_controls').closest('footer').hidden=true;
    (await import('./autorizaciones.js?v=caseta-sync-39')).residentInbox(app,W.casetaApi,esc);
  }else{
  const response=await fetch('./flujo.xml',{cache:'no-store'});if(!response.ok)throw Error('No se pudo cargar el XML.');
  if(!localStorage.getItem(storageKey)){
    const restored=JSON.parse(await readSnapshot(storageKey)||'null');
    if(restored?.version===2)db=restored;
  }
  flow=E.parseFlow(await response.text());W.policyFromFlow(flow);

  const handoff=sessionStorage.getItem('caseta-retomar-equipo');
  sessionStorage.removeItem('caseta-retomar-equipo');
  const expiredId=sessionStorage.getItem('caseta-expirada');
  sessionStorage.removeItem('caseta-expirada');
  const resumeId=sessionStorage.getItem('caseta-regreso');
  const active=JSON.parse(sessionStorage.getItem(openCaseKey) || await readSnapshot(openCaseKey) || 'null');
  const beginSync=W.policyFromFlow(flow).mode==='real'?startSync():null;
  let handoffError='';
  if(validId(handoff)){
    if(active?.user===guardName() && active?.draft && !db.commits[active.draft.id] || resumeId){
      handoffError='Pausa la visita abierta antes de retomar otra.';
    }else try{
      const {case:row}=await W.casetaApi('v2/cases/'+handoff);
      if(row?.visitId?.toLowerCase()!==handoff || row.state!=='draft'||!validId(row.data?.visitId)||!row.data.destinations?.length)throw Error();
      const existing=db.drafts.find(x=>x.data.caso_id===row.data.visitId.toLowerCase() && !x.remoteCase);
      if(existing)throw Error('Esta visita ya está en tus pendientes. Retómala desde ahí.');
      incoming=true;
      await receiveCase(row,true);
      const source=pendingRecords().find(x=>x.id===handoff && x.remoteCase && x.data.syncCases?.[row.cotoId]?.version===row.version);
      if(!source)throw Error();
      start('entrada',source.data);
      draft.sourceDraft=source.id;
      cursor=Math.max(0,current().findIndex(step=>step.key==='captura_inicial'));
      render();rememberCase();
    }catch(e){handoffError=e.message.startsWith('Esta visita ya')?e.message:'Registro no disponible. Actualiza los pendientes.';}
    finally{incoming=false;}
  }
  beginSync?.();
  render();
  if(active?.user===guardName() && active?.draft?.data?.operacion==='entrada' && !db.commits[active.draft.id] && !resumeId){
    draft=active.draft;cursor=active.cursor;view='wizard';
    for(const r of draft.data.solicitudes_whatsapp||[])delete r.cancelling;
    render();
    sendReadyRequests(draft);refreshPending();
  }else if(resumeId){
    sessionStorage.removeItem('caseta-regreso');
    const source=db.drafts.find(row=>row.id===resumeId);
    if(source){
      start(source.data.operacion,source.data);draft.sourceDraft=source.id;
      draft.created=source.created;
      draft.changes=M.clone(source.changes || []);
      const steps=current(),index=steps.findIndex(step=>step.key===source.stepKey);
      cursor=index>=0?index:nextQuestionIndex(steps,0);
      destinationMenu=source.destinationMenu ? M.clone(source.destinationMenu) : null;
      render();
      const detail=app.querySelector('#menu-detail');
      if(detail)detail.value=destinationMenu?.detail || '';
    }
  }
  if(validId(expiredId)&&view==='wizard')openExpiredById(expiredId);
  if(handoffError){
    const notice=document.createElement('p');notice.setAttribute('role','alert');
    notice.textContent=handoffError;app.prepend(notice);
  }
  }
} catch(e) {app.innerHTML='<section class="panel"><h1>No se pudo abrir la demo</h1><p>'+esc(e.message)+'</p><p>Ejecuta el servidor local indicado en README.md; no abras el HTML directamente como archivo.</p></section>';}

function enforceTagPolicy(d){
  if(d.operacion!=='entrada')return;
  if(M.cannotLend(d)){
    d.entrega_tag='No';
    d.motivo_sin_tag=d.destinos?.some(x=>x.bloqueado||x.bloqueoServidor)?'Domicilio bloqueado':'Sin INE verificada';
    d.sin_prestamo=true;
    delete d.numero_tag;delete d.responsable_tag;delete d.conductor;delete d.identificacion_tag;
  }else if(d.sin_prestamo){
    delete d.entrega_tag;delete d.motivo_sin_tag;delete d.sin_prestamo;
  }
}
function hasMovingPhoto(d){
  return Photos.photoOf(d) || d.ficha_vehiculo?.foto || d.fotos_vehiculo?.length;
}
function evidenceEditor(exit){
  const d=draft.data,source=db.entries.find(row=>row.id===d.ingreso_id)?.data;
  const gallery=(items,prior)=>items.map(item=>'<figure><img data-vehicle-photo="'+esc(item.id)+'" alt="'+esc(item.categoria)+'"><figcaption>'+(prior?'Entrada · ':'')+esc(item.categoria)+(prior?'':' <button class="btn" type="button" data-remove-shot="'+esc(item.id)+'">Quitar</button>')+'</figcaption></figure>').join('');
  const before=exit && source?[source.ficha_vehiculo?.foto,...source.fotos_vehiculo||[],Photos.photoOf(source)].filter(Boolean):[];
  const items=exit?d.fotos_salida:d.fotos_vehiculo;
  return '<section class="evidence"><div class="entry-photo-grid">'+gallery(before,true)+gallery(items||[],false)+'</div><label for="shot-kind">Vista</label><select id="shot-kind">'+
    ['Frente','Trasera','Carga','Otra',...(exit?['Devolución']:[])].map(x=>'<option>'+x+'</option>').join('')+'</select><div class="entry-photo-grid"><button class="entry-photo-card entry-photo-new" data-shot-camera>'+photoIcon+'Tomar foto</button><label class="entry-photo-card entry-photo-new photo-file">'+galleryIcon+'Archivo<input type="file" accept="image/*" data-shot-file></label></div></section>';
}
async function addShot(load){
  const owner=draft,key=current()[cursor].key,kind=app.querySelector('#shot-kind').value;
  capture(current()[cursor]);
  try{
    const file=await load();
    if(!file)return;
    const photo=await Photos.preparePhoto(file,kind);
    if(view!=='wizard'||owner!==draft||key!==current()[cursor].key)return;
    const collection=owner.data.operacion==='salida'?'fotos_salida':'fotos_vehiculo';
    (owner.data[collection] ||= []).push(photo);
    recordChange(collection,photo.id,null);render(false);
  }catch(e){if(owner===draft){error=e.message;render(false);}}
}
function tagPage(coto='Todos'){
  const loans=db.tags.filter(t=>t.status!=='Devuelto').map(t=>({t,entry:db.entries.find(x=>x.id===t.entryId)})).filter(({entry})=>entry && (coto==='Todos'||entry.data.destinos.some(x=>x.coto===coto && entry.allowed.includes(x.id))));
  return '<section class="panel"><div class="actions">'+button('Inicio','home')+'<h2>Tarjetones</h2></div><div class="record-filters">'+['Todos',...M.cotOS].map(x=>'<button class="btn" data-tags="'+x+'" aria-pressed="'+(x===coto)+'">'+x+'</button>').join('')+'</div>'+
    (loans.map(({t,entry})=>{
      const d=entry.data,who=holderName(d);
      return '<article class="card"><strong>'+esc(t.number+' · '+who+' · '+t.status)+'</strong><p>'+esc(d.destinos.filter(x=>entry.allowed.includes(x.id)).map(M.destLabel).join(', '))+'</p><div class="actions">'+(entry.inside.length||entry.vehicleInside?'<button class="btn" data-exit="'+esc(entry.id)+'">Registrar salida</button>':'')+'<button class="btn primary" data-return="'+esc(t.id)+'">Recuperar tarjetón</button></div></article>';
    }).join('')||'<p>Sin préstamos pendientes</p>')+'</section>';
}
function releaseTag(t){
  const dialog=document.createElement('dialog');
  dialog.innerHTML='<h2>Devolver '+esc(t.number)+'</h2><p>¿Recibiste el tarjetón y entregaste la identificación?</p><label class="btn photo-file">Foto opcional<input type="file" accept="image/*"></label><div class="actions"><button class="btn">Cancelar</button><button class="btn primary">Confirmar devolución</button></div><p role="alert"></p>';
  app.append(dialog);dialog.showModal();
  dialog.onclose=()=>dialog.remove();
  const [cancel,ok]=dialog.querySelectorAll('button');
  cancel.onclick=()=>dialog.close();
  ok.onclick=async()=>{
    ok.disabled=true;
    try{
      const file=dialog.querySelector('input').files[0];
      const photo=file && await Photos.preparePhoto(file,'Devolución');
      if(photo)await Photos.savePhoto({fotos_salida:[photo]});
      if(!dialog.open || t.status==='Devuelto')return;
      t.status='Devuelto';t.updated=M.now();
      db.events.push({id:M.uid(),action:'recuperar_tag',entryId:t.entryId,tag:t.number,time:t.updated,vigilante:guardName(),foto:photo});
      persist();publishPresence(db.entries.find(x=>x.id===t.entryId));dialog.close();render();
    }catch(e){ok.disabled=false;dialog.querySelector('[role=alert]').textContent=e.message;}
  };
}
function guardName(){
  const google=JSON.parse(sessionStorage.getItem('neibora-caseta-google')||'null');
  if(google?.username && google.token)return google.username;
  const session=globalThis.xover?.session;
  if(session?.user_login && session.id_token)return session.user_login;
  const hosts=['server.neibora.com'];
  if(location.hostname==='neibora.panax.io')hosts.push(location.host);
  for(const host of hosts){
    const login=JSON.parse(sessionStorage.getItem(host+':user_login')||'null');
    if(login && login!=='guest' && sessionStorage.getItem(host+':authorization'))return login;
  }
  return 'Vigilante Demo';
}
function guardControl(d){
  return '<label class="check"><input type="checkbox" data-guard '+(d.vigilante===guardName()?'checked':'')+'> Vigilante · '+esc(guardName())+'</label>';
}
function canRegister(d){
  return d.vigilante===guardName() && !pendingRemoval(d) && !d.solicitudes_whatsapp?.some(r=>r.cancelError||r.cancelling) && !d.grupo_edicion && !E.validate(flow,d,db,'entrada',catalog).length &&
    (d.asunto!=='Movimiento de muebles'||hasMovingPhoto(d));
}
function fullReview(){
  const d=draft.data,list=current(),dialog=stepsDialog(list,draft,cursor,catalog);
  dialog.classList.add('full-review');
  dialog.querySelector('h2').textContent='Resumen';
  const footer=dialog.querySelector('footer');
  footer.innerHTML=d.operacion==='entrada'?guardControl(d)+'<div data-submit-slot></div>':button('Cerrar','review-close');
  if(d.operacion==='entrada'){
    const rows=dialog.querySelector('.answer-rows');
    if(Photos.photoOf(d))rows.insertAdjacentHTML('afterbegin',entryPhotoImage(Photos.photoOf(d)));
    rows.insertAdjacentHTML('afterbegin','<div data-current-homes aria-live="polite">'+homeRows(d)+'</div>');
    rows.insertAdjacentHTML('beforeend','<button class="answer-row" data-answer-key="summary-final">Autorizaciones y cierre →</button>');
    const update=()=>footer.querySelector('[data-submit-slot]').innerHTML=canRegister(d)?button('Registrar entrada','commit:entrada',true):'';

    dialog.refreshSubmit=update;update();
  }
  app.append(dialog);Photos.showPhotos(dialog);dialog.showModal();
  dialog.onclose=()=>{dialog.remove();render(false);};
}
function homeRows(d){
  return (d.destinos||[]).map(dest=>{
    const r=d.solicitudes_whatsapp?.findLast(x=>x.destinationId===dest.id && !obsolete(x));
    const grant=d.autorizaciones?.find(a=>a.solicitud_id && a.solicitud_id===r?.id);
    const approved=M.allowedDestinations(d).includes(dest);
    const denied=grant?.resultado==='No autorizado';
    const sent=r?.delivery?.includes('Enviado')||r?.delivery?.includes('Entrega confirmada');
    const status=decisionLabel(grant)||(approved?'Autorizado':deliveryLabel(r));
    const call=M.phoneOnly(d,dest)&&!approved&&!denied;
    const icon=approved||grant?.resultado==='Autorizado'?'M4 12l5 5L20 6':denied?'M6 6l12 12M18 6L6 18':sent?'M2 4h20v16H2z M2 4l10 9L22 4':'M12 6a6 6 0 1 0 .01 0M12 9v4l3 1';
    return '<div class="home-line"><span>'+esc(M.destLabel(dest))+(r?.expired && r.simulation===false&&!grant?expiredButton(r):' <b class="'+(denied?'danger':'')+'"><svg width="16" height="16" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none"><path d="'+icon+'"/></svg> '+esc(status)+'</b>')+(call?'<small> · Falta confirmar por teléfono</small>':'')+' '+esc([grant?.autoriza_nombre,grant?.autoriza_telefono].filter(Boolean).join(' · '))+'</span>'+
      (dest.tipo_destino==='Domicilio'?dialLinks(dest,true):'')+'<button type="button" class="btn danger" aria-label="Quitar '+esc(M.destLabel(dest))+'" data-drop-home="'+esc(dest.id)+'">×</button></div>';
  }).join('');
}
function dialLinks(dest,mini=false){
  const cfg=[...flow.querySelectorAll('GrupoWhatsApp')].find(n=>n.getAttribute('coto')===dest.coto);
  const phone=cfg?.getAttribute('telefono');
  if(!/^\+52\d{10}$/.test(phone))return mini?'':'<p>Sin teléfono configurado</p>';
  const pref=localStorage.getItem('caseta-dial')||cfg.getAttribute('preferido')||'tel';
  return '<div class="dials">'+['tel','wa'].map(k=>'<a class="btn '+(k===pref?'primary preferred ':'')+(!mini && k==='tel'?'call-home':'')+'" data-dial="'+k+'" href="'+(k==='tel'?'tel:'+phone:'https://wa.me/'+phone.slice(1))+'" '+(k==='wa'?'target="_blank" rel="noopener noreferrer"':'')+' aria-label="'+(k==='tel'?'Llamar tradicional':'Abrir WhatsApp para llamar')+' · '+esc(M.destLabel(dest))+'">'+(mini?'':'Llamar ')+(k==='tel'?'Tel':'WA')+'</a>').join('')+'</div>';
}

function displaySync(){
  app.querySelector('[data-sync-status]')?.remove();
  if(!feed)return;
  const conflict=syncState.conflicts?.[0];
  const retry=withdrawals.pending().some(job=>job.attempts);
  const text=conflict?'Este caso cambió en otro equipo':retry?'Retiro pendiente':syncNote ||
    (syncState.pending && (!syncState.available || syncState.failed)?'Guardado local · sincronización pendiente':'');
  if(!text)return;
  const host=app.querySelector('.wizard-dock')||app;
  const action=view==='wizard' && draft?.remoteUpdate?'<button class="btn" data-view-update>Actualizar</button>':conflict?'<button type="button" class="btn" data-sync-resolve="'+esc(conflict)+'">Revisar versión</button>':
    retry?'<button class="btn" data-sync-retry>Reintentar</button>':'';
  host.insertAdjacentHTML('afterbegin','<div role="status" class="send-warning" data-sync-status>'+esc(text)+action+'</div>');
}
function redrawQueue(){
  const grid=app.querySelector('.queue-grid');
  if(grid)grid.outerHTML=queueGrid();
  if(view==='list')refreshListRecords();
}
function startSync(){
  const account=guardName();
  if(account==='Vigilante Demo'||account==='guest')return;
  presence(W.casetaApi);
  const options={api:W.casetaApi,account,storage:localStorage};
  withdrawals=withdrawalQueue({...options,onChange:withdrawalResult});
  feed=synchronize({...options,onCase:receiveCase,onRequest:receiveDecision,
    onStatus:state=>{syncState=state;displaySync();},
    onScopeChange(){
      db.drafts=db.drafts.filter(row=>!row.remoteCase);delete db.remotePresence;
      if(draft?.data.remoteCase && view==='wizard'){view='home';forgetCapture();render();}
      persist();redrawQueue();
    }});
  window.addEventListener('online',()=>{void withdrawals.flush(true);void feed.pull();});
  window.addEventListener('focus',()=>void feed.pull());
  window.addEventListener('pagehide',event=>{if(!event.persisted)feed.stop();});
  return ()=>{void feed.pull();void withdrawals.flush();};
}
function pickFields(source,keys){
  return Object.fromEntries(keys.split(' ').filter(k=>['string','boolean','number'].includes(typeof source?.[k])).map(k=>[k,source[k]]));
}
function sharedForm(d,homes){
  // Whitelist business fields. Never copy credentials, photo references, documents or grants.
  const form=pickFields(d,'tipo_persona detalle_tipo asunto detalle_asunto movimiento_muebles movimiento_vehiculo trabajo_servicio medio_ingreso placas tiene_placas descripcion_vehiculo entrega_tag numero_tag responsable_tag conductor motivo_sin_tag');
  if(Vehicle.isMotorized(form.medio_ingreso)){
    const color=d.color_vehiculo??d.ficha_vehiculo?.color,marks=d.senas_vehiculo??d.ficha_vehiculo?.fascia;
    if(typeof color==='string')form.color_vehiculo=color.slice(0,60);
    if(typeof marks==='string')form.senas_vehiculo=marks.slice(0,180);
  }
  for(const field of ['equipoOrigen','equipoActual']){
    const value=d[field];
    if(validId(value?.id)&&typeof value.nombre==='string')form[field]={id:value.id,nombre:value.nombre.slice(0,48)};
  }
  if(d.identificacion_tag?.responsable && d.identificacion_tag.responsable===d.responsable_tag)
    form.identificacion_tag=pickFields(d.identificacion_tag,'responsable name tipo');
  form.personas=(d.personas||[]).slice(0,30).map(p=>pickFields(p,'id nombre empresa identificacion'));
  form.destinos=homes.map(home=>pickFields(home,'id coto calle tipo_destino domicilio detalle_destino bloqueado'));
  if(Array.isArray(d.integrantes))form.integrantes=d.integrantes.slice(0,198).filter(r=>validId(r?.id)&&M.groupCategories.includes(r.tipo)).map(r=>pickFields(r,'id tipo nombre identificacion'));
  if(d.grupo)form.grupo=pickFields(d.grupo,'adultos ninos mascotas');
  return form;
}
function publishCase(d,state,entry){
  if(!feed || incoming || (draft?.data===d && draft.remoteUpdate) || d.operacion!=='entrada'||d.ensayo_local || !validId(d.caso_id) || pendingRemoval(d))return;
  const accepted=(d.solicitudes_whatsapp||[]).filter(r=>!obsolete(r)&&r.apiAccepted&&r.simulation===false&&validId(r.serverId));
  const byCoto=d.syncCases||={};
  for(const r of accepted){
    const coto=r.payload?.cotoId;
    if(!['cantabria','asturias','galicia','andalucia'].includes(coto))continue;
    byCoto[coto]||={id:M.uid(),version:0};
  }
  for(const [cotoId,meta] of Object.entries(byCoto)){
    const requests=accepted.filter(r=>(!entry || entry.allowed.includes(r.destinationId)) && r.payload?.cotoId===cotoId && d.destinos?.some(x=>x.id===r.destinationId));
    // A replacement request may still be awaiting acceptance while the guard edits the form.
    if(state==='draft' && !requests.length && d.destinos?.some(x=>searchable(x.coto)===cotoId))continue;
    const closed=state==='closed'||!requests.length;
    const data={visitId:d.caso_id,destinations:closed?[]:requests.map(r=>({requestId:r.serverId,revision:r.serverRevision,domicile:r.payload.domicile}))};
    if(!closed){
      if(!d.equipoOrigen && !d.remoteCase && !meta.version && !meta.signature)d.equipoOrigen=device();
      data.form=sharedForm(d,requests.map(r=>d.destinos.find(x=>x.id===r.destinationId)));
      // Merely opening an imported record must not claim its origin or rewrite it.
      const previous=meta.signature && JSON.parse(meta.signature);
      if(previous?.state===state && !entry && JSON.stringify(previous.data)===JSON.stringify(data))continue;
      d.equipoActual=device();
      data.form=sharedForm(d,requests.map(r=>d.destinos.find(x=>x.id===r.destinationId)));
      if(entry){
        data.entry=pickFields(entry,'id status created updated vehicleInside');
        data.entry.tag=db.tags.find(t=>t.entryId===entry.id)?.status||'';
        data.entry.peopleInside=entry.inside.length;
      }
    }
    const payload={cotoId,state:closed?'closed':state,data};
    const signature=JSON.stringify(payload);
    if(meta.signature===signature)continue;
    feed.save(meta.id,payload,meta.version);
    meta.signature=signature;
  }
}
function publishPresence(entry){
  if(entry)publishCase(entry.data,M.stillInside(entry)?'active':'closed',entry);
}
function updateRemoteUI(owner){
  if(view==='wizard' && draft===owner){
    incoming=true;
    try{showReply(owner);}finally{incoming=false;}
  }
  persist();redrawQueue();
}
function matchingOwners(){
  return [...db.drafts,...(view==='wizard'?[draft]:[])];
}
async function receiveDecision(id,change){
  await withdrawals.verify(id);
  const owners=matchingOwners().filter(o=>o.data.solicitudes_whatsapp?.some(r=>r.serverId===id&&!obsolete(r)));
  if(!owners.length)return;
  let row;
  if(!change.removed){
    const response=await readRequest(id);
    row=response.request;
  }
  for(const owner of owners){
    const d=owner.data;
    const r=d.solicitudes_whatsapp?.find(x=>x.serverId===id&&!obsolete(x));
    if(!r || (change.visitId && change.visitId.toLowerCase()!==d.caso_id))continue;
    if(change.removed || row.removed===true){
      // A later revision may already exist when an offline client replays an old removal.
      if(change.revision && Number(change.revision)!==r.serverRevision)continue;
      if(change.removed && !change.revision){
        try{
          const current=(await readRequest(id)).request;
          if(!current.removed && (current.decision!=='cancelled'||current.decision_source==='whatsapp') && current.revision>=r.serverRevision)continue;
        }catch(e){if(e.status!==404)throw e;}
      }
      forgetDestination(d,r.destinationId);
      if(!d.destinos.length && db.drafts.includes(owner))db.drafts=db.drafts.filter(x=>x!==owner);
    }else{
      if(Number(row.revision)!==r.serverRevision)continue;
      r.decisionEpoch=(r.decisionEpoch||0)+1;
      applyReply(owner,r,row);
    }
    updateRemoteUI(owner);
  }
}
async function receiveCase(row,force=false){
  const id=row.visitId.toLowerCase(),visit=row.data.visitId.toLowerCase();
  const coto=M.cotOS.find(x=>searchable(x)===row.cotoId);
  if(!coto || !['draft','active','closed'].includes(row.state))return;
  const currentOwner=view==='wizard' && draft.data.caso_id===visit?draft:null;
  const stored=db.drafts.find(x=>x.data.caso_id===visit && (!x.remoteCase||x.user===guardName()) && x.data.syncCases?.[row.cotoId]?.id===id);
  const owner=currentOwner || stored;
  const meta=owner?.data.syncCases?.[row.cotoId];
  if(meta && meta.id!==id)return;
  if(meta && !force && meta.version>=row.version)return;
  if(meta && !force && meta.signature===JSON.stringify({cotoId:row.cotoId,state:row.state,data:row.data})){
    meta.version=row.version;return;
  }
  if(row.state==='closed' || !row.data.destinations?.length){
    if(owner && meta){
      for(const home of [...owner.data.destinos||[]])if(home.coto===coto)forgetDestination(owner.data,home.id);
      delete owner.data.syncCases[row.cotoId];
      if(!owner.data.destinos?.length && stored)db.drafts=db.drafts.filter(x=>x!==stored);
      updateRemoteUI(owner);
    }
    if(db.remotePresence?.[id]){delete db.remotePresence[id];persist();redrawQueue();}
    return;
  }
  if(withdrawals.pending().some(j=>j.visit===visit))return;
  const source=row.data.form;
  if(!Array.isArray(source?.destinos)||!Array.isArray(source.personas)||!source.personas.length||source.destinos.length!==row.data.destinations.length)return;
  if(source.destinos.some(x=>x.coto!==coto||!validId(x.id)) || row.data.destinations.some(x=>!validId(x.requestId)||!Number.isSafeInteger(x.revision)))return;
  const form=sharedForm(source,source.destinos);
  if(row.state==='active'){
    // This projection is informational. It cannot grant entry, release a tag or initiate an exit.
    if(!db.entries.some(e=>e.data.caso_id===visit)){
      db.remotePresence||={};
      db.remotePresence[id]={account:guardName(),coto,name:form.personas[0].nombre,plate:form.placas,homes:form.destinos.map(M.destLabel).join(', '),status:row.data.entry?.status||'Entrada registrada'};
    }
    if(stored)db.drafts=db.drafts.filter(x=>x!==stored);
    if(currentOwner){forgetCapture();view='list';filter='Todos';render(false);}
    persist();redrawQueue();return;
  }
  if(db.entries.some(e=>e.data.caso_id===visit))return;
  const data={...form,operacion:'entrada',caso_id:visit,destinos_confirmados:true,autorizaciones:[],remoteCase:id};
  data.captura_inicial={...captureDefaults(data),revisado:false};
  // Rebuild local correlation only. Imported cases can never enqueue messages from a feed.
  W.prepareRequests(data,visit,{policy:W.policyFromFlow(flow)});
  if(data.solicitudes_whatsapp.length!==form.destinos.length)return;
  for(const [i,r] of data.solicitudes_whatsapp.entries()){
    const ref=row.data.destinations[i],body=W.requestBody(data,r);
    if(body.domicile!==ref.domicile||body.cotoId!==row.cotoId)return;
    const serverId=ref.requestId.toLowerCase();
    Object.assign(r,{id:serverId,requestId:serverId,serverId,serverRevision:ref.revision,apiAccepted:true,submitted:true,
      status:'Esperando respuesta',payload:{...body,requestId:serverId,revision:ref.revision}});
    const response=await W.casetaApi('v2/requests/'+serverId);
    const req=response.request;
    if(req.removed || (req.decision==='cancelled' && req.decision_source!=='whatsapp')||Number(req.revision)!==ref.revision)return;
    applyReply({data},r,req);
  }
  const signature=JSON.stringify({cotoId:row.cotoId,state:row.state,data:row.data});
  data.syncCases={[row.cotoId]:{id,version:row.version,signature}};
  if(currentOwner && !force){
    if(!meta)return;
    const d=currentOwner.data;
    for(const home of [...d.destinos])if(home.coto===coto&&!form.destinos.some(x=>x.id===home.id))forgetDestination(d,home.id);
    if(meta.signature!==signature && row.version>meta.version && !pendingRemoval(d)){
      currentOwner.remoteUpdate=row;
      syncNote='Registro actualizado en otra caseta';
    }
    meta.version=row.version;
    updateRemoteUI(currentOwner);return;
  }
  if(owner && Object.keys(owner.data.syncCases||{}).length>1){
    const d=owner.data;
    for(const home of [...d.destinos])if(home.coto===coto)forgetDestination(d,home.id);
    d.destinos.push(...data.destinos);
    d.solicitudes_whatsapp.push(...data.solicitudes_whatsapp);
    d.autorizaciones.push(...data.autorizaciones);
    d.syncCases[row.cotoId]=data.syncCases[row.cotoId];
  }else if(owner)owner.data=data;
  else db.drafts.push({id,remoteCase:true,user:guardName(),data,status:'En pausa',stepKey:'captura_inicial',created:row.updatedAt,changes:[]});
  if(currentOwner){incoming=true;try{cursor=0;destinationMenu=null;render(false);}finally{incoming=false;}}
  persist();redrawQueue();
}

function updateGroup(){
  const d=draft.data;
  const step=current().find(s=>s.key==='grupo');
  delete d.grupo_edicion;
  answer(step,counts(members(d)));
  cursor=current().findIndex(s=>s.key==='grupo');
  render(false);
}
function addMember(tipo){
  const rows=members(draft.data),group=counts(rows);
  if(!M.groupCategories.includes(tipo))return;
  if((tipo==='mascotas'?group.mascotas:M.peopleInGroup(group))>=M.groupMax){
    error='Se alcanzó el límite del grupo.';render(false);return;
  }
  const row={id:M.uid(),tipo};
  rows.push(row);updateGroup();
  return row;
}
function editMember(row,name){
  const d=draft.data;
  const person=d.personas.find(p=>p.id===row.id);
  if(person===d.personas[0]){
    answer(current().find(s=>s.key==='nombre_aviso'),name);
  }else{
    const target=person||row;
    if(target.nombre!==name){
      recordChange('integrantes.'+row.id+'.nombre',name,target.nombre);
      target.nombre=name;
      delete target.identificacion_verificada;
    }
  }
}
app.addEventListener('keydown',event=>{
  if(event.target.matches('[data-member-name]') && event.key==='Enter'){event.preventDefault();event.target.blur();}
});
app.addEventListener('focusout',event=>{
  const input=event.target;
  if(!input.matches('[data-member-name]')||view!=='wizard')return;
  const row=draft.data.integrantes?.find(r=>r.id===input.dataset.memberName);
  if(!row)return;
  const name=input.textContent.trim().replace(/\s+/g,' ').slice(0,120);
  input.textContent=name;
  editMember(row,name);
  rememberCase();
});
async function readMemberPhoto(id,file){
  const owner=draft,d=owner.data;
  const row=id==='new'?addMember('adultos'):members(d).find(r=>r.id===id);
  if(!row)return;
  const target=d.personas.find(p=>p.id===row.id)||row;
  const before=target.nombre,priorType=target.identificacion;
  readingMembers.get(row)?.abort();
  const attempt=new AbortController();
  readingMembers.set(row,attempt);
  const valid=()=>view==='wizard'&&draft===owner&&owner.data===d&&d.integrantes?.includes(row)&&readingMembers.get(row)===attempt;
  try{
    const photo=await Photos.preparePhoto(file,'integrante');
    if(!valid())return;
    row.foto=photo;delete row.estado;
    rememberCase();
    if(current()[cursor]?.key==='grupo' && !document.activeElement?.matches('[data-member-name]'))render(false);
    if(row.tipo==='mascotas')return;
    const {readIdentity}=await import('./lectura-identificacion.js?v=caseta-turno-38');
    const result=await readIdentity(file,{signal:attempt.signal});
    if(!valid())return;
    const editing=document.activeElement?.dataset.memberName===row.id;
    if(result.name && !editing && target.nombre===before && (!before||confirm('¿Usar el nombre leído para '+before+'?')))editMember(row,result.name);
    if(result.type && !target.identificacion && target.identificacion===priorType){
      target.identificacion=result.type;
      if(target===d.personas[0] && d.captura_inicial){
        d.captura_inicial.identificacion=result.type;
        d.captura_inicial.revisado=false;
      }
    }
    if(!result.name)row.estado='Revisar nombre';
  }catch{if(valid())row.estado='Revisar foto';}
  finally{
    if(valid()){
      readingMembers.delete(row);
      rememberCase();
      if(app.querySelector('.party') && !document.activeElement?.matches('[data-member-name]')){
        cursor=current().findIndex(s=>s.key==='grupo');render(false);
      }
    }
  }
}

function holderName(d){
  if(d.identificacion_tag?.responsable===d.responsable_tag && d.identificacion_tag?.name)return d.identificacion_tag.name;
  return d.responsable_tag==='conductor'?(d.conductor||'Conductor'):d.personas?.find(p=>p.id===d.responsable_tag)?.nombre||'Acompañante';
}
function holderDefaults(d){
  const responsable=d.responsable_tag;
  if(d.identificacion_tag?.responsable===responsable)return d.identificacion_tag;
  const person=d.personas?.find(p=>p.id===responsable);
  return {responsable,name:person?.nombre||d.conductor||'',tipo:person?.identificacion==='No presenta'?'':person?.identificacion||''};
}
function holderPanel(d){
  const info=holderDefaults(d);
  const options=[...flow.querySelectorAll('Campo[name="identificacion"] > Opcion')].map(o=>o.textContent).filter(x=>x!=='No presenta');
  return '<strong>'+esc(holderName(d))+'</strong><div class="entry-photo-grid">'+
    '<label class="entry-photo-card entry-photo-new photo-file">'+photoIcon+'Tomar foto<input type="file" accept="image/*" capture="environment" data-holder-file></label>'+
    '<label class="entry-photo-card entry-photo-new photo-file">'+galleryIcon+'Archivo<input type="file" accept="image/*" data-holder-file></label></div>'+
    '<p id="holder-status" class="mini" role="status">'+esc(holderStatus(info))+'</p>'+
    '<label for="holder-name">Nombre del responsable</label><input id="holder-name" maxlength="120" value="'+esc(info.name)+'">'+
    '<label for="holder-type">Identificación</label><select id="holder-type"><option value="">Selecciona el tipo</option>'+
    options.map(t=>'<option '+(info.tipo===t?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select>';
}
function holderStatus(info){
  if(holderReads.has(info))return 'Leyendo identificación… Puedes continuar.';
  return info.foto?info.name&&info.tipo?'✓ Foto recibida':'Foto recibida · Revisa los datos':'';
}
function saveHolder(){
  const d=draft.data,info=holderDefaults(d);
  info.name=app.querySelector('#holder-name').value.trim();
  info.tipo=app.querySelector('#holder-type').value;
  d.identificacion_tag=info;
  if(info.responsable==='conductor')d.conductor=info.name;
  const badge=app.querySelector('[data-answer-state]');
  if(badge)badge.textContent=info.foto||info.name&&info.tipo?'✓ Contestada':'Pendiente';
  rememberCase();
  return info;
}
async function readHolder(file){
  const owner=draft,d=owner.data,info=saveHolder();
  holderReads.get(info)?.abort();
  const attempt=new AbortController();
  holderReads.set(info,attempt);
  info.foto=true;
  const automatic=holderAuto.get(info)||{};
  for(const [key,id] of [['name','holder-name'],['tipo','holder-type']]){
    if(info[key] && info[key]===automatic[key]){
      info[key]='';
      app.querySelector('#'+id).value='';
    }
  }
  holderAuto.set(info,{});
  const before={name:info.name,tipo:info.tipo};
  const valid=()=>view==='wizard' && draft===owner && draft.data===d && d.entrega_tag==='Sí' &&
    d.responsable_tag===info.responsable && d.identificacion_tag===info && holderReads.get(info)===attempt;
  app.querySelector('#holder-status').innerHTML='<span class="photo-spinner" aria-hidden="true"></span> '+esc(holderStatus(info));
  saveHolder();
  try{
    const {readIdentity}=await import('./lectura-identificacion.js?v=caseta-turno-38');
    const result=await readIdentity(file,{signal:attempt.signal});
    if(!valid())return;
    for(const [key,id,value] of [['name','holder-name',result.name],['tipo','holder-type',result.type]]){
      const input=app.querySelector('#'+id);
      if(!value||before[key]||info[key]||input?.value)continue;
      info[key]=value;holderAuto.get(info)[key]=value;
      if(input)input.value=value;
    }
    if(info.responsable==='conductor')d.conductor=info.name;
  }catch{/* The guard can still enter the fields manually. */}
  finally{
    if(valid()){
      holderReads.delete(info);
      const status=app.querySelector('#holder-status');
      if(status)status.textContent=holderStatus(info);
      rememberCase();
    }
  }
}
function expiredButton(r,source=''){
  return '<button type="button" class="btn expired-request" aria-haspopup="dialog" data-expired="'+esc(r.id)+'" data-source="'+esc(source)+'">Solicitud vencida</button>';
}
function showExpiry(owner,r,source){
  const d=owner.data,home=d.destinos?.find(x=>x.id===r.destinationId);
  if(!home||!r.expired||obsolete(r)||r.simulation!==false)return;
  const request={request_id:r.serverId,sent_at:r.sentAt,expires_at:r.expiresAt};
  const options={home:M.destLabel(home),request};
  if(source){
    options.continueVisit=()=>{
      dialog.close();
      app.querySelector('[data-resume="'+CSS.escape(source)+'"]')?.click();
      if(view==='wizard')openExpiredById(r.serverId);
    };
  }else{
    options.calls=dialLinks(home);
    options.check=()=>refreshExpired(owner,r,false);
    options.retry=()=>refreshExpired(owner,r,true);
  }
  const dialog=expiryDialog(options);
}
function openExpiredById(id){
  const request=draft.data.solicitudes_whatsapp?.find(x=>x.serverId===id&&!obsolete(x));
  if(request?.expired)showExpiry(draft,request);
}
async function refreshExpired(owner,r,renew){
  const key='request:'+r.serverId,d=owner.data;
  const valid=()=>activeRequest(owner,r)&&!owner.remoteUpdate&&!pendingRemoval(d)&&
    !syncState.conflicts?.includes(d.syncCases?.[r.payload?.cotoId]?.id);
  if(!valid()||activeTransfers.has(key)||activeTransfers.has('phone:'+r.id))throw Error('Espera a que termine la sincronización y vuelve a consultar.');
  if(!r.expired)return {done:true,message:deliveryLabel(r)};
  activeTransfers.add(key);
  try{
    const revision=r.serverRevision;
    const {request:row}=await readRequest(r.serverId);
    const matches=x=>x && x.request_id?.toLowerCase()===r.serverId && x.visit_id?.toLowerCase()===d.caso_id &&
      x.coto_id===r.payload.cotoId && x.domicile===r.payload.domicile && !x.removed && !x.entry_id;
    if(!valid()||!matches(row)||!r.expired||r.serverRevision!==revision)throw Error('La solicitud cambió. Revisa el registro actualizado.');
    if(row.revision===revision){
      reconcileReply(owner,r,{request:row});
      if(row.decision!=='expired'||!renew){
        showReply(owner);
        const grant=d.autorizaciones?.find(a=>a.solicitud_id===r.id);
        return {done:!r.expired,message:r.expired?'Sigue vencida. No se envió otro mensaje.':decisionLabel(grant)||deliveryLabel(r)};
      }
    }else if(!renew||!r.renewal||row.revision!==revision+1){
      throw Error('Otra caseta modificó la solicitud. Actualiza el registro.');
    }
    const body=r.renewal||{...W.requestBody(d,r),requestId:r.serverId,revision:revision+1};
    if(body.visitId!==d.caso_id||body.cotoId!==row.coto_id||body.domicile!==row.domicile||body.revision!==revision+1)
      throw Error('Revisa el domicilio y la visita antes de reenviar.');
    // Persist the exact idempotent revision before sending, including on lost responses.
    r.renewal=body;rememberCase();
    const response=await W.casetaApi('requests',body);
    if(!valid()||!matches(response.request)||response.request.revision!==revision+1)
      throw Error('No se pudo comprobar la renovación. Actualiza el registro.');
    r.serverRevision=body.revision;r.payload=body;
    r.decisionEpoch=(r.decisionEpoch||0)+1;
    for(const k of ['renewal','expired','expiresAt','sentAt','phoneFollowUp','phoneOperation','unconfirmedPhone','apiError','phoneName','phoneNumber'])delete r[k];
    r.status='Esperando respuesta';
    delete d.alcance_limitado;
    activeCallId=null;
    reconcileReply(owner,r,response);
    recordChange('whatsapp.renovacion',body.revision,revision);
    showReply(owner);
    return {done:true,message:'Solicitud renovada · '+deliveryLabel(r)};
  }catch(e){
    if(e.status===409)throw Error('La solicitud cambió en otra caseta. Actualiza el registro.');
    throw e;
  }finally{activeTransfers.delete(key);}
}