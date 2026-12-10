import {casetaApi} from './comunicaciones.js?v=caseta-sesion-33';
import {photoBase64} from './foto-anuncio.js';

export async function extractFromPhoto(path,blob,{signal}={}){
  const body={photoBase64:await photoBase64(blob)};
  const deadline=Date.now()+90000;
  while(Date.now()<deadline){
    signal?.throwIfAborted();
    const result=await casetaApi(path,body,{signal,acceptPending:true});
    if(!result.pending)return result;
    await new Promise(resolve=>setTimeout(resolve,1500));
  }
  throw Error('La lectura tardó demasiado.');
}

export async function readVehicle(blob,options){
  const result=await extractFromPhoto('vehicle-extractions',blob,options);
  const suggestion=result.suggestion || {};
  const uncertain=result.plate_uncertain ?? suggestion.plate_uncertain;
  const plate=uncertain===false && typeof suggestion.plate==='string'?suggestion.plate.trim():'';
  const type=String(suggestion.vehicle_type || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const medium=({
    automovil:'Automóvil',auto:'Automóvil',sedan:'Automóvil',suv:'Automóvil',
    moto:'Moto',motocicleta:'Moto','vehiculo de carga':'Vehículo de carga',
    camion:'Vehículo de carga'
  })[type] || '';
  return {plate,medium,plateUncertain:uncertain===true};
}

export async function readVehiclePlate(blob,options){
  return (await readVehicle(blob,options)).plate;
}
