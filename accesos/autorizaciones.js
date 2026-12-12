import {synchronize} from './sincronizacion.js?v=caseta-sync-39';

// The resident only receives the request projection allowed by SQL, never the guard's draft.
export function residentInbox(host,api,esc){
  const rows=new Map(),operations=new Map(),sending=new Set();
  let message='',ready=false;
  const read=async id=>{
    try{
      const {request:r}=await api('v2/requests/'+id);
      if(r?.request_id?.toLowerCase()!==id)throw Error('Solicitud incorrecta');
      if(r.removed||r.entry_id||['cancelled','expired','approved','denied'].includes(r.decision)||Date.parse(r.expires_at)<=Date.now())rows.delete(id);
      else rows.set(id,r);
    }catch(e){
      if([403,404].includes(e.status))rows.delete(id);
      else throw e;
    }
    draw();
  };
  function draw(){
    const cards=[...rows].map(([id,r])=>'<article class="card"><strong>'+esc(r.visitor_name)+'</strong><p>'+esc(r.coto_id+' · '+r.domicile)+'</p><p>'+esc(r.reason)+'</p>'+
      (r.domicile_blocked?'Solo por teléfono':'<div class="actions">'+['approved','denied'].map(result=>'<button class="btn '+(result==='approved'?'primary':'danger')+'" data-decision="'+result+'" data-request="'+id+'" '+(sending.has(id)||!ready?'disabled':'')+'>'+(result==='approved'?'Autorizar':'Denegar')+'</button>').join('')+'</div>')+'</article>').join('');
    host.innerHTML='<section class="panel"><h1>Solicitudes de entrada</h1><p role="status">'+esc(message)+'</p>'+(cards||(ready?'Sin solicitudes pendientes.':''))+'<div class="actions"><button class="btn" data-reload>Actualizar</button></div></section>';
  }
  const feed=synchronize({api,account:'resident',storage:{},onCase:async()=>{},requestsOnly:true,
    onRequest:async(id,change)=>{if(change.removed){rows.delete(id);draw();}else await read(id);},
    onScopeChange(){rows.clear();ready=false;draw();},
    onStatus:state=>{
      ready=state.available;
      if(!ready)message='Sin conexión con las autorizaciones.';
      else if(message==='Sin conexión con las autorizaciones.'||message==='Consultando…')message='';
      draw();
    }});
  host.addEventListener('click',async e=>{
    if(e.target.closest('[data-reload]')){await feed.pull();return;}
    const button=e.target.closest('[data-decision]');
    if(!button || !ready)return;
    const {request:id,decision:outcome}=button.dataset,r=rows.get(id);
    if(!r || r.domicile_blocked || sending.has(id))return;
    if(!confirm('¿'+(outcome==='approved'?'Autorizar':'Denegar')+' a '+r.visitor_name+' para '+r.domicile+'?'))return;
    const key=id+':'+r.revision+':'+outcome;
    if(!operations.has(key))operations.set(key,crypto.randomUUID());
    sending.add(id);draw();
    try{
      const result=await api('v2/requests/'+id+'/decision',{operationId:operations.get(key),revision:r.revision,source:'web',outcome});
      if(result.request?.decision!==outcome)throw Error('Decisión pendiente');
      rows.delete(id);
      message=outcome==='approved'?'Autorización confirmada.':'Denegación confirmada.';
    }catch{
      message='No se confirmó la decisión. Revisa la solicitud.';
      await read(id).catch(()=>{});
    }finally{sending.delete(id);draw();}
  });
  message='Consultando…';draw();void feed.pull();
  setInterval(()=>{if(!document.hidden)feed.tick();},5000);
  window.addEventListener('online',()=>void feed.pull());
  window.addEventListener('focus',()=>void feed.pull());
  window.addEventListener('pagehide',e=>{if(!e.persisted)feed.stop();});
}
