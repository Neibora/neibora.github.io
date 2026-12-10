import {extractFromPhoto} from './lectura-vehiculo.js?v=caseta-sesion-33';
import {readIneName} from './ine-ocr.js?v=caseta-cotejo-28';

export const identificationTypes=['INE','Licencia','Pasaporte','Credencial institucional','Otra'];
export const identificationOptions='<option value="">Selecciona el tipo</option>'+
  identificationTypes.map(type=>'<option>'+type+'</option>').join('');

function documentType(value){
  const text=String(value||'').toLowerCase().trim();
  if(text==='credencial laboral')return 'Credencial institucional';
  if(text==='otro')return 'Otra';
  return identificationTypes.find(type=>type.toLowerCase()===text) || '';
}

export async function readIdentity(blob,{signal}={}){
  let result;
  try {
    result=await extractFromPhoto('identity-extractions',blob,{signal});
  } catch(error) {
    signal?.throwIfAborted();
    const name=await readIneName(blob,{signal});
    signal?.throwIfAborted();
    return {name,type:'',source:'ocr_ine_local',loginRequired:error.status===401,readError:error.message,message:name
      ? 'Lectura local. Revisa el nombre y selecciona el tipo. '+error.message
      : 'La lectura no fue clara. Puedes capturar los datos a mano. '+error.message};
  }
  const suggestion=result.suggestion || {};
  const name=(result.name_uncertain ?? suggestion.name_uncertain)===false && typeof suggestion.name==='string'
    ? suggestion.name.trim().slice(0,120) : '';
  const type=(result.identification_type_uncertain ?? suggestion.identification_type_uncertain)===false
    ? documentType(suggestion.identification_type) : '';
  const message=name || type?'Coteja los datos con la identificación.':'La lectura no fue clara. Puedes capturar los datos a mano.';
  return {name,type,source:'ia_identificacion',message};
}
