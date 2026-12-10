const motorized = new Set(['Automóvil','Vehículo de carga','Moto']);
const plateKey = value => String(value || '').trim().toUpperCase();
export const isMotorized = medium => motorized.has(medium);
export const canPhotograph = d => d.operacion === 'entrada' && isMotorized(d.medio_ingreso);
export const canShareFront = d => canPhotograph(d) && d.tipo_persona === 'Visita';

export function syncVehicle(d) {
  const card = d.ficha_vehiculo;
  if (card && (!canPhotograph(d) || card.medio !== d.medio_ingreso ||
      (card.placas && plateKey(card.placas) !== plateKey(d.placas)))) {
    delete d.ficha_vehiculo;
  } else if (card) {
    card.placas = d.placas || '';
  }
  if (d.evidencias_bitacora?.some(item => item.origen === 'ficha_vehiculo')) {
    d.evidencias_bitacora = d.evidencias_bitacora.filter(item => item.origen !== 'ficha_vehiculo' ||
      (canShareFront(d) && item.id === d.ficha_vehiculo?.foto?.id));
  }
}

export function vehicleCard(d) {
  if (!canPhotograph(d)) throw Error('La ficha requiere un vehículo motorizado en la entrada.');
  syncVehicle(d);
  return d.ficha_vehiculo ||= {medio:d.medio_ingreso, placas:d.placas || ''};
}

export function shareFront(d) {
  const photo = d.ficha_vehiculo?.foto;
  if (!photo || !canShareFront(d)) throw Error('Revisa el vehículo y el perfil de publicación.');
  const media = (d.evidencias_bitacora || []).filter(item => item.categoria !== 'foto_anuncio');
  d.evidencias_bitacora = [...media, {...photo, categoria:'foto_anuncio', origen:'ficha_vehiculo'}];
}

function frontImage(card, escape) {
  return card?.foto?.id
    ? `<img class="vehicle-front-photo" data-vehicle-photo="${escape(card.foto.id)}" alt="Foto frontal del vehículo registrada en caseta">`
    : '';
}

export function normalizePlate(input) {
  const value=input.trim().replace(/\s+/g,' ').toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9 -]{0,28}[A-Z0-9]$/.test(value)) throw Error('Revisa las placas y usa letras, números, espacios o guiones.');
  return value;
}

export function acceptPlate(d, photoId, input) {
  const card=d.ficha_vehiculo;
  if (!canPhotograph(d) || !photoId || card?.foto?.id !== photoId) throw Error('Vuelve a revisar la foto frontal de este vehículo.');
  const value=normalizePlate(input);
  if (d.placas !== value) {
    for (const auth of d.autorizaciones||[]) {
      if (auth.solicitud_id || auth.verificado!=='Sí') continue;
      auth.verificado='No'; auth.resultado='Pendiente de verificar';
    }
    delete d.alcance_limitado;
  }
  card.placas=d.placas=value;
  d.tiene_placas='Sí';
  if(d.captura_inicial)d.captura_inicial.placas=value;
  delete d.motivo_sin_placas;
  return value;
}

export function editor(d, escape, compact=false) {
  if (!canPhotograph(d)) return '';
  const card = d.ficha_vehiculo || {};
  const shared = card.foto?.id && d.evidencias_bitacora?.some(item => item.id === card.foto.id && item.origen === 'ficha_vehiculo');
  const details=compact ? '' : `
    <label for="vehicle-color">Color (opcional)</label><input id="vehicle-color" maxlength="60" value="${escape(card.color)}" data-original="${escape(card.color)}">
    <label for="vehicle-marks">Señas del frente o la fascia (opcional)</label><input id="vehicle-marks" maxlength="180" value="${escape(card.fascia)}" data-original="${escape(card.fascia)}">`;
  return `<fieldset class="vehicle-card" data-vehicle-editor><legend>${compact ? 'Leer placas de la foto frontal' : 'Ficha interna del vehículo'}</legend>${details}
    ${frontImage(card,escape)}
    <div data-plate-review></div>
    <div class="photo-actions">
      <label class="btn photo-file">Elegir foto frontal<input type="file" data-vehicle-file accept="image/*"></label>
      <button class="btn" type="button" data-vehicle-camera>Fotografiar el frente</button>
      ${card.foto ? '<button class="btn" type="button" data-read-plate>Leer placas de esta foto</button>' : ''}
      ${card.foto ? '<button type="button" class="btn" data-vehicle-remove>Quitar foto frontal</button>' : ''}
      ${card.foto && canShareFront(d) ? `<button type="button" class="btn" data-use-vehicle-photo ${shared ? 'disabled' : ''}>${shared ? 'Foto elegida para el anuncio' : 'Usar foto del vehículo en el anuncio'}</button>` : ''}
    </div><p role="status" class="mini" data-vehicle-status></p></fieldset>`;
}

export function comparison(entry, escape) {
  if (!entry.vehicleInside) return '';
  const d=entry.data, card=d.ficha_vehiculo;
  const rows = [
    ['Medio', d.medio_ingreso], ['Placas', d.placas || d.motivo_sin_placas || 'Sin placas registradas'],
    ['Descripción', d.descripcion_vehiculo], ['Color', card?.color], ['Señas del frente', card?.fascia]
  ];
  return `<details class="vehicle-comparison" data-vehicle-compare="${escape(entry.id)}">
    <summary>Cotejar frente del vehículo</summary>${frontImage(card,escape) || '<p class="mini">Sin foto frontal registrada.</p>'}
    ${card?.foto?.id ? `<button type="button" class="btn" data-vehicle-zoom="${escape(entry.id)}">Ampliar foto frontal</button>` : ''}
    <dl>${rows.filter(([,value])=>value).map(([label,value])=>`<dt>${label}</dt><dd>${escape(value)}</dd>`).join('')}</dl></details>`;
}

export function openPhoto(host, entry, escape) {
  if (!entry?.vehicleInside || !entry.data.ficha_vehiculo?.foto?.id) return;
  const dialog = document.createElement('dialog');
  dialog.className='qr-reader vehicle-zoom';
  dialog.setAttribute('aria-labelledby','vehicle-photo-title');
  dialog.innerHTML=`<h2 id="vehicle-photo-title">Frente del vehículo</h2><p>${escape(entry.data.placas || 'Sin placas registradas')}</p>
    <div class="vehicle-zoom-region" tabindex="0" aria-label="Foto ampliada del frente">${frontImage(entry.data.ficha_vehiculo,escape)}</div>
    <div class="actions"><button class="btn" type="button" data-zoom-size aria-pressed="false">Ver tamaño original</button>
    <button class="btn primary" type="button" data-zoom-close>Cerrar</button></div>`;
  host.append(dialog);
  dialog.querySelector('[data-zoom-close]').onclick=()=>dialog.close();
  dialog.querySelector('[data-zoom-size]').onclick=event=>{
    const enlarged=dialog.classList.toggle('vehicle-actual-size');
    event.target.setAttribute('aria-pressed',String(enlarged));
    event.target.textContent=enlarged?'Ajustar a la pantalla':'Ver tamaño original';
  };
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  dialog.showModal();
  return dialog;
}
