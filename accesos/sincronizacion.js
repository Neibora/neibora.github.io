// The socket only wakes the reader. A cursor advances after applying a whole REST page.
const socketURL='wss://api.neibora.com/access-control/portal/caseta/v2/realtime';
export const validId=id=>typeof id==='string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id);

export function synchronize({api,account,storage,requestsOnly=false,onCase,onRequest,onStatus,onScopeChange,
  openSocket=url=>new WebSocket(url),uuid=()=>crypto.randomUUID()}){
  const prefix='neibora-sync-v2:'+encodeURIComponent(account)+':';
  const versions=new Map(),contents=new Map(),busy=new Set(),conflicts=new Map(),errors=new Set();
  let cursor='0',scope,connected=false,available=false,running=false,again=false;
  let followUp,overloadDelay=0;
  let socket,handshake,attempts=0,nextAttempt=0,nextRead=0,stopped=false,connecting=false;
  const jobs=()=>Object.keys(storage).filter(k=>k.startsWith(prefix)).map(k=>k.slice(prefix.length));
  const job=id=>JSON.parse(storage.getItem(prefix+id)||'null');
  const put=(id,row)=>row?storage.setItem(prefix+id,JSON.stringify(row)):storage.removeItem(prefix+id);
  function status(){onStatus({connected,available,pending:jobs().length,failed:errors.size,conflicts:[...conflicts.keys()]});}
  function disconnect(){
    clearTimeout(handshake);
    const previous=socket;
    socket=null;connected=false;
    previous?.close();
    nextAttempt=Date.now()+Math.min(60000,1000*2**Math.min(attempts++,6));
    status();
  }
  async function connect(){
    if(stopped||!available||connecting||socket||Date.now()<nextAttempt)return;
    connecting=true;
    try{
      const auth=await api('v2/realtime/tickets',{});
      if(!auth.ticket||stopped)return;
      const ws=socket=openSocket(socketURL);
      handshake=setTimeout(disconnect,10000);
      ws.onopen=()=>{if(socket===ws)ws.send(JSON.stringify({type:'authenticate',ticket:auth.ticket,cursor}));};
      ws.onmessage=event=>{
        if(socket!==ws || typeof event.data!=='string'||event.data.length>4096)return;
        let frame;
        try{frame=JSON.parse(event.data);}catch{return;}
        if(frame.type==='permissions_changed'){
          cursor='0';scope=undefined;versions.clear();contents.clear();onScopeChange();disconnect();void pull();return;
        }
        if(frame.type==='ready'){
          clearTimeout(handshake);connected=true;attempts=0;status();void pull();
        }else if(connected && frame.type==='invalidate')void pull();
      };
      ws.onerror=ws.onclose=()=>{if(socket===ws){disconnect();void pull();}};
    }catch{disconnect();}
    finally{connecting=false;}
  }
  async function receive(id){
    if(!validId(id))return;
    const row=(await api('v2/cases/'+id)).case;
    if(row?.visitId?.toLowerCase()!==id || !validId(row.data?.visitId) || !Number.isSafeInteger(row.version))throw Error('Caso inválido');
    if(row.version<=(versions.get(id)||0))return;
    const queued=job(id);
    if(queued && row.version>queued.expectedVersion){
      if(JSON.stringify(row.data)===JSON.stringify(queued.data) && row.state===queued.state){
        // Replaying the same operation recovers an acknowledgement lost in transit.
        return;
      }
      if(busy.has(id)){again=true;return;}
      conflicts.set(id,row);status();return;
    }
    if(queued)return;
    await onCase(row);
    versions.set(id,row.version);
    contents.set(id,JSON.stringify({cotoId:row.cotoId,state:row.state,data:row.data}));
  }
  async function pull(){
    if(stopped)return;
    if(running){again=true;return;}
    clearTimeout(followUp);
    running=true;
    try{
      let more;
      do{
        again=false;
        const page=await api('v2/changes?cursor='+encodeURIComponent(cursor)+'&limit=100');
        if(!Array.isArray(page.changes)||typeof page.cursor!=='string')throw Error('Cambios inválidos');
        if(scope!==undefined && scope!==page.scopeVersion){
          cursor='0';scope=page.scopeVersion;versions.clear();contents.clear();onScopeChange();more=true;continue;
        }
        scope=page.scopeVersion;
        available=true;
        const cases=new Set(),requests=new Map();
        for(const change of page.changes){
          if(!requestsOnly && validId(change.caseId))cases.add(change.caseId.toLowerCase());
          if(validId(change.requestId))requests.set(change.requestId.toLowerCase(),change);
        }
        for(const id of cases)await receive(id);
        for(const [id,change] of requests)await onRequest(id,change);
        more=page.hasMore===true;
        if(more && page.cursor===cursor)throw Error('Cursor sin avance');
        cursor=page.cursor;
      }while(more && !stopped);
      available=true;
      overloadDelay=0;
      nextRead=Date.now()+(connected?30000:4500);
      void connect();
      for(const id of jobs())void flush(id);
    }catch(e){
      available=false;
      overloadDelay=[429,502,503,504].includes(e.status)?Math.min(30000,overloadDelay*2||4500):0;
      nextRead=Date.now()+(e.status===404?60000:overloadDelay||4500);
      if([401,403].includes(e.status)){cursor='0';scope=undefined;versions.clear();contents.clear();disconnect();onScopeChange();}
    }finally{
      running=false;status();
      if(again && available && !stopped)followUp=setTimeout(pull,300);
    }
  }
  async function flush(id){
    if(stopped || !available || busy.has(id) || conflicts.has(id))return;
    const item=job(id);
    if(!item)return;
    busy.add(id);
    try{
      const {next,attempted,...body}=item;
      if(!attempted)put(id,{...item,attempted:true});
      const row=(await api('v2/cases/'+id,body,{method:'PUT'})).case;
      if(row?.visitId?.toLowerCase()!==id||!Number.isSafeInteger(row.version)||row.version<=body.expectedVersion)throw Error('Versión inválida');
      versions.set(id,row.version);
      contents.set(id,JSON.stringify({cotoId:body.cotoId,state:body.state,data:body.data}));
      errors.delete(id);
      const latest=job(id);
      if(latest?.operationId===body.operationId){
        put(id,latest.next?{...latest.next,operationId:uuid(),expectedVersion:row.version}:null);
        if(latest.next)setTimeout(()=>flush(id),0);
      }
    }catch(error){
      errors.add(id);
      if(error.status===409){
        conflicts.set(id,null);
        try{await receiveConflict(id);}catch{/* retry manually */}
      }
    }finally{busy.delete(id);status();}
  }
  async function receiveConflict(id){
    const row=(await api('v2/cases/'+id)).case;
    if(row?.visitId?.toLowerCase()===id && row.data?.visitId===job(id)?.data.visitId)conflicts.set(id,row);
  }
  function save(id,payload,version=0){
    if(stopped || !validId(id) || conflicts.has(id))return;
    const old=job(id);
    const {cotoId,state,data}=old?.next||old||{};
    const text=JSON.stringify(payload);
    if(text===(old?JSON.stringify({cotoId,state,data}):contents.get(id)))return;
    put(id,old?.attempted?{...old,next:payload}:{...payload,expectedVersion:versions.get(id)??version,operationId:uuid()});
    status();void flush(id);
  }
  return {
    save,pull,
    async afterRemoval(id){
      if(!validId(id)||!available)return;
      const row=(await api('v2/cases/'+id)).case;
      if(row?.visitId?.toLowerCase()!==id || !Number.isSafeInteger(row.version))throw Error('Versión inválida');
      versions.set(id,row.version);
      contents.delete(id);
      return row;
    },
    get available(){return available;},
    get connected(){return connected;},
    async acceptRemote(id){
      if(!conflicts.has(id))return;
      await receiveConflict(id);
      const row=conflicts.get(id);
      if(!row)throw Error('No se pudo recuperar la versión del servidor.');
      await onCase(row,true);
      versions.set(id,row.version);errors.delete(id);conflicts.delete(id);put(id,null);status();
    },
    tick(){
      // A timer has no new information. Only explicit refreshes and socket events need a follow-up.
      if(running)return;
      if(Date.now()>=nextRead)void pull();
      else void connect();
    },
    stop(){stopped=true;clearTimeout(followUp);disconnect();}
  };
}
