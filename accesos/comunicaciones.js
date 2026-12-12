import {clone,uid,now,cotOS,houses,destLabel,destinationKey,destinationState,allowedDestinations,furnitureValid,groupLabel,sameOrExtendedName} from './model.js';
import {canShareFront,isMotorized} from './vehiculo.js';
const groupAudience='grupo_notificaciones_coto';
// Older demo records saved a sender alongside the decision. Keep the original
// request, outcome, timestamps and group reference when opening those records.
export function removeLegacyGroupIdentities(db) {
 let changed=false;
 const records=[...db.drafts,...db.entries,...db.events,...Object.values(db.commits)];
 for(const record of records){
  const groupRequests=new Map((record.data?.solicitudes_whatsapp||[]).filter(r=>r.audience===groupAudience).map(r=>[r.id,r]));
  for(const request of groupRequests.values()){
   if('expectedActorRef' in request){delete request.expectedActorRef;changed=true;}
  }
  for(const [index,grant] of (record.data?.autorizaciones||[]).entries()){
   const request=groupRequests.get(grant.solicitud_id);
   if(grant.canal!=='WhatsApp' || !(request || grant.sourceGroupRef || grant.respaldo==='Respuesta del grupo'))continue;
   if(request && !grant.sourceGroupRef && grant.resultado!=='No contesta'){grant.sourceGroupRef=request.recipientRef;changed=true;}
   if(grant.respaldo!=='Respuesta del grupo'){grant.respaldo='Respuesta del grupo';changed=true;}
   if(grant.simulation===false)continue;
   if('autoriza_nombre' in grant || 'actorRef' in grant){delete grant.autoriza_nombre;delete grant.actorRef;changed=true;}
   const summary=record.authorizations?.[index];
   if(summary?.person){delete summary.person;summary.sourceGroupRef=grant.sourceGroupRef;changed=true;}
  }
 }
 return changed;
}
export const POLICY={version:'demo-1',solicitudEntrada:groupAudience,anuncioEntrada:groupAudience,visita:'completo_operativo',repartidor:'parcial',identificacionImagen:'no_publicar'};
function groupRoute(coto,policy,purpose) {
 if(!cotOS.includes(coto))throw Error('Elige un coto válido para su grupo de Notificaciones.');
 const key=coto.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const configured=policy.grupos?.[coto]?.[purpose];
 return {audience:groupAudience,recipientRef:configured?.ref||'grupo-demo-notificaciones-'+key,recipientLabel:configured?.label||'Notificaciones de '+coto,coto};
}
export function policyFromFlow(flow){
 const config=flow.querySelector('Comunicaciones');
 if(!config)return POLICY;
 const mode=config.getAttribute('modo');
 if(!['real','simulado'].includes(mode))throw Error('Modo de WhatsApp desconocido.');
 const solicitudEntrada=config.getAttribute('solicitud_entrada')||POLICY.solicitudEntrada;
 const anuncioEntrada=config.getAttribute('anuncio_entrada')||POLICY.anuncioEntrada;
 if(![groupAudience,'contacto_destino'].includes(solicitudEntrada) || anuncioEntrada!==groupAudience)throw Error('Ruta de entrada no admitida.');
 const grupos={},owners=new Map();
 for(const node of config.querySelectorAll('GrupoWhatsApp')){
  const coto=node.getAttribute('coto');
  if(!cotOS.includes(coto) || grupos[coto])throw Error('Coto de WhatsApp desconocido o repetido.');
  grupos[coto]={};
  for(const purpose of ['solicitud','anuncio']){
   const ref=node.getAttribute(purpose+'_ref'),label=node.getAttribute(purpose+'_etiqueta');
   if(!ref || !label)throw Error('Configura el grupo de '+purpose+' de '+coto+'.');
   if(owners.has(ref) && owners.get(ref)!==coto)throw Error('El mismo grupo no puede recibir mensajes de dos cotos.');
   owners.set(ref,coto);
   grupos[coto][purpose]={ref,label};
  }
 }
 const perfiles={};
 for(const node of config.querySelectorAll('Perfil')){
  const profile=node.getAttribute('datos');
  if(!['completo_operativo','parcial'].includes(profile))throw Error('Perfil de publicación no admitido.');
  perfiles[node.getAttribute('tipo_persona')]=profile;
 }
 return {...POLICY,mode,perfiles,solicitudEntrada,anuncioEntrada,grupos};
}
const delivery=d=>d.tipo_persona==='Repartidor / paquetería';
export function briefName(name=''){const parts=name.trim().split(/\s+/);return [parts[0],...parts.slice(1).map(s=>s[0]+'.')].join(' ');}
export function briefPlate(plate=''){return plate?plate.slice(0,2)+'•••'+plate.slice(-2):'';}
// Local demo directory. Neither the QR payload nor a guard supplies a phone number.
const passDirectory = new Map([
 ['EM01/CT-001/Cantabria/Cantabria-Santander-12', {ref:'contacto-demo-ct-01', etiqueta:'Domicilio demo · Santander 12'}],
 ['EM01/CT-002/Cantabria/Cantabria-18', {ref:'contacto-demo-ct-02', etiqueta:'Domicilio demo · Cantabria 18'}],
 ['EM02/AS-001/Asturias/Asturias-Oviedo-24', {ref:'contacto-demo-as-01', etiqueta:'Domicilio demo · Oviedo 24'}],
 ['EM02/AS-002/Asturias/Asturias-Avilés-36', {ref:'contacto-demo-as-02', etiqueta:'Domicilio demo · Avilés 36'}],
 ['EM03/GA-001/Galicia/Galicia-18', {ref:'contacto-demo-ga-01', etiqueta:'Domicilio demo · Oviedo 18'}],
 ['EM03/GA-002/Galicia/Galicia-Avilés-12', {ref:'contacto-demo-ga-02', etiqueta:'Domicilio demo · Avilés 12'}],
 ['EM04/AN-001/Andalucía/Andalucía-Malaga-36', {ref:'contacto-demo-an-01', etiqueta:'Domicilio demo · Malaga 36'}],
 ['EM04/AN-002/Andalucía/Andalucía-Córdoba-24', {ref:'contacto-demo-an-02', etiqueta:'Domicilio demo · Córdoba 24'}]
]);
export function demoPassContact(issuerId, reference, destination) {
 if (destination.tipo_destino !== 'Domicilio') return null;
 const key = [issuerId, reference, destination.coto, destination.domicilio].join('/');
 const contact = passDirectory.get(key);
 return contact ? {...contact} : null;
}
function passRecipient(d, dest) {
 const pass = d.pase_qr;
 if (!pass?.emisor_id || pass.destino_id !== dest.id || pass.destino_clave !== destinationKey(dest)) return null;
 const contact = demoPassContact(pass.emisor_id, pass.referencia, dest);
 if (!contact) throw Error('Verifica el domicilio vinculado al pase antes de solicitar autorización.');
 return {qrPass:{issuerId:pass.emisor_id,reference:pass.referencia}, contactRef:contact.ref, contactLabel:contact.etiqueta};
}
function requestedGroup(d) {
 const group=d.grupo;
 if (!groupLabel(group) || (group.adultos===1 && group.ninos===0 && group.mascotas===0)) return;
 return group;
}
export function requestFingerprint(d,dest){
 const group=requestedGroup(d);
 return JSON.stringify({personas:(d.personas||[]).map(p=>p.nombre||'Por identificar'),medio:d.medio_ingreso,placas:d.placas,tipo:d.tipo_persona,asunto:d.asunto,detalle:d.detalle_asunto,muebles:d.movimiento_muebles,vehiculo:d.movimiento_vehiculo,servicio:d.trabajo_servicio,destino:destLabel(dest),empresa:d.personas?.[0]?.empresa||undefined,grupo:group && [group.adultos,group.ninos,group.mascotas]});
}
const quotedInstruction='Reacciona con 👍 para autorizar o responde AUTORIZAR o DENEGAR citando este mensaje.';
const legacyInstruction='Responde Autorizar o Denegar para este destino y este movimiento.';
const messageLifetimeMs=30*60*1000;
const briefRequest='domicilio_v1';
const homeEntry=(d,dest)=>d.operacion==='entrada' && dest.tipo_destino==='Domicilio';
function completeHome(dest) {
 return !!dest.id && !!houses[dest.coto]?.some(h=>h.value===dest.domicilio && (!dest.calle || h.calle===dest.calle));
}
function visitPurpose(d) {
 if(!d.asunto?.trim())return '';
 if(d.asunto==='Otro')return (d.detalle_asunto || '').trim();
 const subtypes={'Movimiento de muebles':'movimiento_muebles','Movimiento de vehículos':'movimiento_vehiculo','Servicios públicos / telecomunicaciones':'trabajo_servicio'};
 const field=subtypes[d.asunto];
 return field ? (d[field] ? d.asunto+' · '+d[field] : '') : d.asunto;
}
export function requestMessage(d,dest,mode='texto_citado',audience=d.operacion==='entrada'?groupAudience:'domicilio',profile,format=homeEntry(d,dest)?briefRequest:'original'){
 const group=requestedGroup(d);
 const partial=audience===groupAudience && (profile?profile==='parcial':delivery(d) || !d.tipo_persona);
 const nameOf=p=>p?.nombre?(partial?briefName(p.nombre):p.nombre):'Por identificar';
 const companions=(d.personas||[]).slice(1).map(nameOf).join(', ');
 if(format===briefRequest){
  const house=houses[dest.coto]?.find(row=>row.value===dest.domicilio);
  const address=house ? house.calle+' '+house.numero : destLabel(dest);
  const purpose=visitPurpose(d);
  return ['*Caseta · Demostración*',
   'Viene '+nameOf(d.personas?.[0])+' a su domicilio '+address+'.','Asunto: '+(purpose==='Visita personal'?'Visita':purpose),
   '¿Autoriza la entrada?',
   companions && 'Acompañantes: '+companions,group && groupLabel(group),
   mode==='botones_interactivos'?legacyInstruction:quotedInstruction].filter(Boolean).join('\n');
 }
 const names=companions || !group ? 'Acompañantes: '+(companions||'Sin acompañantes registrados') : '';
 return ['*NEIBORA · Solicitud de autorización · DEMO*','Destino: '+destLabel(dest),'Solicita acceso: '+nameOf(d.personas?.[0]),names,
  group?'Grupo que solicita acceso: '+groupLabel(group):'','Tipo: '+(d.tipo_persona||'Por clasificar'),'Asunto: '+(d.asunto||'Por especificar'),d.personas?.[0]?.empresa?'Empresa: '+d.personas[0].empresa:'',isMotorized(d.medio_ingreso) && d.placas?'Placas: '+(partial?briefPlate(d.placas):d.placas):'Medio: '+(d.medio_ingreso||'Por verificar'),mode==='botones_interactivos'?legacyInstruction:quotedInstruction,'La persona aún no tiene una entrada registrada.'].filter(Boolean).join('\n');
}
// The original fingerprint and message remain the record of what was sent.
// Filling the vehicle or visitor classification for the first time keeps the
// conversation open. A later correction to a known value is a new revision.
function matchesRequest(request,d,dest,fingerprint){
 const primary=d.personas?.[0];
 if(request.primaryPersonId && request.primaryPersonId!==primary?.id)return false;
 if(!request.fingerprint || !primary)return false;
 let original,before;
 try {
  original=JSON.parse(request.fingerprint);
  before=request.lastKnownFingerprint ? JSON.parse(request.lastKnownFingerprint) : {...original};
 } catch { return false; }
 const after=JSON.parse(fingerprint);
 if(!original?.personas?.[0] || !sameOrExtendedName(before?.personas?.[0],after.personas[0]))return false;
 after.personas[0]=before.personas[0];
 if(request.messageFormat===briefRequest) {
  if(!homeEntry(d,dest) || !completeHome(dest))return false;
  for(const key of ['medio','placas','tipo','empresa']){
   if(!before[key]){
    delete before[key];
    delete after[key];
   }
  }
 }else{
  // Validate the original message with the name that was actually sent.
  const asSent={...d,personas:[{...primary,nombre:original.personas[0]},...d.personas.slice(1)]};
  const sameMessage=['texto_citado','botones_interactivos'].some(mode=>
   request.text===requestMessage(asSent,dest,mode,request.audience,request.profile,'original'));
  if(!sameMessage)return false;
  // Older drafts recorded the company in the message before it was part of the fingerprint.
  if(!Object.hasOwn(before,'empresa'))delete after.empresa;
 }
 if(Object.keys({...before,...after}).some(key=>JSON.stringify(before[key])!==JSON.stringify(after[key])))return false;
 if(fingerprint!==request.fingerprint)request.lastKnownFingerprint=fingerprint;
 if(primary?.id)request.primaryPersonId ??= primary.id;
 return true;
}
export function syncRequests(d){
 const revisions=new Map();
 for(const request of d.solicitudes_whatsapp||[]){
  const revision=(revisions.get(request.destinationId)||0)+1;
  revisions.set(request.destinationId,revision);
  if(['Cancelada','Invalidada por cambios','Vencida'].includes(request.status))continue;
  const dest=d.destinos?.find(x=>x.id===request.destinationId);
  attachTransport(request,revision);
  const fingerprint=dest && requestFingerprint(d,dest);
  if(!dest || !matchesRequest(request,d,dest,fingerprint)){
   request.status='Invalidada por cambios';request.invalidated=now();
   d.autorizaciones=(d.autorizaciones||[]).filter(a=>a.solicitud_id!==request.id);
   delete d.alcance_limitado;
  }else if(request.simulation!==false && awaiting(request) && Date.parse(request.expiresAt)<=Date.now()){
   request.expired=true;request.status='No contesta';
  }
 }
}
function attachTransport(request,revision,mode='texto_citado') {
 request.dataRevision ??= revision;
 request.transportMode ??= mode;
 if(request.simulation!==false)request.outgoingMessageId ??= 'demo-solicitud-'+request.id;
 if(request.audience!==groupAudience && !request.expectedActorRef){
  const type=request.actorAudience||request.audience, ref=request.actorDestinationRef||request.recipientRef;
  const match=type==='domicilio' && [...passDirectory].find(([key])=>key.endsWith('/'+request.coto+'/'+ref));
  request.expectedActorRef=request.contactRef || match?.[1]?.ref || 'contacto-demo:'+type+':'+ref;
 }
 request.expiresAt ??= new Date((Date.parse(request.created)||Date.now())+messageLifetimeMs).toISOString();
 request.quickReplies ??= [['Autorizar','Autorizado'],['Denegar','No autorizado']].map(([label,decision])=>({
  label,decision,requestId:request.id,destinationId:request.destinationId,dataRevision:request.dataRevision
 }));
}
export function retireSimulatedRequests(d,policy){
 if(policy.mode==='real' && !d.ensayo_local && d.operacion==='entrada'){
  for(const r of d.solicitudes_whatsapp||[]){
   if(r.simulation===false || ['Cancelada','Invalidada por cambios','Vencida'].includes(r.status))continue;
   r.status='Cancelada';
   r.cancelled=now();
   d.autorizaciones=(d.autorizaciones||[]).filter(a=>a.solicitud_id!==r.id);
   delete d.alcance_limitado;
  }
 }
}
export function prepareRequests(d,caseId,{transportMode='texto_citado',destinationId,renewExpired=false,policy=POLICY}={}){
 if(!['texto_citado','botones_interactivos'].includes(transportMode))throw Error('Modo de respuesta desconocido.');
 syncRequests(d);
 retireSimulatedRequests(d,policy);
 const hasName=!!d.personas?.[0]?.nombre?.trim();
 const hasPurpose=!!visitPurpose(d);
 if(d.operacion!=='entrada' && !(hasName && d.tipo_persona && hasPurpose))throw Error('Identifica a la persona y completa tipo y asunto antes de solicitar autorización.');
 d.solicitudes_whatsapp ||= [];
 for(const dest of d.destinos||[]){
  if(destinationId && dest.id!==destinationId)continue;
  if(!dest.id || !dest.tipo_destino || !cotOS.includes(dest.coto))continue;
  const brief=homeEntry(d,dest);
  if(!(hasName && hasPurpose) || (brief ? !completeHome(dest) : !d.tipo_persona))continue;
  const fingerprint=requestFingerprint(d,dest);
  const route=passRecipient(d,dest);
  const actorAudience=dest.tipo_destino==='Domicilio'?'domicilio':'administracion_coto';
  const actorDestinationRef=dest.tipo_destino==='Domicilio'?dest.domicilio:dest.coto;
  const toGroup=d.operacion==='entrada' && policy.solicitudEntrada===groupAudience;
  const recipient=toGroup?groupRoute(dest.coto,policy,'solicitud'):{audience:actorAudience,recipientRef:actorDestinationRef};
  const previous=d.solicitudes_whatsapp.filter(r=>r.destinationId===dest.id);
  const current=previous.find(r=>!['Cancelada','Invalidada por cambios','Vencida'].includes(r.status));
  if(current){
   if(awaiting(current) && (current.recipientRef!==recipient.recipientRef || current.audience!==recipient.audience)){
    current.status='Cancelada';current.cancelled=now();
   }else if(renewExpired && current.expired && awaiting(current))current.status='Vencida';
   else{if(route)Object.assign(current,route);continue;}
  }
  if(destinationState(dest,d.autorizaciones)!=='Pendiente')continue;
  const id=uid(),caseRef=d.caso_id||caseId;
  const profile=toGroup?(policy.perfiles?.[d.tipo_persona] || (delivery(d)||!d.tipo_persona?'parcial':'completo_operativo')):'privado';
  const request={id,requestId:id,caseId:caseRef,idempotencyKey:caseRef+':solicitud:'+id,destinationId:dest.id,coto:dest.coto,fingerprint,status:'Esperando respuesta simulada',created:now(),actorAudience,actorDestinationRef,...recipient,...route,profile,text:requestMessage(d,dest,transportMode,recipient.audience,profile),simulation:true};
  request.destinationLabel=destLabel(dest);
  if(policy.mode==='real' && !d.ensayo_local && d.operacion==='entrada'){
   request.simulation=false;
   request.status='Pendiente de envío';
  }
  if(brief)request.messageFormat=briefRequest;
  if(d.personas[0].id)request.primaryPersonId=d.personas[0].id;
  attachTransport(request,previous.length+1,transportMode);
  d.solicitudes_whatsapp.push(request);
 }
 return d.solicitudes_whatsapp;
}
const awaiting = r => ['Pendiente de envío','Esperando respuesta','Esperando respuesta simulada','No contesta'].includes(r.status);

function recordReply(d,r,result,channel,source){
 if(!['Autorizado','No autorizado','No contesta'].includes(result))throw Error('Resultado no admitido.');
 const dest=d.destinos.find(x=>x.id===r.destinationId);
 const previouslyAuthorized=destinationState(dest,d.autorizaciones)==='Autorizado';
 const groupReply=channel==='WhatsApp' && r.audience===groupAudience;
 const contact=!groupReply && r.qrPass && demoPassContact(r.qrPass.issuerId,r.qrPass.reference,dest);
 if(!groupReply && r.qrPass && (!contact || contact.ref!==r.contactRef))throw Error('La respuesta no corresponde al domicilio vinculado al pase.');
 const time=now();
 if(channel==='Llamada'){
  r.phoneFollowUp={result,time,simulation:true};
  if(result!=='No contesta'){r.previousMessageStatus=r.status;r.status='Resuelta por llamada';}
 }else{r.status=result;r.responded=time;}
 const admin=dest.tipo_destino!=='Domicilio';
 const a={id:uid(),solicitud_id:r.id,alcance:[dest.id],canal:channel,verificado:result==='Autorizado'?'Sí':'No',resultado:result,hora:time,simulation:true};
 if(groupReply){
  a.respaldo='Respuesta del grupo';
  if(result!=='No contesta')a.sourceGroupRef=source.sourceGroupRef;
 }else if(admin)Object.assign(a,{respaldo:'Administración del coto',autoriza_nombre:'Administración Demo · '+dest.coto,coto_admin:dest.coto});
 else Object.assign(a,{respaldo:'Residente',autoriza_nombre:'Residente Demo',relacion_residente:'Contacto ficticio vinculado a '+destLabel(dest)});
 if(result==='No contesta')delete a.autoriza_nombre;
 if(r.qrPass){
  Object.assign(a,{qrPass:{...r.qrPass},dataRevision:r.dataRevision});
  if(contact && result!=='No contesta')Object.assign(a,{actorRef:contact.ref,autoriza_nombre:contact.etiqueta});
 }
 if(!groupReply && source?.actorRef)a.actorRef=source.actorRef;
 d.autorizaciones=(d.autorizaciones||[]).filter(a=>a.solicitud_id!==r.id && (a.alcance?.length || a.autoriza_nombre));
 d.autorizaciones.push(a);
 if(previouslyAuthorized!==(destinationState(dest,d.autorizaciones)==='Autorizado'))delete d.alcance_limitado;
 return a;
}
function validSource(request,input){
 return request.audience===groupAudience ? input?.sourceGroupRef===request.recipientRef :
  !!request.expectedActorRef && input?.actorRef===request.expectedActorRef;
}
export function reply(d,requestId,result,source){
 syncRequests(d);
 const request=d.solicitudes_whatsapp?.find(r=>r.id===requestId);
 if(request?.simulation===false)throw Error('La respuesta debe recibirse desde WhatsApp.');
 if(!request||['Invalidada por cambios','Cancelada'].includes(request.status))throw Error('La solicitud ya no corresponde a los datos actuales.');
 if(!awaiting(request))throw Error('La solicitud ya tiene una respuesta final.');
 if(result!=='No contesta' && !validSource(request,source))throw Error('La respuesta debe venir del chat que recibió la solicitud.');
 if(request.expired && result!=='No contesta')throw Error('La solicitud de mensaje venció. Usa el seguimiento por llamada.');
 return recordReply(d,request,result,'WhatsApp',source);
}
export function replyQuoted(d,input){
 syncRequests(d);
 const request=d.solicitudes_whatsapp?.find(r=>r.id===input?.requestId);
 if(!request || request.transportMode!=='texto_citado' || request.outgoingMessageId!==input.quotedMessageId ||
    !validSource(request,input) || request.destinationId!==input.destinationId || request.dataRevision!==input.dataRevision)
  throw Error('Responde en el mismo chat y cita la solicitud vigente de ese destino.');
 const command=typeof input.text==='string' ? input.text.trim().toUpperCase() : '';
 const decision=/^👍[🏻-🏿]?\uFE0F?$/u.test(command)?'Autorizado':{AUTORIZAR:'Autorizado',DENEGAR:'No autorizado'}[command];
 if(!decision || typeof input.responseMessageId!=='string' || !input.responseMessageId.trim())
  throw Error('Cita el mensaje y responde únicamente AUTORIZAR o DENEGAR.');
 const previous=d.solicitudes_whatsapp.find(r=>r.responseMessageId===input.responseMessageId);
 if(previous){
  const existing=d.autorizaciones?.find(a=>a.solicitud_id===request.id && a.canal==='WhatsApp' && a.resultado===decision);
  if(previous===request && request.status===decision && existing)return existing;
  throw Error('Esta respuesta ya se procesó para otra decisión o revisión.');
 }
 const grant=reply(d,request.id,decision,input);
 request.responseMessageId=input.responseMessageId;
 Object.assign(grant,{transportMode:request.transportMode,
  dataRevision:request.dataRevision,quotedMessageId:request.outgoingMessageId,responseMessageId:input.responseMessageId});
 return grant;
}
export function replyQuick(d,option){
 syncRequests(d);
 const request=d.solicitudes_whatsapp?.find(r=>r.id===option?.requestId);
 const button=request?.quickReplies?.find(b=>b.decision===option.decision && b.label===option.label);
 if(!button || request.transportMode!=='botones_interactivos' || request.destinationId!==option.destinationId || request.dataRevision!==option.dataRevision ||
    !validSource(request,option))
  throw Error('El botón no corresponde al destino y revisión de esta solicitud.');
 if(request.status===button.decision){
  const existing=d.autorizaciones?.find(a=>a.solicitud_id===request.id&&a.canal==='WhatsApp'&&a.resultado===button.decision);
  if(existing)return existing;
 }
 const grant=reply(d,request.id,button.decision,option);
 Object.assign(grant,{transportMode:request.transportMode,dataRevision:request.dataRevision});
 return grant;
}
export function pendingCalls(d){
 if(d.operacion!=='entrada')return [];
 syncRequests(d);
 return (d.solicitudes_whatsapp||[]).filter(request=>{
  const dest=d.destinos?.find(x=>x.id===request.destinationId);
  return awaiting(request) && dest?.tipo_destino==='Domicilio' && destinationState(dest,d.autorizaciones)==='Pendiente';
 });
}
export function phoneReply(d,requestId,result){
 const pending=pendingCalls(d);
 const existing=d.autorizaciones?.find(a=>a.solicitud_id===requestId && a.canal==='Llamada' && a.resultado===result);
 if(existing)return existing;
 const request=pending.find(r=>r.id===requestId);
 if(!request)throw Error('Este domicilio ya no está pendiente de respuesta.');
 return recordReply(d,request,result,'Llamada');
}
export function cancelRequests(d){
 for(const r of d.solicitudes_whatsapp||[])if(awaiting(r)){r.status='Cancelada';r.cancelled=now();}
}
export function publications(d,event,policy=POLICY){
 const destinations=event.action==='entrada'?allowedDestinations(d):d.destinos||[];
 if(d.operacion!=='entrada'){
  return [makePost(d,event,policy,destinations,{audience:'grupo_bitacora',recipientRef:'grupo_demo_caseta'})];
 }
 const cotos=[...new Set(destinations.map(dest=>dest.coto).filter(coto=>cotOS.includes(coto)))];
 if(!cotos.length){
  if(event.action!=='borrador' && event.id!=='vista_previa')return [];
  return [makePost(d,event,policy,[],{audience:'borrador',recipientRef:null,recipientLabel:'Grupo por definir'})];
 }
 return cotos.map(coto=>{
  const scoped=destinations.filter(dest=>dest.coto===coto);
  const ids=new Set(scoped.map(dest=>dest.id));
  const covers=record=>record.alcance?.some(id=>ids.has(id));
  const data={...d,destinos:scoped,autorizaciones:(d.autorizaciones||[]).filter(covers),documentos:(d.documentos||[]).filter(covers)};
  return makePost(data,event,policy,scoped,groupRoute(coto,policy,'anuncio'));
 });
}
// Kept for callers which explicitly expect a single publication.
export function publication(d,event,policy=POLICY){
 const posts=publications(d,event,policy);
 if(posts.length!==1)throw Error('Esta operación requiere una publicación independiente por coto.');
 return posts[0];
}
function makePost(d,event,policy,destinations,recipient){
 const people=d.operacion==='salida'?d.personas?.filter(p=>d.personas_salen?.includes(p.id))||[{nombre:d.nombre_salida}]:d.personas||[];
 const partial=policy.perfiles?.[d.tipo_persona]?policy.perfiles[d.tipo_persona]==='parcial':delivery(d),names=people.map(p=>partial?briefName(p.nombre):p.nombre).filter(Boolean);
 const authorizers=(d.autorizaciones||[]).filter(a=>a.resultado==='Autorizado'&&a.verificado==='Sí').map(a=>a.autoriza_nombre || a.respaldo);
 const furniture=d.tipo_salida==='Salida de muebles'||d.asunto==='Movimiento de muebles';
 let text=['*NEIBORA · Bitácora de caseta · DEMO*',new Date(event.time).toLocaleString('es-MX',{timeZone:'America/Mexico_City'}),event.action==='hechos'?'*Salida física con incidencia · respaldo pendiente*':event.status,
  (d.operacion==='salida'?'Sale: ':d.operacion==='objetos'?'Objeto: ':d.operacion==='emergencia'&&d.emergencia_activa==='Sí'?'Servicio: ':'Ingresa: ')+(d.operacion==='objetos'?(d.descripcion_objeto||d.objeto_recuperado?.descripcion_objeto||'Objeto recuperado'):names.join(', ')||d.servicio||(d.operacion==='entrada'?'Por identificar':'Registro de atención')),
  d.operacion==='entrada'?groupLabel(d.grupo):d.operacion==='salida'?groupLabel(d.grupo_salen):'',
  partial?'Perfil: repartidor / paquetería · información parcial':'Perfil: información operativa completa',
  'Destino'+(destinations.length>1?'s':'')+': '+(destinations.map(destLabel).join('; ')||d.ubicacion_aproximada||(event.action==='borrador'?'Por seleccionar':'No localizado; ver incidencia')),
  'Asunto: '+(d.tipo_salida||d.asunto||d.movimiento_objeto||d.servicio||'Atención'),
  d.personas?.[0]?.empresa?'Empresa: '+d.personas[0].empresa:'',
  isMotorized(d.medio_ingreso) && d.placas?'Placas: '+(partial?briefPlate(d.placas):d.placas):'',
  'Autoriza: '+(authorizers.length?[...new Set(authorizers)].join(', '):'Respaldo pendiente / no aplica'),
  furniture?'Formato de muebles: '+(furnitureValid(d)?'Verificado para todos los domicilios de origen':'Pendiente; no autoriza el movimiento'):'',
  furniture?'Movimiento: '+(d.documentos||[]).map(f=>f.descripcion).filter(Boolean).join('; '):'',
  d.operacion==='objetos'?'Cantidad: '+(d.cantidad_objeto||d.objeto_recuperado?.cantidad_objeto||'Por verificar'):'',
  d.operacion==='objetos'?'Entrega: '+(d.entrega_nombre||d.objeto_recuperado?.entrega_nombre||'Caseta')+' · Recibe: '+(d.recibe_nombre||'Por verificar'):'',
  d.incidencia_hechos?'Incidencia: '+d.incidencia_hechos:'',
  'Vigilante: '+event.vigilante
 ].filter(Boolean).join('\n');
 const media=(d.evidencias_bitacora||[]).filter(item=>{
  if(['identificacion','frente_vehiculo'].includes(item.categoria))return false;
  if(item.origen==='ficha_vehiculo' || item.id && item.id===d.ficha_vehiculo?.foto?.id)
   return item.origen==='ficha_vehiculo' && item.categoria==='foto_anuncio' && canShareFront(d) && !partial && item.id===d.ficha_vehiculo?.foto?.id;
  return true;
 }).map(item=>clone(item));
 if(policy.mode==='real' && !d.ensayo_local && d.operacion==='entrada'){
  const lines=destinations.map(dest=>{
   const request=d.solicitudes_whatsapp?.findLast(r=>r.simulation===false && r.destinationId===dest.id && r.payload && !['Cancelada','Invalidada por cambios','Vencida'].includes(r.status));
   if(!request)return null;
   const details=request.payload;
   return ['Domicilio '+details.domicile,details.visitorName,details.reason,details.company].filter(Boolean).join(' | ');
  });
  if(lines.length && lines.every(Boolean))text=['DEMO · Caseta','Ingreso registrado',...lines].join('\n');
 }
 const requiresPhoto=d.operacion==='entrada';
 const state=requiresPhoto && !media.some(x=>x.categoria==='foto_anuncio')?'pendiente_foto':'lista';
 const scope=recipient.audience===groupAudience?':'+recipient.coto:'';
 const {grupos,...publicPolicy}=policy;
 return {id:uid(),eventId:event.id,caseId:d.caso_id||event.id,idempotencyKey:event.id+':bitacora:'+policy.version+scope,eventType:'caseta.movimiento.registrado',...recipient,policy:publicPolicy,profile:partial?'parcial':'completo_operativo',text,simulation:!(policy.mode==='real' && !d.ensayo_local && d.operacion==='entrada'),media,requiresPhoto,state,suppressedMedia:(d.evidencias_bitacora||[]).filter(x=>x.categoria==='identificacion').length};
}

// Credentials stay in the current portal tab. Only the Caseta API receives them.
export async function casetaApi(path, body, {signal, acceptPending=false, method=body===undefined?'GET':'POST'}={}) {
 const session=globalThis.xover?.session;
 let username=session?.user_login, token=session?.id_token;
 if(['https://neibora.com','https://neibora.panax.io'].includes(location.origin)){
  const google=(await import('./google-session.js?v=caseta-sesion-33')).googleSession();
  if(google){username=google.username;token=google.token;}
 }
 if(!username || !token){
  const hosts=['server.neibora.com'];
  if(location.hostname==='neibora.panax.io')hosts.push(location.host);
  for(const host of hosts){
   username=JSON.parse(sessionStorage.getItem(host+':user_login'));
   token=JSON.parse(sessionStorage.getItem(host+':authorization'));
   if(username && username!=='guest' && token)break;
  }
 }
 if(typeof token==='string' && token.startsWith('Basic ')){
  const pair=atob(token.slice(6));
  token=pair.startsWith(username+':')?pair.slice(username.length+1):'';
 }
 if(!username || username==='guest' || !token || /^guest:/i.test(token)){
  if(acceptPending)throw Object.assign(Error('Inicia sesión en el portal para usar el reconocimiento.'),{status:401});
  if(location.hostname!=='neibora.panax.io')throw Error('El envío real requiere la sesión del portal de Neibora.');
  throw Error('Inicia sesión en el portal para enviar por WhatsApp.');
 }
 const timeout=AbortSignal.timeout(acceptPending?55000:25000);
 let response;
 try{
  response=await fetch('https://api.neibora.com/access-control/portal/caseta/'+path,{
   method,cache:'no-store',redirect:'error',credentials:'omit',
   headers:{Username:username,Authentication:token,...(body!==undefined?{'Content-Type':'application/json'}:{})},
   body:body===undefined?undefined:JSON.stringify(body),signal:signal?AbortSignal.any([signal,timeout]):timeout
  });
 }catch{
  signal?.throwIfAborted();
  if(timeout.aborted)throw Error('El servicio de Caseta tardó demasiado en responder.');
  throw Error('No se pudo conectar con Caseta. Comprueba la conexión y reintenta.');
 }
 if(acceptPending && response.status===202)return {pending:true};
 if(response.status===401)throw Object.assign(Error('Inicia sesión nuevamente en el portal.'),{status:401});
 if(response.status===403)throw Object.assign(Error('La cuenta del portal no tiene permiso para este coto.'),{status:403});
 if(response.status===404)throw Object.assign(Error('Caseta no localizó este registro o servicio.'),{status:404});
 const result=await response.json().catch(()=>({}));
 if(!response.ok || result.ok!==true)throw Object.assign(Error('Caseta no confirmó la operación ('+response.status+').'),{status:response.status});
 return result;
}
export function requestBody(d,r){
 const dest=d.destinos.find(item=>item.id===r.destinationId);
 const house=dest.tipo_destino==='Domicilio' && houses[dest.coto].find(h=>h.value===dest.domicilio);
 const purpose=visitPurpose(d);
 return {requestId:r.id,visitId:r.caseId,cotoId:dest.coto.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),
  domicile:house?house.calle+' '+house.numero:destLabel(dest),revision:r.dataRevision,
  visitorName:r.profile==='parcial'?briefName(d.personas[0].nombre):d.personas[0].nombre,
  reason:purpose==='Visita personal'?'Visita':purpose,profile:delivery(d)?'delivery':'visitor',
  ...(d.personas[0].empresa?{company:d.personas[0].empresa}:{}),
  ...(isMotorized(d.medio_ingreso) && d.placas?{plates:r.profile==='parcial'?briefPlate(d.placas):d.placas}:{})};
}
export function applyServerDecision(d,r,result,source){
 if(!['Autorizado','No autorizado'].includes(result) || !awaiting(r))return;
 if(source==='phone'){
  r.phoneFollowUp={result,time:now(),simulation:false};
  r.status='Resuelta por llamada';
  const a={id:uid(),solicitud_id:r.id,alcance:[r.destinationId],canal:'Llamada',resultado:result,verificado:result==='Autorizado'?'Sí':'No',hora:now(),respaldo:'Respuesta telefónica',simulation:false};
  d.autorizaciones=(d.autorizaciones||[]).filter(item=>item.solicitud_id!==r.id).concat(a);
  delete d.alcance_limitado;
  return;
 }
 const grant=recordReply(d,r,result,'WhatsApp',{sourceGroupRef:r.recipientRef});
 grant.simulation=false;
 grant.dataRevision=r.dataRevision;
}
