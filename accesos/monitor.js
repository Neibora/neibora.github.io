import {expiryDialog} from './vencimiento.js?v=1';
import {device} from './configuracion.js?v=caseta-equipo-44';
import {login,googleSession,forgetGoogleSession} from './google-session.js?v=caseta-pwa-41';
import {casetaApi} from './comunicaciones.js?v=caseta-pwa-41';
import {synchronize,validId} from './sincronizacion.js?v=caseta-sync-39';
const el=id=>document.getElementById(id);
const cases=new Map(), requests=new Map();
const lower=v=>String(v||'').toLowerCase();
const normalize=v=>lower(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const label=c=>({cantabria:'Cantabria',andalucia:'Andalucía',asturias:'Asturias',galicia:'Galicia'})[c]||c;
const suffix=id=>id.slice(-8).toUpperCase();
const node=(tag,text,cls='')=>{
  const n=document.createElement(tag);
  n.className=cls;n.textContent=text;return n;
};
let feed,allowed,complete=false,online=false,stopped=false;
function options(id,values){
  const field=el(id),selected=field.value;
  const list=[...new Set(values)].sort();
  if(list.join('\n')===Array.from(field.options).slice(1).map(o=>o.value).join('\n'))return;
  field.length=1;
  for(const v of list)field.add(new Option(v,v));
  field.value=list.includes(selected)?selected:'';
}
function decision(r){
  if(!r)return 'Sin verificar';
  const channel=({whatsapp:'WA',web:'WEB',app:'APP',phone:'teléfono'})[r.decision_source];
  const who=channel?' por '+channel:'';
  if(r.decision==='expired')return 'Solicitud vencida';
  if(r.decision==='cancelled')return r.decision_source==='whatsapp'?'Autorización retirada':'Cancelada';
  if(r.decision==='approved')return 'Autorizado'+who;
  if(r.decision==='denied')return 'Rechazado'+who;
  return r.sent_at||r.publication_state==='sent'?'Solicitud enviada':'Pendiente';
}
function draw(){
  if(stopped){el('rows').replaceChildren();return;}
  const list=[...cases.values()].sort((a,b)=>Date.parse(b.updatedAt)-Date.parse(a.updatedAt));
  options('station',list.map(c=>c.origin));
  options('coto',list.map(c=>label(c.cotoId)));
  const q=normalize(el('search').value.trim());
  const cards=[],visits=new Set();
  for(const c of list){
    const name=label(c.cotoId);
    if(el('station').value && el('station').value!==c.origin || el('coto').value && el('coto').value!==name)continue;
    if(!normalize([suffix(c.visit),name,c.origin,...c.refs.map(d=>d.domicile)].join(' ')).includes(q))continue;
    visits.add(c.visit);
    const card=node('article',''),head=node('div','','line');
    head.append(node('h2',c.origin),node('small','#'+suffix(c.visit)));
    card.append(head,node('strong',name));
    for(const ref of c.refs){
      const line=node('div','','line home'),r=requests.get(lower(ref.requestId));
      const current=r && !r.removed && r.revision===ref.revision && lower(r.visit_id)===c.visit && lower(r.coto_id)===c.cotoId?r:null;
      const expired=current?.decision==='expired';
      const badge=node(expired?'button':'span',decision(current),expired?'btn expired-request':'state '+(current?.decision||''));
      if(expired)badge.onclick=()=>expiryDialog({home:name+' · '+ref.domicile,request:current,continueVisit:()=>{
        if(!online)throw Error('Espera a que vuelva la conexión.');
        sessionStorage.setItem('caseta-expirada',lower(ref.requestId));
        sessionStorage.setItem('caseta-retomar-equipo',c.id);
        location.assign('./');
      }});
      line.append(node('span',ref.domicile),badge);
      card.append(line);
    }
    const stamp=new Date(c.updatedAt).toLocaleString('es-MX',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});
    card.append(node('time','Versión '+c.version+' · '+stamp));
    if(c.last!==c.origin && c.last!=='Sin identificar')card.append(node('small','Último equipo · '+c.last));
    const resume=node('button','Retomar','btn primary');
    resume.disabled=!online;
    resume.onclick=()=>{
      sessionStorage.setItem('caseta-retomar-equipo',c.id);
      location.assign('./');
    };
    card.append(resume);
    cards.push(card);
  }
  el('count').textContent=!complete?'Consultando registros…':visits.size+' '+(visits.size===1?'visita pendiente':'visitas pendientes');
  el('rows').replaceChildren(...cards);
}
for(const id of ['station','coto','search'])el(id).oninput=draw;
el('search').value=/^[a-f0-9]{8}$/i.test(location.hash.slice(1))?location.hash.slice(1):'';
function reset(){
  cases.clear();requests.clear();complete=false;draw();
}
async function api(path,body){
  if(body!==undefined && path!=='v2/realtime/tickets')throw Error('Solo lectura');
  return casetaApi(path,body);
}
async function update(id){
  id=lower(id);
  if(!validId(id)||![...cases.values()].some(c=>c.refs.some(r=>lower(r.requestId)===id)))return;
  try{
    const {request:r}=await api('v2/requests/'+id);
    if(lower(r?.request_id)!==id)throw Error('Solicitud no válida');
    requests.set(id,r);
  }catch(e){
    requests.delete(id);
    if(![403,404].includes(e.status))throw e;
  }finally{draw();}
}
function leave(){
  stopped=true;feed?.stop();reset();el('board').hidden=true;
}
el('change').onclick=()=>{leave();forgetGoogleSession();location.replace(location.pathname+'?cuenta=1');};
el('refresh').onclick=()=>location.reload();
window.addEventListener('pagehide',leave,{once:true});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
let checking=false;
async function listDevices(){
  if(stopped||document.hidden||checking)return;
  checking=true;
  const panel=el('devices');
  try{
    // Only announce this operator's browser. The case feed stays read-only.
    const {id,nombre}=device();
    const result=await casetaApi('v2/presence',{deviceId:id,deviceName:nombre});
    const devices=result.devices.filter(d=>d.cotoIds?.some(id=>allowed.has(lower(id))));
    if(stopped)return;
    panel.replaceChildren(node('summary','Equipos activos · '+devices.length));
    for(const d of devices)panel.append(node('p',d.deviceName+(lower(d.deviceId)===id?' (este equipo)':'')+' · '+suffix(d.deviceId)+' · '+new Date(d.lastSeenAt).toLocaleTimeString('es-MX')));
  }catch{panel.replaceChildren(node('summary','Presencia no disponible'));}
  finally{checking=false;}
}
async function boot(){
  const host=el('login');
  if(new URLSearchParams(location.search).has('cuenta')){
    history.replaceState(null,'',location.pathname);
    await login(host,{force:true});
  }else if(!googleSession()){
    try{await api('v2/permissions');}catch{await login(host);}
  }else await login(host);
  host.replaceChildren();
  const {operatorCotos}=await api('v2/permissions');
  allowed=new Set(operatorCotos.map(c=>lower(c.coto_id)));
  if(!allowed.size)throw Error('La cuenta no tiene casetas autorizadas.');
  el('account').textContent=googleSession()?.username||'Sesión del portal';
  el('board').hidden=false;
  void listDevices();
  setInterval(listDevices,45000);
  document.addEventListener('visibilitychange',listDevices);
  window.addEventListener('online',listDevices);
  feed=synchronize({storage:{getItem:()=>null},account:'readOnly',api,
    onScopeChange(){
      leave();
      const retry=node('button','Revisar permisos y volver a ingresar','btn');
      retry.onclick=()=>location.reload();
      el('login').replaceChildren(retry);
    },
    async onCase(row){
      if(stopped)return;
      const id=lower(row.visitId),cotoId=lower(row.cotoId),refs=row.data.destinations;
      if(!allowed.has(cotoId)||row.state!=='draft'||!Array.isArray(refs)||!refs.length){
        cases.delete(id);draw();return;
      }
      const origin=row.data.form?.equipoOrigen,last=row.data.form?.equipoActual;
      const display=d=>validId(d?.id)?d.nombre+' · '+suffix(d.id):'Sin identificar';
      cases.set(id,{id,cotoId,visit:lower(row.data.visitId),refs,origin:display(origin),
        last:display(last),version:row.version,updatedAt:row.updatedAt});
      for(const ref of refs)await update(ref.requestId);
    },
    async onRequest(id,event){
      if(event.removed){
        for(const [k,c] of cases){
          c.refs=c.refs.filter(ref=>lower(ref.requestId)!==id || (event.revision && event.revision!==ref.revision));
          if(!c.refs.length)cases.delete(k);
        }
        requests.delete(id);draw();
      }else await update(id);
    },
    onStatus(s){
      if(stopped)return;
      online=s.available;
      if(online)complete=true;
      el('connection').textContent=s.connected&&online?'En vivo · WebSocket':online?'Conectado · REST':'Sin actualizar · Reconectando';
      draw();
    }
  });
  await feed.pull();
  setInterval(()=>feed.tick(),5000);
  window.addEventListener('focus',()=>feed.pull());
}
boot().catch(e=>{
  el('login').replaceChildren(node('p',e.message));
  const retry=node('button','Volver a ingresar','btn');
  retry.onclick=el('change').onclick;
  el('login').append(retry);
});