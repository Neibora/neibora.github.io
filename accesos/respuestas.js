import {fieldError} from './engine.js';
import {destLabel, groupLabel, present} from './model.js';

const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function answerFor(step, data, catalog) {
  if(step.manage){
    const rows=data[step.collection]||[];
    if(step.collection==='destinos')return data.destinos_confirmados && rows.length ? rows.map(destLabel).join(', ') : '';
    // Individual fields in repeated records appear separately.
    return null;
  }
  const field=step.field;
  if(!field)return null;
  if(field.getAttribute('name')==='grupo' && data.grupo_edicion)return '';
  const value=step.local[field.getAttribute('name')];
  if(!present(value) || fieldError(step))return '';
  if(typeof value==='object' && !Array.isArray(value)){
    if(field.getAttribute('tipo')==='captura')return value.revisado ? value.nombre : '';
    if(Object.hasOwn(value,'adultos'))return groupLabel(value);
    return value.name||'Registrada';
  }
  const values=Array.isArray(value)?value:[value];
  const choices=field.hasAttribute('catalogo')?catalog(step):[];
  return values.map(v=>choices.find(option=>option.value===v)?.label||String(v)).join(', ');
}

export function answerOverview(steps, draft, cursor, catalog) {
  const items=[];
  for(const step of steps){
    const value=answerFor(step,draft.data,catalog);
    if(value===null)continue;
    const label=step.manage?'Destinos':step.field.getAttribute('etiqueta');
    const person=step.collection==='personas' ? ' · Persona '+(draft.data.personas.indexOf(step.local)+1) : '';
    items.push({key:step.key,label:label+person,value,optional:!step.manage && step.field.getAttribute('obligatorio')!=='true'});
  }
  const answered=items.filter(item=>item.value);
  const last=draft.changes.findLast(change=>answered.some(item=>item.key===change.key));
  const recent=last && answered.find(item=>item.key===last.key);
  const active=steps[cursor]?.key;
  const rows=items.map(item=>{
    const status=item.value?'✓ Contestada':item.optional?'Opcional':'Pendiente';
    return '<button type="button" class="answer-row" data-answer-key="'+escape(item.key)+'"'+(active===item.key?' aria-current="step"':'')+'><span><b>'+escape(item.label)+'</b>'+(item.value?'<small>'+escape(item.value)+'</small>':'')+'</span><span class="answer-mark">'+status+'</span></button>';
  }).join('');
  return '<details class="answers-overview"><summary><span>Respuestas</span><b>'+answered.length+' / '+items.length+' contestadas</b></summary><div class="answer-rows">'+rows+'</div></details>'+
    (recent && recent.key!==active?'<div class="last-answer"><span aria-hidden="true">✓</span> '+escape(recent.label)+' · <b>'+escape(recent.value)+'</b></div>':'');
}

export function answerBadge(step,data,catalog){
  const value=answerFor(step,data,catalog);
  if(value===null)return '';
  const optional=step.field?.getAttribute('obligatorio')!=='true' && !step.manage;
  return '<p class="question-state" data-answer-state role="status">'+(value?'✓ Contestada':optional?'Opcional':'Pendiente')+'</p>';
}
