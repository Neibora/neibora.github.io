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
		const trigger=root.querySelector('[data-grupo="personas"]');
		const vehicles=root.querySelector('[data-grupo="vehiculos"]');
		const tags=root.querySelector('[data-grupo="tags"]');
		if (!trigger || !vehicles || !tags) return;
		const groups=[trigger,vehicles,tags];
		const events=root.querySelector('[data-grupo="eventos"]');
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
			events?.replaceChildren();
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
		async function request(payload,readSignal,history=false) {
			if (!active()) throw Error('La sesión cambió.');
			if (!session.id_token) throw Error('Tu cuenta requiere iniciar sesión nuevamente.');
			const headers = {Username:identity,Authentication:session.id_token};
			if (payload) headers['Content-Type']='application/json';
			const response = await fetch(history?url+'?eventos=1':url, {method:payload?'POST':'GET',headers,cache:'no-store',redirect:'error',
				signal:AbortSignal.any([controller.signal,...(readSignal?[readSignal]:[]),AbortSignal.timeout(payload?120000:60000)]),
				body:payload ? JSON.stringify(payload) : undefined});
			if ([401,403].includes(response.status)) {
				events?.replaceChildren();
				throw Error('Tu cuenta no tiene acceso a esta operación.');
			}
			if (response.status===409) throw Error('Hay un cambio previo o un conflicto. Actualiza la ficha antes de continuar.');
			if (response.status===413) throw Error('El archivo excede el tamaño permitido.');
			if ([400,422].includes(response.status)) throw Error('Revisa los datos ingresados. El servidor rechazó la solicitud.');
			const result = await response.json();
			if (!response.ok || result.ok!==true || !active()) throw Error('No se pudo confirmar la operación.');
			return result;
		}
		const sources=['Hikvision','ZKTeco'];
		const eventTime=new Intl.DateTimeFormat('es-MX',{dateStyle:'medium',timeStyle:'medium',timeZone:'America/Mexico_City'});
		const localTime=value=>value && Number.isFinite(Date.parse(value))?eventTime.format(new Date(value)):'Sin fecha';
		const brand=value=>sources.find(name=>name.toLowerCase()===String(value).toLowerCase());
		function showEvents(result){
			const tools=element('div','','tools');
			tools.append(element('h2','Eventos de acceso'),button('Actualizar eventos',readEvents));
			const summary=element('div','','source-summary');
			const filters=element('div','','event-filters');
			const items=element('div','','event-list');
			items.setAttribute('aria-live','polite');
			const recent=result.eventos.filter(e=>brand(e.origen)).sort((a,b)=>Date.parse(b.fecha)-Date.parse(a.fecha)).slice(0,50);
			for(const name of sources){
				const source=result.fuentes.find(f=>brand(f.origen)===name);
				const card=element('div');
				card.append(element('strong',name),element('small',source?.mensaje||source?.estado||'Sin información del servidor'));
				if(source?.ultimaSincronizacion)card.append(element('small','Sincronización · '+localTime(source.ultimaSincronizacion)));
				summary.append(card);
			}
			function filter(name){
				for(const btn of filters.children)btn.setAttribute('aria-pressed',String(btn.dataset.source===name));
				items.replaceChildren();
				for(const e of recent){
					const origin=brand(e.origen);
					if(name!=='Todos' && name!==origin)continue;
					const row=element('article'), detail=element('div');
					detail.append(element('strong',origin),element('small',localTime(e.fecha)));
					row.append(detail,element('span',e.acceso||'Acceso'),element('strong',e.resultado||'Sin resultado'));
					items.append(row);
				}
				if(!items.children.length)items.append(element('p','No hay eventos que se puedan mostrar con este filtro y los vínculos verificados de la vivienda.'));
			}
			for(const name of ['Todos',...sources]){
				const btn=button(name,()=>filter(name));
				btn.dataset.source=name;
				filters.append(btn);
			}
			filter('Todos');
			events.replaceChildren(tools,summary,element('small','Hasta 50 eventos recientes de esta vivienda · Hora del centro de México'),filters,items);
		}
		let loadingEvents=false;
		async function readEvents(){
			if(loadingEvents||!active())return;
			loadingEvents=true;
			const read=new AbortController();
			const loader=homeSpinner('Consultando eventos…',()=>read.abort(),root);
			events.replaceChildren();
			try{
				const result=await request(null,read.signal,true);
				read.signal.throwIfAborted();
				if(neiboraUid(result)!==uuid || !Array.isArray(result.eventos) || !Array.isArray(result.fuentes))throw Error();
				showEvents(result);
			}catch(error){
				if(!active())return;
				const denied=error.message.startsWith('Tu cuenta');
				if(denied){
					data=null;
					for(const group of groups)group.replaceChildren(element('p',error.message,'notice error'));
				}
				events.replaceChildren(element('p',read.signal.aborted?'Consulta cancelada.':denied?error.message:'No fue posible consultar los eventos.','notice error'),button('Volver a consultar',readEvents));
			}finally{
				loader.remove();
				loadingEvents=false;
			}
		}
		if(events){
			root.querySelector('[data-tab="eventos"]')?.addEventListener('click',readEvents,{signal:controller.signal});
		}
		function validate(result){
			if (neiboraUid(result)!==uuid || !Array.isArray(result.personas) || !Array.isArray(result.tags) || !result.permisos) throw Error();
				for (const rows of [result.personas,result.tags,result.vehiculos??[]]) {
					if (rows.some(row=>!row.id) || new Set(rows.map(row=>String(row.id))).size!==rows.length) throw Error();
				}
		}
		async function load(info='',keep=false) {
			if (dialog.open) dialog.close();
			if(!keep)for (const group of groups) group.replaceChildren(element('p','Consultando la vivienda…'));
			const read=new AbortController();
			const loader=homeSpinner('Consultando la vivienda…',()=>read.abort(),root);
			try {
				const result = await request(null,read.signal);
				read.signal.throwIfAborted();
				validate(result);
				data=result;
				list(info);
			} catch (error) {
				if (!active()) return;
				if(keep && data && !error.message.startsWith('Tu cuenta')){
					data.tags=data.tags.map(t=>({...t,habilitado:null,permisosCanal:[],puedeCambiar:false,mensaje:''}));
					list(read.signal.aborted?'Consulta cancelada.':'No se pudo actualizar. Los estados de acceso quedaron sin confirmar.');
					return;
				}
				data=null;
				for(const group of groups) group.replaceChildren(element('p',[info,read.signal.aborted?'Consulta cancelada.':error.message.startsWith('Tu cuenta')?error.message:'No fue posible consultar la vivienda.'].filter(Boolean).join(' '),'notice error'),button('Volver a consultar',()=>load()));
			} finally { loader.remove(); }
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
		function editVehicle(vehicle) {
			const {form,footer}=editor(vehicle?'Editar vehículo':'Agregar vehículo','Guardar vehículo');
			const plates=field(form,'Placas','placas','text',vehicle?.placas);
			const description=field(form,'Características','caracteristicas','text',vehicle?.caracteristicas);
			plates.required=description.required=true;
			plates.minLength=2;
			plates.maxLength=16;
			description.maxLength=250;
			description.placeholder='Marca, modelo y color';
			form.append(footer);
			form.onsubmit=event=>{
				event.preventDefault();
				const placas=plates.value.trim().toUpperCase(), caracteristicas=description.value.trim();
				if (placas.length<2 || !caracteristicas) return message('Indica las placas y las características del vehículo.',true);
				submit({accion:'guardarVehiculo',placas,caracteristicas,...(vehicle?{id:vehicle.id,version:vehicle.version}:{})},'Vehículo guardado.');
			};
		}
		let roleNames;
		function rolesOf(person) {
			const roles=(person.roles??[person.tipo]).map(id=>id==='residente' && roleNames.ocupante?'ocupante':id);
			return Object.keys(roleNames).filter(id=>roles.includes(id));
		}
		function roleFields(parent,initial,enabled) {
			const group=element('fieldset','','home-roles');
			const grid=element('div','','role-grid');
			group.append(element('legend','Roles en el domicilio'),grid);
			const checks=Object.keys(roleNames).map(role=>{
				const label=element('label');
				const check=element('input');
				check.type='checkbox';
				check.value=role;
				check.checked=initial.includes(role);
				check.disabled=!enabled;
				label.append(check,roleNames[role]);
				grid.append(label);
				return check;
			});
			parent.append(group);
			return {group,selected:()=>checks.filter(c=>c.checked).map(c=>c.value)};
		}
		function edit(tipo,person) {
			const {form,footer}=editor(person?'Editar persona':'Agregar persona','Guardar datos');
			const canClassify=!person || (data.permisos.clasificar===true && person.puedeClasificar!==false && Array.isArray(data.rolesDisponibles));
			if(person?.esPropietario)form.append(element('small','Propietario · Solo consulta','owner'));
			const choices=roleFields(form,person?rolesOf(person):[tipo],canClassify);
			const name=field(form,'Nombre completo','nombre','text',person?.nombre);
			name.required=true;
			name.maxLength=100;
			field(form,'Teléfono','telefono','tel',person?.telefono).maxLength=25;
			field(form,'Correo electrónico','correo','email',person?.correo).maxLength=254;
			form.append(footer);
			name.focus();
			form.onsubmit=event=>{
				event.preventDefault();
				const values=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]));
				if (!values.nombre) return message('Escribe el nombre de la persona.',true);
				if(canClassify){
					values.roles=choices.selected();
					if(!values.roles.length && !person?.esPropietario)return message('Selecciona al menos un rol.',true);
					if(!person)tipo=values.roles.some(id=>['residente','ocupante','inquilino'].includes(id))?'residente':'contacto';
				}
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
		function expiresAt(tag){
			if(!tag.estadoPermisos || !tag.fechaPermisos)return null;
			const date=Date.parse(tag.fechaPermisos);
			return Number.isFinite(date)?date+15*60*1000:null;
		}
		function expired(tag){
			const end=expiresAt(tag);
			return /hist[oó]rico/i.test(tag.estadoPermisos||'') || (end!==null && end<=Date.now());
		}
		function changeTag(tag) {
			const verb=tag.habilitado?'Deshabilitar':'Habilitar';
			const {form,footer,save}=editor(verb+' tag vehicular',verb+' tag');
			if (tag.habilitado) save.className='danger';
			form.prepend(element('p',tag.etiqueta+' · '+trigger.dataset.direccion),
				element('p',tag.habilitado?'El vehículo perderá el acceso con este tag.':'Este tag permitirá el acceso vehicular.'));
			form.onsubmit=event=>{
				event.preventDefault();
				if(expired(tag))return message('La captura de permisos venció. Actualiza la ficha antes de continuar.',true);
				submit({accion:'tag',id:tag.id,version:tag.version,habilitado:!tag.habilitado},
					tag.habilitado?'ZKTeco confirmó la deshabilitación.':'ZKTeco confirmó la habilitación.');
			};
		}
		function list(info='') {
			const rights=data.permisos;
			roleNames=Array.isArray(data.rolesDisponibles)
				? Object.fromEntries(data.rolesDisponibles.filter(r=>r.id!=='propietario').map(r=>[r.id,r.nombre]))
				: {residente:'Residente',contacto:'Contacto'};
			for(const group of groups) {
				group.replaceChildren();
				if(info && group.dataset.grupo===document.documentElement.dataset.domicilioTab){
					const result=element('p',info,'notice');
					result.setAttribute('role','status');
					group.append(result);
				}
				const tools=element('div','','tools');
				tools.append(element('h2',group===tags?'Tags vehiculares':group===vehicles?'Vehículos autorizados':'Personas'));
				if (group===vehicles && rights.vehiculos===true && Array.isArray(data.vehiculos)) tools.append(button('Agregar vehículo',()=>editVehicle(),'primary'));
				else if (group!==tags && group!==vehicles && rights.alta===true) tools.append(button('Agregar persona',()=>edit(roleNames.ocupante?'ocupante':'residente'),'primary'));
				else tools.append(button('Actualizar',()=>load('',group===tags)));
				group.append(tools);
			}
			const counts=Object.entries(roleNames).map(([id,name])=>{
				const total=data.personas.filter(p=>rolesOf(p).includes(id)).length;
				return total?name+' ('+total+')':'';
			});
			trigger.append(element('p',['Personas ('+data.personas.length+')',...counts].filter(Boolean).join(' · '),'role-counts'));
			for (const person of data.personas) {
				const row=element('article','','person-row'), details=element('div');
				const initial=rolesOf(person);
				details.append(element('strong',person.nombre));
				if(person.esPropietario===true)details.append(element('small','Propietario · Solo consulta','owner'));
				if(person.relacion && !/^propietario$/i.test(person.relacion) && !initial.some(id=>[roleNames[id],id].some(name=>name.toLowerCase()===person.relacion.toLowerCase())))details.append(element('small',person.relacion));
				details.append(element('small',[person.telefono,person.correo].filter(Boolean).join(' · ')));
				if (person.fotoRegistrada===true) details.append(element('small','Foto registrada en Hikvision'));
				if (person.mensajeFoto) details.append(element('small',person.mensajeFoto));
				row.append(details);
				const enabled=rights.clasificar===true && person.puedeClasificar!==false;
				const {group,selected}=roleFields(row,initial,enabled);
				const actions=element('div','','person-actions');
				row.append(actions);
				if(enabled){
					const save=button('Guardar roles',()=>{
						const roles=selected();
						if((!roles.length&&!person.esPropietario)||busy)return;
						const {form,footer}=editor('Confirmar roles','Confirmar cambio');
						form.append(element('p',person.nombre+' · '+(roles.map(key=>roleNames[key]).join(', ')||'Solo propietario')),element('p','La propiedad, los permisos y los accesos se conservarán.'),footer);
						form.onsubmit=event=>{
							event.preventDefault();
							submit({accion:'clasificar',id:person.id,version:person.version,roles},'Roles actualizados.');
						};
					},'primary');
					const hint=element('small','Selecciona al menos un rol.');
					group.onchange=()=>{
						const roles=selected();
						save.hidden=(!roles.length&&!person.esPropietario)||roles.join()===initial.join();
						hint.hidden=!!roles.length||person.esPropietario===true;
					};
					save.hidden=hint.hidden=true;
					group.append(hint);
					actions.append(save);
				}
				if (rights.editar===true && person.puedeEditar!==false) actions.append(button('Editar',()=>edit(person.tipo,person)));
				if (rights.fotos===true && person.puedeFoto===true) actions.append(button('Subir foto',()=>upload(person)));
				else if (rights.vincularFoto===true && person.vinculoId) actions.append(button('Confirmar vínculo',()=>linkPhoto(person,true)));
				else if (rights.vincularFoto===true && person.puedePrepararFoto===true) actions.append(button('Vincular Hikvision',()=>linkPhoto(person,false)));
				trigger.append(row);
			}
			if (!data.vehiculos?.length) vehicles.append(element('p',Array.isArray(data.vehiculos)?'No hay vehículos registrados.':'Registro de vehículos no disponible.'));
			for (const vehicle of data.vehiculos??[]) {
				const row=element('article'), details=element('div');
				details.append(element('strong',vehicle.placas),element('small',vehicle.caracteristicas));
				row.append(details);
				if (rights.vehiculos===true) row.append(button('Editar vehículo',()=>editVehicle(vehicle)));
				vehicles.append(row);
			}
			renderTags();
		}
		let expiryTimer;
		controller.signal.addEventListener('abort',()=>clearTimeout(expiryTimer),{once:true});
		function renderTags(){
			clearTimeout(expiryTimer);
			const snapshot=data;
			const next=Math.min(...data.tags.filter(t=>!expired(t)).map(expiresAt).filter(Number.isFinite));
			if(Number.isFinite(next))expiryTimer=setTimeout(()=>{
				if(!active()||data!==snapshot||!tags.querySelector('.tools'))return;
				tags.replaceChildren(tags.querySelector('.tools'));
				renderTags();
			},Math.max(1,Math.min(900000,next-Date.now()+10)));
			const rights=data.permisos;
			const syncDate=value=>{
				const match=/^(\d{4})-(\d{2})-(\d{2})/.exec(value||'');
				return match?[match[3],match[2],match[1]].join('/'):null;
			};
			const columns=[
				['fechaInventario','Inventario','Sin fecha'],
				['fechaAsignacion','Asignación','Sin fecha acreditada'],
				['fechaPermisos','Captura de permisos','Sin datos confirmados']
			];
			const dates=tag=>columns.map(([key])=>{
				const value=key==='fechaPermisos'?(tag.fechaPermisos||tag.ultimoPermisoGuardado?.fechaCaptura||tag.fechaCapturaPermisos):tag[key];
				if(key==='fechaPermisos' && /T.*(?:Z|[+-]\d\d:\d\d)$/.test(value||'') && Number.isFinite(Date.parse(value)))return localTime(value);
				return syncDate(value);
			});
			const common=new Set(data.tags.map(t=>JSON.stringify(dates(t)))).size===1;
			if(common){
				const summary=element('div','','source-summary');
				dates(data.tags[0]).forEach((date,i)=>{
					const card=element('div');
					card.append(element('strong',columns[i][1]),element('small',date||columns[i][2]));
					summary.append(card);
				});
				tags.append(summary);
			}
			if(data.tags.some(expired))tags.append(element('p','Hay permisos sin una captura reciente. Pulsa Actualizar para consultar la última sincronización.','notice'));
			if(data.tags.some(t=>(t.estadoSincronizado??data.estadoSincronizado)==='incompleto')){
				tags.append(element('p','Sincronización incompleta de permisos. La asignación al domicilio no confirma la autorización de acceso.','notice'));
			}
			if (!data.tags.length) tags.append(element('p','No hay tags vinculados a esta vivienda.','tag-state'));
			for (const tag of data.tags) {
				const row=element('article'), details=element('div');
				const partial=[tag.estadoPermisos,tag.estadoSincronizado??data.estadoSincronizado].some(state=>/incomplet|parcial|desactualiz|caduc|vencid|expirad|obsolet|stale|partial/i.test(state||''));
				const channels=Array.isArray(tag.permisosCanal)?tag.permisosCanal:[];
				const valid=channels.every(c=>Number.isInteger(c?.canal) && c.canal>=1 && c.canal<=64) && new Set(channels.map(c=>c.canal)).size===channels.length;
				const confirmed=(!tag.estadoPermisos || (tag.estadoPermisos==='sincronizado' && expiresAt(tag)!==null)) && !expired(tag) && !partial && !tag.pendiente && data.estadoTagsPendiente!==true && valid;
				const known=confirmed && typeof tag.habilitado==='boolean' && channels.every(c=>typeof c.habilitado==='boolean');
				details.append(element('strong',tag.etiqueta));
				if(channels.length && valid){
					const list=element('ul','','tag-channels');
					list.setAttribute('aria-label','Permisos por canal');
					for(const channel of [...channels].sort((a,b)=>a.canal-b.canal)){
						const state=confirmed && typeof channel.habilitado==='boolean'?channel.habilitado:null;
						const assignment=confirmed && typeof channel.asignado==='boolean'?(channel.asignado?'Asignado':'Sin asignar'):'';
						const effective=state===null?'Sin confirmar':state?'Habilitado':'Deshabilitado';
						const text=assignment?assignment+' · '+effective:effective;
						list.append(element('li','Canal '+channel.canal+' · '+text,state===null?'unknown':state?'allowed':'denied'));
					}
					details.append(list);
					if(confirmed && tag.horarioRestringido===true)details.append(element('small','Sujeto a horario. El estado corresponde al momento de la sincronización.'));
				}else{
					details.append(element('small',known?(tag.habilitado?'Habilitado':'Deshabilitado'):'Sin estado sincronizado'));
				}
				const last=tag.ultimoPermisoGuardado;
				if(!confirmed && last?.origen==='ZKAccess' && Array.isArray(last.permisosCanal) && last.permisosCanal.length && Number.isFinite(Date.parse(last.fechaCaptura))){
					const history=element('details','','saved-permissions');
					const lines=last.permisosCanal.filter(c=>Number.isInteger(c?.canal)&&c.canal>=1&&c.canal<=64);
					if(lines.length && new Set(lines.map(c=>c.canal)).size===lines.length){
						history.open=true;
						history.append(element('summary','Último registro de ZKAccess · '+localTime(last.fechaCaptura)));
						for(const c of lines){
							const assignment=c.asignado===true?'asignado':c.asignado===false?'sin asignar':'asignación desconocida';
							const effective=c.habilitado===true?'habilitado':c.habilitado===false?'deshabilitado':'sin confirmar';
							history.append(element('small','Canal '+c.canal+' · '+assignment+' · '+effective));
						}
						history.append(element('small',(last.horarioRestringido?'Sujeto a horario. ':'')+'Dato histórico, sin vigencia confirmada.'));
						details.append(history);
					}
				}
				if(!common)dates(tag).forEach((date,i)=>details.append(element('small',columns[i][1]+' · '+(date||columns[i][2]))));
				if(tag.mensaje && !expired(tag) && data.estadoTagsPendiente!==true) details.append(element('small',tag.mensaje));
				row.append(details);
				if (known && tag.horarioRestringido!==true && rights.tags===true && tag.puedeCambiar===true) row.append(button(tag.habilitado?'Deshabilitar':'Habilitar',()=>changeTag(tag),tag.habilitado?'danger':'primary'));
				tags.append(row);
			}
		}
		load().then(()=>{
			if(events && data && document.documentElement.dataset.domicilioTab==='eventos')readEvents();
		});
		return clear;
	}
	let current,dispose;
	function sync() {
		const root=document.querySelector('#mis-viviendas .detalle-domicilio');
		const target=root?.querySelector('[data-grupo="personas"]');
		if (target===current) return;
		dispose?.();
		current=target;
		dispose=target && mount(root);
	}
	new MutationObserver(sync).observe(document.body,{childList:true,subtree:true});
	window.addEventListener('pageshow',()=>{current=null;sync();});
	sync();
})();
