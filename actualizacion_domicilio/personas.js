(() => {
	'use strict';
	const element = (tag, text = '', className = '') => {
		const node = document.createElement(tag);
		node.className = className;
		node.textContent = text;
		return node;
	};
	function button(text, click, style) {
		const node = element('button', text, style);
		node.type = 'button';
		node.onclick = click;
		return node;
	}
	function field(form, label, name, type, value = '') {
		const wrap = element('label', label);
		const input = element(type === 'select' ? 'select' : 'input');
		if (type !== 'select') input.type = type;
		input.name = name;
		input.value = value || '';
		wrap.append(input);
		form.append(wrap);
		return input;
	}
	async function photo(file) {
		if (!['image/jpeg','image/png'].includes(file.type) || file.size > 5*1024*1024) throw Error('Elige un JPG o PNG de hasta 5 MB.');
		const image = await createImageBitmap(file, {imageOrientation:'from-image'});
		try {
			const scale = Math.min(1, 960/Math.max(image.width,image.height));
			const canvas = document.createElement('canvas');
			canvas.width = Math.round(image.width*scale);
			canvas.height = Math.round(image.height*scale);
			const ctx = canvas.getContext('2d');
			ctx.fillStyle = 'white';
			ctx.fillRect(0,0,canvas.width,canvas.height);
			ctx.drawImage(image,0,0,canvas.width,canvas.height);
			return canvas.toDataURL('image/jpeg',0.9);
		} finally { image.close(); }
	}
	function mount(root) {
		const trigger=root.querySelector('[data-grupo="residentes"]');
		const contacts=root.querySelector('[data-grupo="contactos"]');
		const vehicles=root.querySelector('[data-grupo="vehiculos"]');
		if (!trigger || !contacts || !vehicles) return;
		const groups=[contacts,trigger,vehicles];
		const uuid = neiboraUid({uuid:trigger.dataset.vivienda});
		const session = xover.session;
		const identity = session.user_login;
		if (!uuid || !identity || identity==='guest' || session.status !== 'authorized') return;
		const url = 'https://api.neibora.com/access-control/portal/viviendas/' + uuid;
		const dialog = element('dialog','','home-panel no-print');
		const header = element('header'), title = element('div'), panel = element('section');
		const notice = element('p','','notice');
		notice.setAttribute('role','status');
		dialog.setAttribute('aria-label','Personas y accesos');
		title.append(element('h2','Personas y accesos'),element('small',trigger.dataset.direccion));
		header.append(title,button('Cerrar',()=>dialog.close()));
		dialog.append(header,panel);
		let data, busy = false;
		const controller = new AbortController();
		const active = () => !controller.signal.aborted && trigger.isConnected && trigger.dataset.vivienda.toLowerCase()===uuid &&
			xover.session.status === 'authorized' && xover.session.user_login === identity;
		const clear = () => {
			controller.abort();
			dialog.remove();
			dialog.replaceChildren();
			for (const group of groups) group.replaceChildren();
			data = null;
		};
		for (const name of ['logout','login','pagehide','hashchange']) window.addEventListener(name,clear,{signal:controller.signal});
		dialog.onclose = () => { if (!dialog.open) {dialog.remove(); panel.replaceChildren();} };
		dialog.oncancel = event => { if (busy) event.preventDefault(); };
		function message(text,error=false) {
			notice.classList.toggle('error',error);
			notice.textContent = text;
			if (text) dialog.scrollTop = 0;
		}
		async function request(payload) {
			if (!active()) throw Error('La sesión cambió.');
			if (!session.id_token) throw Error('Tu cuenta requiere iniciar sesión nuevamente.');
			const headers = {Username:identity,Authentication:session.id_token};
			if (payload) headers['Content-Type']='application/json';
			const response = await fetch(url, {method:payload?'POST':'GET',headers,cache:'no-store',redirect:'error',
				signal:AbortSignal.any([controller.signal,AbortSignal.timeout(payload?120000:25000)]),
				body:payload ? JSON.stringify(payload) : undefined});
			if ([401,403].includes(response.status)) throw Error('Tu cuenta no tiene acceso a esta operación.');
			if (response.status===409) throw Error('Hay un cambio previo o un conflicto. Actualiza la ficha antes de continuar.');
			if (response.status===413) throw Error('El archivo excede el tamaño permitido.');
			if ([400,422].includes(response.status)) throw Error('Revisa los datos ingresados. El servidor rechazó la solicitud.');
			const result = await response.json();
			if (!response.ok || result.ok!==true || !active()) throw Error('No se pudo confirmar la operación.');
			return result;
		}
		async function load(info='') {
			if (dialog.open) dialog.close();
			for (const group of groups) group.replaceChildren(element('p','Consultando la vivienda…'));
			try {
				const result = await request();
				if (neiboraUid(result)!==uuid || !Array.isArray(result.personas) || !Array.isArray(result.tags) || !result.permisos) throw Error();
				for (const rows of [result.personas,result.tags]) {
					if (rows.some(row=>!row.id) || new Set(rows.map(row=>String(row.id))).size!==rows.length) throw Error();
				}
				data=result;
				list(info);
			} catch (error) {
				if (!active()) return;
				for(const group of groups) group.replaceChildren(element('p',[info,error.message.startsWith('Tu cuenta')?error.message:'No fue posible consultar la vivienda.'].filter(Boolean).join(' '),'notice error'),button('Volver a consultar',()=>load()));
			}
		}
		async function submit(payload,success) {
			if (busy || !active()) return;
			busy=true;
			dialog.querySelectorAll('button,input,select').forEach(node=>node.disabled=true);
			message('Esperando confirmación…');
			try {
				const result=await request({...payload,solicitudId:crypto.randomUUID()});
				const pending=result.pendiente===true || (['foto','tag'].includes(payload.accion) && result.verificado!==true);
				await load(pending?'Solicitud recibida. El dispositivo aún no confirmó el cambio.':success);
			} catch (error) {
				if (!active()) return;
				if (error.message.startsWith('Tu cuenta')) {
					data=null;
					dialog.close();
					for (const group of groups) group.replaceChildren(element('p',error.message,'notice error'));
					return;
				}
				if (/^(Revisa los datos|El archivo)/.test(error.message)){
					dialog.querySelectorAll('button,input,select').forEach(node=>node.disabled=false);
					message(error.message,true);
					return;
				}
				panel.replaceChildren(notice,button('Actualizar ficha',()=>load()));
				message(/^(Tu cuenta|Hay un cambio)/.test(error.message)?error.message:'No se pudo confirmar el resultado. Consulta la ficha antes de repetir la operación.',true);
			} finally {
				busy=false;
				header.querySelector('button').disabled=false;
			}
		}
		function editor(heading,action) {
			const form=element('form');
			const footer=element('footer');
			const save=element('button',action,'primary');
			save.type='submit';
			footer.append(button('Volver',()=>dialog.close()),save);
			form.append(footer);
			panel.replaceChildren(notice,element('h3',heading),form);
			message('');
			document.body.append(dialog);
			dialog.showModal();
			dialog.scrollTop=0;
			return {form,footer,save};
		}
		function edit(tipo,person) {
			const {form,footer}=editor((person?'Editar ':'Agregar ')+tipo,'Guardar datos');
			const name=field(form,'Nombre completo','nombre','text',person?.nombre);
			name.required=true;
			name.maxLength=100;
			field(form,'Relación con el domicilio','relacion','text',person?.relacion).maxLength=80;
			field(form,'Teléfono','telefono','tel',person?.telefono).maxLength=25;
			field(form,'Correo electrónico','correo','email',person?.correo).maxLength=254;
			form.append(footer);
			name.focus();
			form.onsubmit=event=>{
				event.preventDefault();
				const values=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]));
				if (!values.nombre) return message('Escribe el nombre de la persona.',true);
				submit({accion:'guardar',tipo,...values,...(person?{id:person.id,version:person.version}:{})},'Datos guardados.');
			};
		}
		function upload(person) {
			const {form,footer,save}=editor('Foto de '+person.nombre,'Enviar a Hikvision');
			form.append(element('p','Elige una foto frontal y nítida de esta persona. Se enviará al lector de la vivienda.'));
			const file=field(form,'Fotografía JPG o PNG de hasta 5 MB','foto','file');
			file.accept='image/jpeg,image/png';
			file.required=true;
			const preview=element('img');
			preview.alt='Foto seleccionada';
			preview.hidden=true;
			const consent=element('input');
			consent.type='checkbox';
			consent.required=true;
			consent.onchange=()=>{save.disabled=!jpeg || !consent.checked;};
			const label=element('label');
			label.append(consent,' Confirmo que cuento con autorización para registrar esta fotografía para acceso facial.');
			form.append(preview,label,footer);
			save.disabled=true;
			let jpeg;
			file.onchange=async()=>{
				const current=file.files[0];
				preview.hidden=save.disabled=true;
				consent.checked=false;
				jpeg=null;
				message('');
				if (!current) return;
				try {
					const value=await photo(current);
					if (!form.isConnected || current!==file.files[0]) return;
					preview.src=jpeg=value;
					preview.hidden=false;
					save.disabled=!consent.checked;
				} catch {
					if (form.isConnected && current===file.files[0]) message('No se pudo leer la foto. Selecciona un JPG o PNG de hasta 5 MB.',true);
				}
			};
			form.onsubmit=event=>{
				event.preventDefault();
				if (jpeg && consent.checked) submit({accion:'foto',id:person.id,version:person.version,consentimiento:true,foto:jpeg},'Foto confirmada por Hikvision.');
			};
		}
		function linkPhoto(person,confirm) {
			const {form,footer,save}=editor((confirm?'Confirmar vínculo de ':'Verificar tarjeta de ')+person.nombre,
				confirm?'Vincular con Hikvision':'Comprobar tarjeta');
			form.autocomplete='off';
			let card;
			if (confirm) {
				form.append(element('p','Confirma que el registro verificado corresponde a esta persona. Después podrás subir la foto por separado.'));
				const expires=new Date(person.vinculoVence);
				if (Number.isFinite(+expires)) form.append(element('small','La propuesta vence el '+expires.toLocaleString('es-MX')));
			} else {
				form.append(element('p','Usa la tarjeta física del lector peatonal. No se admiten códigos QR ni tags vehiculares.'));
				card=field(form,'Número de tarjeta física','tarjeta','text');
				card.required=true;
				card.inputMode='numeric';
				card.pattern='[0-9]+';
				card.autocomplete='off';
			}
			const label=element('label'),check=element('input');
			check.type='checkbox';
			check.required=true;
			save.disabled=true;
			check.onchange=()=>save.disabled=!check.checked;
			label.append(check,' Verifiqué presencialmente la identidad de la persona y su tarjeta.');
			form.append(label,footer);
			form.onsubmit=event=>{
				event.preventDefault();
				if(!check.checked) return;
				submit({id:person.id,version:person.version,verificadoPresencialmente:true,...(confirm?
					{accion:'vincularFoto',vinculoId:person.vinculoId}:{accion:'prepararFoto',tarjeta:card.value.trim()})},
					confirm?'Vínculo confirmado. Ya puedes consultar la disponibilidad de la foto.':'Tarjeta comprobada. Revisa y confirma el vínculo.');
			};
		}
		function changeTag(tag) {
			const verb=tag.habilitado?'Deshabilitar':'Habilitar';
			const {form,footer,save}=editor(verb+' tag vehicular',verb+' tag');
			if (tag.habilitado) save.className='danger';
			form.prepend(element('p',tag.etiqueta+' · '+trigger.dataset.direccion),
				element('p',tag.habilitado?'El vehículo perderá el acceso con este tag.':'Este tag permitirá el acceso vehicular.'));
			form.onsubmit=event=>{
				event.preventDefault();
				submit({accion:'tag',id:tag.id,version:tag.version,habilitado:!tag.habilitado},
					tag.habilitado?'ZKTeco confirmó la deshabilitación.':'ZKTeco confirmó la habilitación.');
			};
		}
		function list(info='') {
			const rights=data.permisos;
			for(const group of groups) {
				group.replaceChildren();
				if(info && group.dataset.grupo===document.documentElement.dataset.domicilioTab){
					const result=element('p',info,'notice');
					result.setAttribute('role','status');
					group.append(result);
				}
				const tools=element('div','','tools');
				const tipo=group===trigger?'residente':'contacto';
				tools.append(element('h2',group===vehicles?'Tags vehiculares':group===trigger?'Residentes':'Otros contactos'));
				if (group!==vehicles && rights.alta===true) tools.append(button('Agregar '+tipo,()=>edit(tipo),'primary'));
				else tools.append(button('Actualizar',()=>load()));
				group.append(tools);
				if (group!==vehicles && !data.personas.some(p=>p.tipo===tipo)) group.append(element('p','Sin registros en esta sección.'));
			}
			for (const person of data.personas) {
				if (!['residente','contacto'].includes(person.tipo)) continue;
				const row=element('article'), details=element('div');
				details.append(element('strong',person.nombre),element('small',[person.tipo==='residente'?'Residente':'Contacto',person.relacion].filter(Boolean).join(' · ')),
					element('small',[person.telefono,person.correo].filter(Boolean).join(' · ')));
				if (person.fotoRegistrada===true) details.append(element('small','Foto registrada en Hikvision'));
				if (person.mensajeFoto) details.append(element('small',person.mensajeFoto));
				row.append(details);
				if (rights.editar===true && person.puedeEditar!==false) row.append(button('Editar',()=>edit(person.tipo,person)));
				if (rights.fotos===true && person.puedeFoto===true) row.append(button('Subir foto',()=>upload(person)));
				else if (rights.vincularFoto===true && person.vinculoId) row.append(button('Confirmar vínculo',()=>linkPhoto(person,true)));
				else if (rights.vincularFoto===true && person.puedePrepararFoto===true) row.append(button('Vincular Hikvision',()=>linkPhoto(person,false)));
				(person.tipo==='residente'?trigger:contacts).append(row);
			}
			if (!data.tags.length) vehicles.append(element('p','No hay tags vinculados a esta vivienda.'));
			for (const tag of data.tags) {
				const row=element('article'), details=element('div');
				const known=typeof tag.habilitado==='boolean' && !tag.pendiente;
				details.append(element('strong',tag.etiqueta),element('small',known?(tag.habilitado?'Habilitado':'Deshabilitado'):'Sin confirmación del controlador'));
				if(tag.mensaje) details.append(element('small',tag.mensaje));
				row.append(details);
				if (known && rights.tags===true && tag.puedeCambiar===true) row.append(button(tag.habilitado?'Deshabilitar':'Habilitar',()=>changeTag(tag),tag.habilitado?'danger':'primary'));
				vehicles.append(row);
			}
		}
		load();
		return clear;
	}
	let current,dispose;
	function sync() {
		const root=document.querySelector('#mis-viviendas .detalle-domicilio');
		const target=root?.querySelector('[data-grupo="residentes"]');
		if (target===current) return;
		dispose?.();
		current=target;
		dispose=target && mount(root);
	}
	new MutationObserver(sync).observe(document.body,{childList:true,subtree:true});
	window.addEventListener('pageshow',()=>{current=null;sync();});
	sync();
})();
