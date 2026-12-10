import {cotOS,houses,streets} from './model.js';

const normalize=text=>String(text||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();

export function addressFromVisitText(text){
  const lines=normalize(text).split(/[\r\n]+/).filter(Boolean);
  const joined=lines.join(' ');
  const hasWord=(pattern,source)=>new RegExp('\\b'+pattern+'\\b').test(source);
  const cotos=cotOS.filter(coto=>hasWord(normalize(coto),joined));
  if(cotos.length!==1)return null;
  const [coto]=cotos;
  const streetNames=streets[coto].filter(street=>hasWord(normalize(street),joined));
  const candidates=houses[coto].filter(house=>{
    const street=normalize(house.calle);
    const pattern=street+'[ :·,#-]+(?:(?:casa|numero|no\\.?)[ :·,#-]*)?'+house.numero;
    if(lines.some(line=>hasWord(pattern,line)))return true;
    return streetNames.length===1 && streetNames[0]===house.calle &&
      lines.some(line=>hasWord('(?:casa|numero|no\\.)[ :#-]*'+house.numero,line));
  });
  if(candidates.length!==1)return null;
  const [house]=candidates;
  return {coto,tipo_destino:'Domicilio',calle:house.calle,domicilio:house.value};
}
