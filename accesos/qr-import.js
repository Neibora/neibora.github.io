import {clone, destinationKey, houses, invalidateDestination, invalidateMovement, uid, sameOrExtendedName} from './model.js';
import {prune} from './engine.js?v=caseta-turno-38';
import {demoPassContact, prepareRequests, syncRequests, policyFromFlow} from './comunicaciones.js';
import {syncVehicle} from './vehiculo.js';

const roles = new Map([['v', 'Visita'], ['r', 'Repartidor / paquetería']]);
const purposes = new Map([['visita', 'Visita personal'], ['paquete', 'Paquetería']]);

function reviewedText(value, limit) {
  if (typeof value !== 'string' || value.length > limit || /[\x00-\x1f\x7f]/.test(value)) {
    throw Error('Revisa el texto capturado para el anuncio.');
  }
  return value.trim();
}

function mergeDestination(d, destination, limit) {
  d.destinos ||= [];
  const key = destinationKey(destination);
  const previous = d.pase_qr;
  const oldRow = previous?.destino_agregado && d.destinos.find(row =>
    row.id === previous.destino_id && destinationKey(row) === previous.destino_clave);
  if (oldRow && destinationKey(oldRow) !== key) {
    invalidateDestination(d, oldRow.id);
    d.destinos = d.destinos.filter(row => row.id !== oldRow.id);
  }
  const existing = d.destinos.find(row => destinationKey(row) === key);
  if (existing) return {destino_id: existing.id, destino_clave: key, destino_agregado: existing === oldRow};
  if (d.destinos.length >= limit) throw Error('Revisa los destinos. Se alcanzó el máximo permitido para una entrada.');
  const id = uid();
  d.destinos.push({...destination, id});
  delete d.alcance_limitado;
  return {destino_id: id, destino_clave: key, destino_agregado: true};
}

/** Apply the structured result of verifyDemoQR to a copy. Corrections belong to the guard. */
export function draftFromPass(flow, original, db, pass, edits = {}) {
  if (original.operacion !== 'entrada' || pass?.simulation !== true || !pass.data) {
    throw Error('Se requiere un pase de demostración verificado para preparar la entrada.');
  }
  const data = pass.data;
  const role = roles.get(data.role);
  const purpose = purposes.get(data.purpose);
  const house = houses[pass.coto]?.find(row => row.calle === data.street && row.numero === data.number);
  if (!role || !purpose || !house || !['Automóvil', 'Bicicleta'].includes(data.medium)) {
    throw Error('Los datos del pase no corresponden al catálogo de accesos.');
  }
  const name = reviewedText(edits.name ?? data.name, 120);
  const plate = data.medium === 'Automóvil' ? reviewedText(edits.plate ?? data.plate, 30) : '';
  const company = data.role === 'r' ? reviewedText(edits.company ?? data.company, 120) : '';
  if (!name) throw Error('Escribe el nombre de la persona para preparar la entrada.');

  const d = clone(original);
  d.personas ||= [];
  if (!d.personas.length) d.personas.push({id: uid()});
  const primary = d.personas[0];
  const differentPerson = primary.nombre && !sameOrExtendedName(primary.nombre, name);
  const differentVehicle = (d.medio_ingreso && d.medio_ingreso !== data.medium) || (d.placas && d.placas !== plate);
  const differentPhotoSubject = differentPerson || (d.tipo_persona && d.tipo_persona !== role) ||
    (d.medio_ingreso && d.medio_ingreso !== data.medium) || (d.placas && d.placas !== plate);
  if (primary.nombre && differentPhotoSubject) {
    if(d.evidencias_bitacora)d.evidencias_bitacora = d.evidencias_bitacora.filter(item => item.categoria !== 'foto_anuncio');
    delete d.fotos_entrada;
  }
  if (differentPerson || differentVehicle || (primary.empresa && primary.empresa !== company) ||
      (d.tipo_persona && d.tipo_persona !== role) || (d.asunto && d.asunto !== purpose)) invalidateMovement(d);
  if (primary.nombre !== name) delete primary.identificacion_verificada;
  if (differentPerson) {
    if (d.pase_qr && (d.pase_qr.referencia !== pass.reference || d.pase_qr.emisor_id !== pass.issuerId)) {
      delete d.integrantes;
      delete d.grupo;
      delete d.grupo_edicion;
    }
    delete primary.identificacion;
    delete primary.excepcion_identificacion;
    if (d.responsable_tag === primary.id) delete d.responsable_tag;
  }
  if (differentVehicle) {
    delete d.descripcion_vehiculo;
    delete d.motivo_sin_placas;
  }
  // The editable fields now supersede the earlier composite capture, if any.
  delete d.captura_inicial;
  delete d.placa_detectada;
  d.tipo_persona = role;
  d.asunto = purpose;
  primary.nombre = name;
  if (company) primary.empresa = company;
  else delete primary.empresa;
  d.medio_ingreso = data.medium;
  if (data.medium === 'Automóvil' && plate) d.tiene_placas = 'Sí';
  else if (differentPerson || differentVehicle || d.tiene_placas !== 'No') delete d.tiene_placas;
  if (plate) d.placas = plate;
  else delete d.placas;

  const destination = {coto: pass.coto, tipo_destino: 'Domicilio', calle: house.calle, domicilio: house.value};
  const contact = demoPassContact(pass.issuerId, pass.reference, destination);
  if (!contact) throw Error('El pase no tiene un domicilio vinculado en el catálogo de demostración.');
  const limit = Number(flow.querySelector('Grupo[name="destinos"]').getAttribute('maximo'));
  const origin = mergeDestination(d, destination, limit);
  d.pase_qr = {referencia: pass.reference, emisor: pass.issuer, emisor_id: pass.issuerId, coto: pass.coto, contacto_demo: contact, ...origin};
  d.destinos_confirmados = true;
  prune(flow, d, db);
  syncVehicle(d);
  syncRequests(d);
  return d;
}

/** Scanning only prefills the form. Continue commits the corrected data. */
export function openPassDraft(flow, original, db, pass, caseId) {
  const previous = original.pase_qr;
  const samePass = previous?.emisor_id === pass.issuerId && previous?.referencia === pass.reference &&
    original.destinos?.some(dest => dest.id === previous.destino_id && destinationKey(dest) === previous.destino_clave);
  // A second read of the same pass keeps corrections already announced in this draft.
  const primary = original.personas?.[0];
  const initialEdits = samePass ? {name: primary?.nombre, company: primary?.empresa || '', plate: original.placas || ''} : {};
  const provisional = draftFromPass(flow, original, db, pass, initialEdits);
  const destinationId = provisional.pase_qr.destino_id;
  const destinationsConfirmed = original.destinos_confirmados === true || provisional.destinos.length === 1;
  provisional.destinos_confirmados = destinationsConfirmed;
  let final;

  function preview(edits = {}) {
    if (final) return clone(final);
    const candidate = draftFromPass(flow, provisional, db, pass, {...initialEdits, ...edits});
    candidate.destinos_confirmados = destinationsConfirmed;
    return candidate;
  }
  function apply(edits = {}) {
    if (final) return final;
    const candidate = preview(edits);
    prepareRequests(candidate, caseId, {destinationId, policy: policyFromFlow(flow)});
    final = candidate;
    return final;
  }
  return {data: provisional, preview, apply, cancel: () => original};
}
