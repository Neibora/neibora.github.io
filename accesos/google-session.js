const clientId='404284872899-0v45nr9hvue5p0ubnr5hu9ca7dqdc94s.apps.googleusercontent.com';
const key='neibora-caseta-google';
export const publicCaseta=location.origin==='https://neibora.com';
export function googleSession(){return JSON.parse(sessionStorage.getItem(key)||'null');}
export function forgetGoogleSession(){sessionStorage.removeItem(key);}
async function validate(session){
 const result=await fetch('https://api.neibora.com/access-control/portal/session',{headers:{Username:session.username,Authentication:session.token},cache:'no-store',redirect:'error',credentials:'omit',signal:AbortSignal.timeout(15000)});
 if(!result.ok || !(await result.json()).ok)throw Error('No se pudo validar la cuenta en Neibora.');
}
export async function login(host){
 const previous=googleSession();
 if(previous){try{await validate(previous);return;}catch{forgetGoogleSession();}}
 host.innerHTML='<section class="panel"><h2>Ingresar a caseta</h2><div id="google-button"></div><p role="status">Cargando Google…</p><button class="btn" id="login-retry" hidden>Reintentar</button></section>';
 const status=host.querySelector('[role=status]'),retry=host.querySelector('#login-retry');
 retry.onclick=()=>location.reload();
 try{
  if(!window.google?.accounts?.id)await new Promise((resolve,reject)=>{
   const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;script.onload=resolve;script.onerror=reject;document.head.append(script);
  });
  await new Promise(resolve=>{
   google.accounts.id.initialize({client_id:clientId,callback:async({credential})=>{
    try{
     const raw=credential.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
     const {email}=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(raw),c=>c.charCodeAt(0))));
     const session={username:email,token:credential};
     status.textContent='Validando cuenta…';await validate(session);
     sessionStorage.setItem(key,JSON.stringify(session));resolve();
    }catch{status.textContent='Neibora no pudo validar la sesión. Vuelve a intentarlo.';}
   }});
   status.textContent='';google.accounts.id.renderButton(host.querySelector('#google-button'),{theme:'outline',size:'large',text:'signin_with'});
  });
 }catch{status.textContent='No se pudo cargar Google.';retry.hidden=false;await new Promise(()=>{});}
}
