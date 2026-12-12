function localDate(value){
  if(!value)return 'Sin dato';
  const time=new Date(/^[0-9-]+T[0-9:.]+$/.test(value)?value+'Z':value);
  if(!Number.isFinite(time.getTime()))return 'Sin dato';
  return time.toLocaleString('es-MX',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'America/Mexico_City'});
}
export function expiryDialog({home,request,check,retry,continueVisit,calls}){
  const dialog=document.createElement('dialog');
  dialog.className='install-guide expiry-dialog';
  dialog.setAttribute('aria-labelledby','expiry-title');
  dialog.innerHTML='<h2 id="expiry-title">Solicitud vencida</h2><strong></strong>'+
    '<p>Pasaron los 15 minutos. Renueva para solicitar autorización o registrar una llamada.</p>'+
    '<dl></dl><p class="mini" role="status"></p><div data-expiry-options></div>'+
    '<form method="dialog"><button class="btn" autofocus>Cerrar</button></form>';
  dialog.querySelector('strong').textContent=home;
  const details=dialog.querySelector('dl'),status=dialog.querySelector('[role=status]'),options=dialog.querySelector('[data-expiry-options]');
  for(const [title,value] of [['Enviada',localDate(request.sent_at)],['Venció',localDate(request.expires_at)],['Folio',request.request_id?.slice(-8).toUpperCase()]]){
    const key=document.createElement('dt'),detail=document.createElement('dd');
    key.textContent=title;detail.textContent=value||'Sin dato';details.append(key,detail);
  }
  let busy=false;
  function action(label,run,primary=false){
    const b=document.createElement('button');
    b.className='btn'+(primary?' primary':'');b.textContent=label;b.type='button';
    b.onclick=async()=>{
      if(busy||!dialog.open)return;
      busy=true;
      for(const button of dialog.querySelectorAll('button'))button.disabled=true;
      status.textContent='Consultando Caseta…';
      try{
        const result=await run();
        if(result?.done)options.replaceChildren();
        status.textContent=result?.message||'';
      }catch(e){status.textContent=e.message||'No se pudo actualizar. Reintenta.';}
      finally{
        busy=false;
        for(const button of dialog.querySelectorAll('button'))button.disabled=false;
      }
    };
    options.append(b);
  }
  if(retry)action('Reenviar por WhatsApp',retry,true);
  if(check)action('Consultar estado',check);
  if(continueVisit)action('Retomar para reintentar',continueVisit,true);
  if(calls)options.insertAdjacentHTML('beforeend',calls);
  dialog.oncancel=e=>{if(busy)e.preventDefault();};
  dialog.onclose=()=>dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
