import {fieldError} from './engine.js?v=caseta-turno-38';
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
  if(field.getAttribute('tipo')==='foto_entrada')return data.evidencias_bitacora?.some(item=>item.categoria==='foto_anuncio')?'Foto lista':'';
  if(field.getAttribute('name')==='grupo' && data.grupo_edicion)return '';
  const value=step.local[field.getAttribute('name')];
  if(field.getAttribute('name')==='descripcion_vehiculo')return [data.placas,value,data.ficha_vehiculo?.color,data.ficha_vehiculo?.fascia].filter(Boolean).join(' · ');
  if(field.getAttribute('tipo')==='fotos_salida')return value?.map(item=>item.categoria).join(', ')||'';
  if(!present(value) || fieldError(step))return '';
  if(typeof value==='object' && !Array.isArray(value)){
    if(field.getAttribute('tipo')==='captura')return value.revisado ? [value.nombre,value.identificacion,value.medio_ingreso].filter(Boolean).join(' · ') : '';
    if(Object.hasOwn(value,'adultos'))return groupLabel(value);
    return value.name||'Registrada';
  }
  const values=Array.isArray(value)?value:[value];
  const choices=field.hasAttribute('catalogo')?catalog(step):[];
  return values.map(v=>choices.find(option=>option.value===v)?.label||String(v)).join(', ');
}

export function stepsTrigger(steps,draft,catalog){
  const answers=steps.map(step=>answerFor(step,draft.data,catalog)).filter(value=>value!==null);
  const progress=Math.round(100*answers.filter(Boolean).length/Math.max(1,answers.length));
  return '<button type="button" style="--done:'+progress+'%" class="btn steps-trigger" data-act="steps" aria-haspopup="dialog">Pasos <small>'+answers.filter(Boolean).length+' / '+answers.length+'</small></button>';
}

export function stepsDialog(steps, draft, cursor, catalog){
  const dialog=document.createElement('dialog');
  dialog.className='steps-dialog';
  dialog.setAttribute('aria-labelledby','steps-title');
  const rows=steps.filter(step=>!step.summary).map(step=>{
    const value=answerFor(step,draft.data,catalog);
    const manager=step.manage && value===null;
    const label=step.manage?step.group.getAttribute('nombre'):step.field.getAttribute('etiqueta');
    const person=step.collection==='personas' && !step.manage?' · Persona '+(draft.data.personas.indexOf(step.local)+1):'';
    const status=manager?'Revisar':value?'✓ Contestada':step.field?.getAttribute('obligatorio')==='true' || step.manage?'Pendiente':'Opcional';
    return '<button type="button" class="answer-row" data-answer-key="'+escape(step.key)+'"'+(steps[cursor]===step?' aria-current="step"':'')+'><span><b>'+escape(label+person)+'</b>'+(value?'<small>'+escape(value)+'</small>':'')+'</span><span class="answer-mark">'+status+'</span></button>';
  });
  dialog.innerHTML='<header><h2 id="steps-title">Pasos</h2><button type="button" class="btn" data-close-steps>Cerrar</button></header><div class="answer-rows">'+rows.join('')+'</div><footer><button type="button" class="btn" data-answer-key="summary"'+(steps[cursor]?.summary?' aria-current="step"':'')+'>Resumen</button></footer>';
  return dialog;
}

export function answerBadge(step,data,catalog){
  const value=answerFor(step,data,catalog);
  if(value===null)return '';
  const optional=step.field?.getAttribute('obligatorio')!=='true' && !step.manage;
  return '<p class="question-state" data-answer-state role="status">'+(value?'✓ Contestada':optional?'Opcional':'Pendiente')+'</p>';
}
