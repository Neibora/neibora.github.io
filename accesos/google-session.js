const clientId='404284872899-0v45nr9hvue5p0ubnr5hu9ca7dqdc94s.apps.googleusercontent.com';
const key='neibora-caseta-google';
export const publicCaseta=location.origin==='https://neibora.com';
export function googleSession(){return JSON.parse(sessionStorage.getItem(key)||'null');}
export function forgetGoogleSession(){sessionStorage.removeItem(key);}

async function validate(session){
  let response;
  try{
    response=await fetch('https://api.neibora.com/access-control/portal/session',{
      headers:{Username:session.username,Authentication:session.token},
      cache:'no-store',redirect:'error',credentials:'omit',signal:AbortSignal.timeout(25000)
    });
  }catch{
    throw new Error('Caseta no pudo conectar con Neibora. Reintenta la conexión.');
  }
  if(response.status===401 || response.status===403){
    const error=new Error(response.status===401?'Neibora rechazó la sesión. Vuelve a elegir tu cuenta de Google.':'Esta cuenta no tiene acceso a caseta.');
    error.accountRejected=true;
    throw error;
  }
  if(!response.ok)throw new Error('El servicio de Neibora no está disponible ('+response.status+'). Reintenta en un momento.');
  const result=await response.json().catch(()=>null);
  if(result?.ok!==true)throw new Error('Neibora devolvió una respuesta de sesión inesperada. Reintenta.');
}

export async function login(host){
  host.innerHTML='<section class="panel"><h2>Ingresar a caseta</h2><div id="google-button"></div><p role="status"></p><button class="btn" id="login-retry" hidden>Reintentar conexión</button></section>';
  const status=host.querySelector('[role=status]'),retry=host.querySelector('#login-retry');
  let session=googleSession();
  await new Promise(resolve=>{
    async function check(){
      retry.hidden=true;
      status.textContent='Validando cuenta…';
      try{
        await validate(session);
        sessionStorage.setItem(key,JSON.stringify(session));
        resolve();
      }catch(error){
        status.textContent=error.message;
        if(error.accountRejected){
          session=null;
          forgetGoogleSession();
          await showGoogle();
        }else{
          retry.hidden=false;
          retry.onclick=check;
        }
      }
    }
    async function showGoogle(){
      try{
        if(!window.google?.accounts?.id)await new Promise((ok,fail)=>{
          const script=document.createElement('script');
          script.src='https://accounts.google.com/gsi/client';
          script.async=true;script.onload=ok;script.onerror=fail;document.head.append(script);
        });
        google.accounts.id.initialize({client_id:clientId,callback:async({credential})=>{
          try{
            const raw=credential.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
            const {email}=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(raw),c=>c.charCodeAt(0))));
            if(!email)throw Error();
            session={username:email,token:credential};
          }catch{
            status.textContent='Google no devolvió una cuenta válida. Vuelve a elegirla.';
            return;
          }
          host.querySelector('#google-button').replaceChildren();
          await check();
        }});
        if(status.textContent==='Cargando Google…')status.textContent='';
        google.accounts.id.renderButton(host.querySelector('#google-button'),{theme:'outline',size:'large',text:'signin_with'});
      }catch{
        status.textContent='No se pudo cargar Google.';
        retry.hidden=false;
        retry.onclick=()=>location.reload();
      }
    }
    if(session)void check();
    else{status.textContent='Cargando Google…';void showGoogle();}
  });
}
