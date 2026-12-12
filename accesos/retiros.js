// Keep the removal independent of the draft: it must survive a discard or a lost POST response.
export function withdrawalQueue({api,storage,account,onChange,uuid=()=>crypto.randomUUID()}) {
  const prefix='neibora-caseta-retiro:'+encodeURIComponent(account)+':';
  const active=new Set();
  const receipts='neibora-caseta-revocacion:'+encodeURIComponent(account)+':';
  async function verify(id){
    const key=receipts+id,job=JSON.parse(storage.getItem(key)||'null');
    if(!job||active.has(key))return;
    active.add(key);
    try{
      const {request}=await api('v2/requests/'+encodeURIComponent(id));
      if(request?.request_id?.toLowerCase()!==id||Number(request.revision)!==job.revision)return;
      const state=request.revocation?.state;
      if(!state||state==='pending')return;
      storage.removeItem(key);
      await onChange(job,{removed:true,revocation:state,receipt:true});
    }catch{/* A missing receipt cannot certify that a message was deleted. */}
    finally{active.delete(key);}
  }
  const keyFor=(id,rev)=>prefix+id+':'+rev;
  function pending(){
    return Object.keys(storage).filter(k=>k.startsWith(prefix)).map(k=>JSON.parse(storage.getItem(k))).filter(Boolean);
  }
  function enqueue(r){
    if(r.simulation!==false || !r.serverId || !r.serverRevision || !(r.submitted || r.apiAccepted) || r.cancelledOnServer)return;
    const key=keyFor(r.serverId,r.serverRevision);
    if(!storage.getItem(key))storage.setItem(key,JSON.stringify({id:r.serverId,revision:r.serverRevision,
      visit:r.caseId,operationId:uuid(),label:r.destinationLabel,created:Date.now()}));
  }
  async function run(job){
    const key=keyFor(job.id,job.revision);
    if(active.has(key)||!storage.getItem(key))return;
    active.add(key);
    let result;
    try{
      const path='requests/'+encodeURIComponent(job.id);
      try{
        const reply=await api('v2/'+path+'/remove',{operationId:job.operationId,revision:job.revision});
        if(reply.removed!==true || reply.requestId?.toLowerCase()!==job.id)throw Error('Retiro sin confirmar');
        result={removed:true,revocation:reply.revocation?.state||'unknown'};
      }catch(error){
        if(error.status===409){
          // Only retire the stale local operation. Never retry against a replacement revision.
          const {request}=await api('v2/'+path);
          if(!job.visit || request?.request_id?.toLowerCase()!==job.id ||
             request.visit_id?.toLowerCase()!==job.visit || !Number.isSafeInteger(request.revision) ||
             request.revision<=job.revision)throw error;
          result={superseded:true};
        }else{
        if(error.status!==404)throw error;
        // Old servers only support revoking the decision. Never cancel a newer revision.
        const {request}=await api(path);
        if(String(request.request_id).toLowerCase()!==job.id || Number(request.revision)!==job.revision || request.entry_id)throw error;
        if(request.decision!=='cancelled'){
          const confirmation=await api(path+'/cancel',{revision:job.revision});
          if(confirmation.request?.decision!=='cancelled')throw error;
        }
        result={removed:true,revocation:'unsupported'};
        }
      }
      if(result.revocation==='pending')storage.setItem(receipts+job.id,JSON.stringify(job));
      storage.removeItem(key);
    }catch(error){
      job.attempts=(job.attempts||0)+1;
      job.retryAt=Date.now()+Math.min(120000,2500*2**Math.min(job.attempts,6));
      storage.setItem(key,JSON.stringify(job));
      result={removed:false,status:error.status};
    }finally{active.delete(key);}
    await onChange(job,result);
  }
  return {pending,enqueue,verify,flush:async(force=false)=>Promise.all(pending().filter(j=>force||!(j.retryAt>Date.now())).map(run))};
}
