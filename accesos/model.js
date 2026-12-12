// Operaciones del prototipo: funciones puras, sin red ni control físico.
export const clone = value => JSON.parse(JSON.stringify(value));
export const now = () => new Date().toISOString();
export const uid = () => globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2);
// Completing a partial name keeps its first word and every known word in order.
export function sameOrExtendedName(previous, current) {
  if (typeof previous !== 'string' || typeof current !== 'string') return false;
  const words = name => name.normalize('NFC').trim().toLocaleLowerCase('es').split(/\s+/);
  const known = words(previous), next = words(current);
  if (!known[0] || known[0] !== next[0]) return false;
  let matched = 0;
  for (const word of next) if (word === known[matched]) matched++;
  return matched === known.length;
}
export const cotOS = ['Asturias', 'Cantabria', 'Galicia', 'Andalucía'];
export const streets = {Asturias:['Asturias','Oviedo','Avilés'],Galicia:['Oviedo','Avilés'],Cantabria:['Cantabria','Santander'],'Andalucía':['Andalucía','Malaga','Córdoba']};
export const houses = Object.fromEntries(cotOS.map(c => [c, streets[c].flatMap((calle,i)=>[12,18,24,36].map(n=>({value:i?c+'-'+calle+'-'+n:c+'-'+n,calle,numero:n,label:calle+' · Casa '+n})))]));
export const streetWork = d => ['Trabajos / mantenimiento / instalación','Limpieza / jardinería','Servicios públicos / telecomunicaciones'].includes(d.asunto);
export function present(v) { return v !== undefined && v !== null && v !== '' && (!Array.isArray(v) || v.length > 0); }
export const groupCategories = ['adultos','ninos','mascotas'];
export const groupMax = 99;
export function peopleInGroup(group) { return group.adultos + group.ninos; }
function validCounts(group) {
  return group && groupCategories.every(key => Number.isInteger(group[key]) && group[key] >= 0 && group[key] <= groupMax) && peopleInGroup(group) <= groupMax;
}
export function groupLabel(group) {
  if (!validCounts(group)) return '';
  const counted = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  return [counted(peopleInGroup(group),'persona','personas'), counted(group.adultos,'adulto','adultos'),
    counted(group.ninos,'niño','niños'), counted(group.mascotas,'mascota','mascotas')].join(' · ');
}
export function stillInside(record) {
  return !!(record.inside?.length || record.vehicleInside || record.grupoDentro &&
    (peopleInGroup(record.grupoDentro) || record.grupoDentro.mascotas));
}
export function groupProblem(data, outgoing, record) {
  const group = outgoing ? data.grupo_salen : data.grupo;
  if (!validCounts(group)) return 'Escribe cantidades enteras de 0 a 99. El máximo es de 99 personas.';
  const total = peopleInGroup(group);
  const named = outgoing ? (data.personas_salen || []).length : (data.personas || []).filter(row => row.nombre).length;
  if (!outgoing && total === 0) return 'Incluye a la persona titular en el grupo.';
  if (total < named) return 'El total de personas debe incluir a todas las personas identificadas que seleccionaste.';
  if (outgoing && record?.grupoDentro) {
    const remaining = record.grupoDentro;
    if (groupCategories.some(k => group[k] > remaining[k])) return 'La cantidad que sale supera a la que permanece dentro.';
    if (peopleInGroup(remaining) - total < record.inside.length - named) return 'Selecciona también a las personas identificadas que salen para que el saldo coincida.';
  }
  return '';
}
export function condition(actual, expression) {
  // Valores exactos, OR y negación. No se admiten regex, XPath ni JavaScript.
  if (typeof expression !== 'string' || !expression || /[\[\]{}();<>\\=]/.test(expression)) throw Error('Condición inválida: ' + expression);
  const negative = expression.startsWith('!');
  const body = negative ? expression.slice(1) : expression;
  if (!body || body.includes('!') || body.split('|').some(v => !v.trim())) throw Error('Condición inválida: ' + expression);
  if (!present(actual)) return false;
  const values = Array.isArray(actual) ? actual : [String(actual)];
  const matched = body.split('|').some(v => values.includes(v));
  return negative ? !matched : matched;
}
export function derived(d, db) {
  const record = db.entries.find(x => x.id === d.ingreso_id);
  const active = d.operacion === 'emergencia' && d.emergencia_activa === 'Sí';
  const special = d.operacion === 'salida' && present(d.tipo_salida) && d.tipo_salida !== 'Salida normal';
  return {...d,
    requiere_fotos: record?.vehicleInside || record?.data.asunto==='Movimiento de muebles' || d.tipo_salida==='Salida de muebles' || d.devolvio_tag==='Sí' || d.placas_salida ? 'Sí':'No',
    ordinario: active ? 'No' : 'Sí',
    necesita_destinos: (['entrada','llamada'].includes(d.operacion) || d.operacion === 'emergencia' && (!active || d.ubicacion_conocida === 'Sí') || d.operacion === 'objetos' && d.movimiento_objeto === 'Recibir en caseta' || special && d.ingreso_id === 'sin_ingreso') ? 'Sí' : 'No',
    necesita_identificacion: (d.operacion === 'entrada' || d.operacion === 'emergencia' && d.emergencia_activa === 'No') ? 'Sí' : 'No',
    necesita_autorizacion: (!active && ['entrada','llamada','emergencia'].includes(d.operacion) || special) ? 'Sí' : 'No',
    requiere_muebles: (d.operacion === 'salida' ? d.tipo_salida === 'Salida de muebles' : ['entrada','llamada'].includes(d.operacion) && d.asunto === 'Movimiento de muebles' && ['Salida','Entrada y salida'].includes(d.movimiento_muebles)) ? 'Sí' : 'No',
    tenia_tag: record && db.tags.some(t => t.entryId === record.id && t.status !== 'Devuelto') ? 'Sí' : 'No',
    vehiculo_dentro: record?.vehicleInside ? 'Sí' : 'No',
    nombres_dentro: record?.inside?.length ? 'Sí' : 'No',
    grupo_dentro: record?.grupoDentro && (peopleInGroup(record.grupoDentro) || record.grupoDentro.mascotas) ? 'Sí' : 'No'
  };
}
export function destLabel(x) {
  return [x.coto, x.tipo_destino === 'Domicilio' ? (houses[x.coto]?.find(h => h.value === x.domicilio)?.label || x.domicilio || 'Domicilio') : x.tipo_destino === 'Toda la calle'?x.calle+' · Toda la calle':x.tipo_destino, x.detalle_destino].filter(Boolean).join(' · ');
}
export function destinationKey(x) { return [x.coto, x.tipo_destino, x.tipo_destino === 'Domicilio' ? x.domicilio : x.tipo_destino === 'Toda la calle'?x.calle:(x.detalle_destino || '').trim().toLowerCase()].join('|'); }
export function authorizationValid(a, dest) {
  if (!a.alcance?.includes(dest.id) || a.resultado !== 'Autorizado' || a.verificado !== 'Sí' || !a.canal) return false;
  if (a.respaldo==='Respuesta de residente'){
    return a.simulation===false && !!a.solicitud_id && ['Aplicación','Web'].includes(a.canal) && dest.tipo_destino==='Domicilio';
  }
  if (a.respaldo === 'Respuesta del grupo') {
    if (a.canal !== 'WhatsApp' || !a.solicitud_id || !a.sourceGroupRef) return false;
  } else if (a.respaldo === 'Respuesta telefónica') {
    if (a.canal !== 'Llamada' || !a.solicitud_id || dest.tipo_destino !== 'Domicilio' || a.simulation !== false) return false;
  } else if (!a.autoriza_nombre) return false;
  if (['Todo este coto','Toda la calle'].includes(dest.tipo_destino) && a.respaldo !== 'Administración del coto') return false;
  if (a.respaldo === 'Administración del coto' && a.coto_admin !== dest.coto) return false;
  if (a.respaldo === 'Formato' && !(a.folio || a.documento)) return false;
  if (a.respaldo === 'Residente' && (dest.tipo_destino !== 'Domicilio' || !a.relacion_residente)) return false;
  if (a.respaldo === 'Titular de la vivienda' && (dest.tipo_destino !== 'Domicilio' || !a.relacion_titular || a.relacion_titular === 'Otro' && !a.relacion_otro)) return false;
  return true;
}
export function destinationState(dest, authorizations = []) {
  if (authorizations.some(a => authorizationValid(a, dest))) return 'Autorizado';
  if (authorizations.some(a => a.alcance?.includes(dest.id) && a.resultado === 'No autorizado')) return 'Denegado';
  return 'Pendiente';
}
export const phoneOnly = (d,dest) => d.operacion==='entrada' && ((!!d.personas?.[0]?.identificacion && d.personas[0].identificacion!=='INE') || d.personas?.some(p=>p.identificacion==='No presenta') || dest?.bloqueado===true || dest?.bloqueoServidor===true);
export const cannotLend = d => d.operacion==='entrada' && (d.personas?.[0]?.identificacion!=='INE' || d.personas[0].identificacion_verificada!=='Sí' || d.destinos?.some(x=>phoneOnly(d,x)));
export function allowedDestinations(d) { return (d.destinos || []).filter(x => destinationState(x, d.autorizaciones) === 'Autorizado' && (!phoneOnly(d,x) || d.autorizaciones.some(a=>a.canal==='Llamada' && authorizationValid(a,x)))); }
export function furnitureValid(d) {
  const origins = (d.destinos || []).filter(x => x.tipo_destino === 'Domicilio');
  return origins.length > 0 && origins.every(x => (d.documentos || []).some(f => f.alcance?.includes(x.id) && (f.folio || f.documento) && f.autoriza_nombre && f.descripcion && f.verificado === 'Sí'));
}
export const ruleOperators = {
  alcance_calle: d => !(d.destinos||[]).some(x=>x.tipo_destino==='Toda la calle') || streetWork(d),
  direcciones_validas: d => (d.destinos||[]).every(x=>cotOS.includes(x.coto) && (x.tipo_destino==='Domicilio'?houses[x.coto].some(h=>h.value===x.domicilio && (!x.calle||h.calle===x.calle)):x.tipo_destino==='Toda la calle'?streets[x.coto].includes(x.calle):true)),
  destinos_unicos: d => new Set((d.destinos || []).map(destinationKey)).size === (d.destinos || []).length,
  referencias_validas: (d, db) => (d.operacion !== 'salida' || d.ingreso_id === 'sin_ingreso' || db.entries.some(x => x.id === d.ingreso_id && stillInside(x))) && (d.operacion !== 'objetos' || receivesObject(d) || db.objects.some(x => x.id === d.objeto_id && x.status === 'En resguardo')),
  tag_disponible: (d, db) => d.entrega_tag !== 'Sí' || !cannotLend(d) && !!d.numero_tag && !!d.responsable_tag && !db.tags.some(t => t.number === d.numero_tag && t.status !== 'Devuelto'),
  identidad_verificada: d => !!d.personas?.length && d.personas.every(p => p.nombre && p.identificacion && (p.identificacion==='No presenta' ? !!p.excepcion_identificacion && allowedDestinations(d).length>0 && allowedDestinations(d).every(x=>phoneOnly(d,x)) : p.identificacion_verificada === 'Sí') && (d.tipo_persona !== 'Residente' || p.relacion_residente && p.residente_verificado === 'Sí')),
  alcance_autorizado: d => allowedDestinations(d).length > 0 && (allowedDestinations(d).length === (d.destinos || []).length || d.alcance_limitado === true),
  formatos_muebles: (d, db) => derived(d, db).requiere_muebles !== 'Sí' || furnitureValid(d),
  receptor_verificado: d => receivesObject(d) || d.receptor_verificado === 'Sí'
};
export function invalidateMovement(d) {
  for (const authorization of d.autorizaciones || []) {
    delete authorization.resultado;
    delete authorization.verificado;
  }
  for (const document of d.documentos || []) delete document.verificado;
  for (const request of d.solicitudes_whatsapp || []) {
    if (request.status === 'Cancelada' || request.status === 'Invalidada por cambios') continue;
    request.status = 'Invalidada por cambios';
    request.invalidated = now();
  }
  if (d.autorizaciones) d.autorizaciones = d.autorizaciones.filter(row => !row.solicitud_id);
  delete d.alcance_limitado;
  delete d.llamada_id;
}
export function invalidateDestination(d, id) {
  for (const list of ['autorizaciones','documentos']) for (const a of d[list] || []) {
    if (a.alcance?.includes(id)) { a.alcance = a.alcance.filter(v => v !== id); if(!a.alcance.length){delete a.verificado; delete a.resultado;} }
  }
  delete d.alcance_limitado;
}
export function recoverEntry(d, db, id) {
  delete d.fotos_salida;
  for (const k of ['destinos','personas','documentos','autorizaciones','placas','medio_ingreso','descripcion_vehiculo','asunto','tipo_persona']) delete d[k];
  const record = db.entries.find(x => x.id === id);
  if (record) for (const k of ['destinos','personas','documentos','autorizaciones','placas','medio_ingreso','descripcion_vehiculo','asunto','tipo_persona']) if (record.data[k] !== undefined) d[k] = clone(record.data[k]);
}
export const receivesObject = d => ['Recibir en caseta','Registrar objeto encontrado'].includes(d.movimiento_objeto);
export function recoverObject(d, db, id) {
  const o = db.objects.find(x => x.id === id);
  if (o) { d.objeto_recuperado=clone(o.data);d.destinos=clone(o.data.destinos || []); }
}
export function newDatabase() {
  const destination = {id:'demo-d1', coto:'Asturias',tipo_destino:'Domicilio',domicilio:'Asturias-12'};
  const data = {operacion:'entrada',tipo_persona:'Visita',asunto:'Visita personal',destinos:[destination],personas:[{id:'demo-p1',nombre:'Alex Ejemplo',identificacion:'INE',identificacion_verificada:'Sí'},{id:'demo-p2',nombre:'Sam Demostración',identificacion:'INE',identificacion_verificada:'Sí'}],medio_ingreso:'Automóvil',tiene_placas:'Sí',placas:'DEMO-001',descripcion_vehiculo:'Sedán azul ficticio',autorizaciones:[{id:'demo-a1',alcance:['demo-d1'],respaldo:'Residente',autoriza_nombre:'Residente Ejemplo',relacion_residente:'Ocupante de Casa 12',canal:'Presencial',verificado:'Sí',resultado:'Autorizado',hora:'2026-10-04T14:00:00Z'}],entrega_tag:'Sí',numero_tag:'T-01',responsable_tag:'demo-p1'};
  return {version:2,entries:[{id:'demo-entry',data,status:'Entrada registrada',inside:['demo-p1','demo-p2'],vehicleInside:true,allowed:['demo-d1'],created:'2026-10-04T14:00:00Z',vigilante:'Vigilante Demo'}],objects:[{id:'demo-object',status:'En resguardo',data:{tipo_objeto:'Paquete',descripcion_objeto:'Caja de libros de demostración',cantidad_objeto:1,referencia_objeto:'GUIA-DEMO-01',entrega_nombre:'Mensajero Demo',recibe_nombre:'Vigilante Demo',destinos:[clone(destination)]},created:'2026-10-04T15:00:00Z'}],tags:[{id:'demo-tag',entryId:'demo-entry',number:'T-01',responsible:'demo-p1',status:'Prestado'}],events:[],drafts:[],commits:{}};
}
export function commit(db, d, action, token) {
  if (db.commits[token]) return db.commits[token];
  const linkedCall=db.drafts.find(x=>x.id===d.llamada_id);
  if(action==='entrada' && linkedCall?.linkedEntryId)throw Error('Esta llamada ya se vinculó a un ingreso. Inicia una nueva verificación.');
  const time = now(), id = uid();
  let status;
  if (action === 'pendiente' || action === 'denegacion' || action === 'llamada') {
    status = action === 'denegacion' ? 'Denegado' : action === 'llamada' && allowedDestinations(d).length ? 'Autorizado' : 'Pendiente de autorización';
    db.drafts.push({id,data:clone(d),status,created:time,vigilante:d.vigilante || 'Vigilante Demo',kind:action});
  } else if (action === 'entrada') {
    if (!ruleOperators.alcance_autorizado(d)) throw Error('Se requiere autorización vigente para el alcance de la entrada.');
    if (d.operacion === 'entrada') {
      if (d.grupo_edicion) throw Error('Confirma el conteo del grupo antes de registrar la entrada.');
      const problem = groupProblem(d, false);
      if (problem) throw Error(problem);
    }
    if (!ruleOperators.tag_disponible(d,db)) throw Error('Tag ya prestado');
    status = 'Entrada registrada';
    const entry = {id,data:clone(d),status,inside:d.personas.map(p=>p.id),vehicleInside:['Moto','Automóvil','Vehículo de carga'].includes(d.medio_ingreso),allowed:allowedDestinations(d).map(x=>x.id),destinationStates:(d.destinos||[]).map(x=>({id:x.id,status:destinationState(x,d.autorizaciones),permitted:allowedDestinations(d).includes(x)})),created:time,vigilante:d.vigilante || 'Vigilante Demo'};
    if (d.operacion === 'entrada') entry.grupoDentro = clone(d.grupo);
    db.entries.push(entry);
    if(linkedCall){linkedCall.linkedEntryId=id;linkedCall.status='Entrada registrada';linkedCall.updated=time;}
    if (d.entrega_tag === 'Sí') db.tags.push({id:uid(),entryId:id,number:d.numero_tag,responsible:d.responsable_tag,status:'Prestado',kind:'Préstamo temporal',created:time});
  } else if (action === 'salida' || action === 'hechos') {
    const entry = db.entries.find(x=>x.id===d.ingreso_id);
    if (entry) {
      const outgoing = d.personas_salen || [];
      if (new Set(outgoing).size !== outgoing.length || outgoing.some(x=>!entry.inside.includes(x))) throw Error('Revisa las personas seleccionadas: deben estar dentro y contarse una sola vez.');
      if (entry.grupoDentro) {
        const remaining = entry.grupoDentro;
        if (d.grupo_salen || peopleInGroup(remaining) + remaining.mascotas > 0) {
          const problem = groupProblem(d, true, entry);
          if (problem) throw Error(problem);
          const count = peopleInGroup(d.grupo_salen);
          if (!count && !d.grupo_salen.mascotas && d.vehiculo_sale !== 'Sí') throw Error('Indica las personas, mascotas o el vehículo que salen.');
          entry.grupoDentro = Object.fromEntries(groupCategories.map(key => [key, remaining[key] - d.grupo_salen[key]]));
        }
      }
      entry.inside = entry.inside.filter(x=>!outgoing.includes(x));
      if(d.vehiculo_sale==='Sí') entry.vehicleInside=false;
      entry.status = stillInside(entry) ? 'Salida parcial' : 'Salida registrada';
      entry.updated=time;
      status=entry.status;
      for (const t of db.tags.filter(t=>t.entryId===entry.id && t.status!=='Devuelto')) {
        t.status=d.devolvio_tag==='Sí'?'Devuelto':(entry.grupoDentro ? peopleInGroup(entry.grupoDentro) : entry.inside.length)?'Prestado':'Por recuperar';t.updated=time;
      }
    } else status='Salida registrada';
    // Hechos físicos no autorizan el movimiento especial.
    if(action==='hechos') db.drafts.push({id:uid(),data:clone(d),status:'Pendiente de autorización',created:time,kind:'incidencia_hechos'});
  } else if (action === 'objeto') {
    status = receivesObject(d)?'En resguardo':d.movimiento_objeto==='Devolución'?'Devuelto':'Entregado';
    if(status==='En resguardo') db.objects.push({id,data:clone(d),status,created:time});
    else {
      const object=db.objects.find(x=>x.id===d.objeto_id && x.status==='En resguardo');
      if(!object) throw Error('Objeto ya entregado o inexistente');
      object.status=status;object.receiver=d.recibe_nombre;object.updated=time;object.receptor_verificado=d.receptor_verificado;
      if(d.foto_objeto)object.foto_entrega=clone(d.foto_objeto);
      if(d.referencia_entrega)object.referencia_entrega=d.referencia_entrega;
    }
  } else if(action==='emergencia') {
    status='Atención registrada';
    if(d.atencion_id) {
      const attention=db.events.find(e=>e.id===d.atencion_id && e.action==='emergencia');
      if(!attention)throw Error('Atención original no localizada');
      attention.data=clone(d);attention.updated=time;
      action='emergencia_actualizacion';
    }
  }
  else throw Error('Acción desconocida');
  const authorizations=(d.autorizaciones||[]).map(a=>{
    const summary={
      evidence:a.respaldo==='Formato'?{folio:a.folio,file:a.documento}:null,
      scope:a.alcance,channel:a.canal,result:a.resultado,verified:a.verificado==='Sí',time:a.hora
    };
    if(a.respaldo==='Respuesta del grupo')summary.sourceGroupRef=a.sourceGroupRef;
    else summary.person={
      name:a.autoriza_nombre,role:a.respaldo==='Formato'?'Emisor / firmante':a.respaldo,
      relationship:a.relacion_residente||a.relacion_titular
    };
    return summary;
  });
  const result={id,status,action,time,data:clone(d),vigilante:d.vigilante || 'Vigilante Demo',
    authorizationState:action==='hechos'?'Pendiente de autorización':undefined,authorizations};
  db.events.push(result); db.commits[token]=result;
  return result;
}

