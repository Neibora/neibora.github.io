import {uid,groupCategories,groupMax,groupLabel} from './model.js';
const icons={
 adultos:'M12 3a4 4 0 1 0 .01 0M4 21v-2a8 6 0 0 1 16 0v2',
 ninos:'M5 11a7 7 0 1 1 14 0v3a7 7 0 1 1-14 0zM12 4q-1 4 3 3M9 12h.1m5.9 0h.1M10 16q2 2 4 0',
 mascotas:'M5 7a2 2 0 1 0 .01 0M10 3a2 2 0 1 0 .01 0M16 4a2 2 0 1 0 .01 0M20 9a2 2 0 1 0 .01 0M5 18q0-3 5-7q2-2 4 0q6 5 4 9q-1 2-6 0q-7 3-7-2Z'
};
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="'+icons[k]+'"/></svg>';
export function counts(rows){
 return Object.fromEntries(groupCategories.map(k=>[k,rows.filter(r=>r.tipo===k).length]));
}
export function members(d){
 if(!d.integrantes){
   const remaining={...d.grupo};
   d.integrantes=(d.personas||[]).map(p=>{
     const tipo=remaining.adultos===0 && remaining.ninos>0?'ninos':'adultos';
     if(remaining[tipo])remaining[tipo]--;
     return {id:p.id,tipo};
   });
   for(const tipo of groupCategories)for(let i=0;i<Math.min(groupMax,remaining[tipo]);i++)d.integrantes.push({id:uid(),tipo});
 }
 return d.integrantes;
}
export function memberPanel(d,options,esc,camera,reading,types){
 const rows=members(d),totals=counts(rows),index={},labels=Object.fromEntries(options.map(o=>[o.value,o.label]));
 const file=(id,content,label)=>'<label class="btn photo-file">'+content+'<input type="file" accept="image/*" capture="environment" aria-label="'+esc(label)+'" data-member-photo="'+esc(id)+'"></label>';
 const buttons=options.map(o=>'<button type="button" class="btn" data-member-add="'+esc(o.value)+'">'+icon(o.value)+esc(o.label)+'</button>').join('');
 return '<div class="party"><div class="party-tools">'+buttons+file('new',camera+'Foto','Agregar con foto')+'</div><small aria-live="polite">'+esc(groupLabel(totals))+'</small>'+
 rows.map((r,i)=>{
   const p=d.personas.find(p=>p.id===r.id)||r;
   index[r.tipo]=(index[r.tipo]||0)+1;
   const title=labels[r.tipo]+' '+index[r.tipo];
   const desc=reading.has(r)?'Leyendo…':p.identificacion||r.estado||'';
   const identify=r.tipo==='mascotas'||p!==r?'':'<select aria-label="Identificación de '+esc(title)+'" data-member-id="'+esc(r.id)+'"><option value="">Identificación</option>'+types.map(o=>'<option '+(o.value===p.identificacion?'selected':'')+'>'+esc(o.label)+'</option>').join('')+'</select>';
   return '<div class="party-row"><div><small>'+esc(title)+' '+esc(identify && !reading.has(r)?r.estado||'':desc)+'</small>'+
   '<div contenteditable="plaintext-only" role="textbox" aria-label="Nombre de '+esc(title)+'" data-member-name="'+esc(r.id)+'">'+esc(p.nombre||'')+'</div>'+identify+'</div>'+
   file(r.id,(r.foto?'<img data-announcement-photo="'+esc(r.foto.id)+'" alt="">':camera)+'Foto','Foto de '+title)+
   (i?'<button type="button" class="btn danger" data-member-remove="'+esc(r.id)+'" aria-label="Quitar '+esc(title)+'">×</button>':'')+'</div>';
 }).join('')+'</div>';
}