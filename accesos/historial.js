// Keep only an opaque pointer in browser history. Answers and authorizations
// stay in the active form, including changes received while looking back.
export function stepHistory(onNavigate){
  const routes=new Map();
  let owner,position,restoring=false;
  function record(id,key,menu){
    if(restoring)return;
    if(!id){
      if(owner)routes.clear();
      owner=null;position=null;
      if(!history.state?.casetaRoot)history.replaceState({casetaRoot:true},'');
      return;
    }
    if(owner!==id){
      routes.clear();owner=id;position=null;
    }
    const path=menu?.stack.map(({level,coto,lugar,calle})=>({level,coto,lugar,calle}));
    const signature=JSON.stringify([key,path]);
    if(position?.signature===signature)return;
    const token=crypto.randomUUID();
    const route={key,path,quantity:menu?.quantity,signature,token,previous:position?.token};
    routes.set(token,route);
    if(!position&&!history.state?.casetaRoot)history.replaceState({casetaRoot:true},'');
    history.pushState({casetaStep:token},'');
    position=route;
  }
  addEventListener('popstate',event=>{
    if(!owner)return;
    const route=routes.get(event.state?.casetaStep);
    if(!route){
      if(event.state?.casetaRoot && position){
        restoring=true;
        try{if(onNavigate(owner,null))position=null;}
        finally{restoring=false;}
      }
      return;
    }
    const direction=position?.previous===route.token?-1:1;
    restoring=true;
    try{
      if(onNavigate(owner,route))position=route;
      else history.go(direction);
    }finally{restoring=false;}
  });
  function back(){
    if(!position?.previous || !routes.has(position.previous))return false;
    history.back();return true;
  }
  return {record,back};
}
