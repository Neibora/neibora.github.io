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
	// Leer las dimensiones antes de decodificar y conservar los bytes originales.
	function photoDimensions(bytes,mime){
		const view=new DataView(bytes);
		if(mime==='image/png'&&view.getUint32(0)===0x89504e47&&view.getUint32(4)===0x0d0a1a0a&&view.getUint32(12)===0x49484452)
			return [view.getUint32(16),view.getUint32(20)];
		if(mime==='image/jpeg'&&view.getUint16(0)===0xffd8){
			let i=2;
			while(i+8<view.byteLength&&view.getUint8(i)===255){
				while(i<view.byteLength&&view.getUint8(i)===255)i++;
				const marker=view.getUint8(i++);
				if(marker===0xda||marker===0xd9)break;
				const length=view.getUint16(i);
				if(length<2||i+length>view.byteLength)break;
				if(marker>=0xc0&&marker<=0xcf&&![0xc4,0xc8,0xcc].includes(marker)&&length>=8)
					return [view.getUint16(i+5),view.getUint16(i+3)];
				i+=length;
			}
		}
		throw Error('No se pudo leer la foto. Verifica el formato JPG o PNG.');
	}
	async function photo(file){
		if(!['image/jpeg','image/png'].includes(file.type)||!file.size||file.size>1500000)throw Error('Elige un JPG o PNG de hasta 1.5 MB.');
		const [width,height]=photoDimensions(await file.arrayBuffer(),file.type);
		if(Math.min(width,height)<80||width*height>16000000)
			throw Error('La foto requiere al menos 80 píxeles por lado y un máximo de 16 megapíxeles.');
		const bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});
		bitmap.close();
		return new Promise((resolve,reject)=>{
			const reader=new FileReader();
			reader.onload=()=>resolve(reader.result);
			reader.onerror=reader.onabort=()=>reject(Error('No se pudo leer la foto.'));
			reader.readAsDataURL(file);
		});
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
		let data, busy = false, loadingHome=false;
		const controller = new AbortController();
		const active = () => !controller.signal.aborted && trigger.isConnected && trigger.dataset.vivienda.toLowerCase()===uuid &&
			xover.session.status === 'authorized' && xover.session.user_login === identity;
		const context={projection,root,uuid,active,signal:controller.signal,element,button,field,home:()=>data,changed:updateAccessActions,refreshWarnings,locked,canPhoto,
			openMethods:person=>edit(person.tipo,person,data.permisos.editar!==true||person.puedeEditar===false,false,2),
			canOpenFiscal:id=>!!fiscalPerson(id),
			openFiscal:id=>{
				if(!active()||busy||dialog.open)return false;
				const person=fiscalPerson(id);
				if(!person)return false;
				edit(person.tipo,person,data.permisos.editar!==true||person.puedeEditar===false,false,4);
				return true;
			},
			openPhoto:person=>edit(person?.tipo||'ocupante',person,!!person&&(data.permisos.editar!==true||person.puedeEditar===false)),
			fetchHome:(params,signal,payload,method)=>{
				if(!active()||!session.id_token)throw Error('401');
				const headers={Username:identity,Authentication:session.id_token};
				if(payload)headers['Content-Type']='application/json';
				return fetch(params?url+'?'+new URLSearchParams(params):url,{headers,method:method||(payload?'POST':'GET'),body:payload?JSON.stringify(payload):undefined,
					cache:'no-store',redirect:'error',signal:AbortSignal.any([controller.signal,signal,AbortSignal.timeout(30000)])}).then(response=>{
					if(response.status===401 && active())window.portalUidLogin?.expired();
					return response;
				});
			}
		};
		const addressEditor=window.homeAddress?.(context);
		const fiscal=window.homeFiscal(context);
		const schedules=window.homeSchedules(context);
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
			if(response.status===401 && active())window.portalUidLogin?.expired();
			if ([401,403].includes(response.status)) {
				events?.replaceChildren();
				fiscal?.reset();
				schedules?.reset();
				throw Error('Tu cuenta no tiene acceso a esta operación.');
			}
			if (response.status===409) throw Error('Hay un cambio previo o un conflicto. Actualiza la ficha antes de continuar.');
			if (response.status===413) throw Error('El archivo excede el tamaño permitido.');
			if ([400,422].includes(response.status)) throw Error(payload?.foto?'Revisa los datos y la foto. Usa un JPG o PNG válido, sin animación, de hasta 1.5 MB y 16 MP, con al menos 80 px por lado.':'Revisa los datos ingresados. El servidor rechazó la solicitud.');
			const result = await response.json();
			if (!response.ok || result.ok!==true || !active()) throw Error('No se pudo confirmar la operación.');
			return result;
		}
		const eventTime=new Intl.DateTimeFormat('es-MX',{dateStyle:'medium',timeStyle:'medium',timeZone:'America/Mexico_City'});
		const localTime=value=>value && Number.isFinite(Date.parse(value))?eventTime.format(new Date(value)):'Sin fecha';
		const accessDate=new Intl.DateTimeFormat('es-MX',{day:'2-digit',month:'short',year:'numeric',timeZone:'America/Mexico_City'});
		const accessClock=new Intl.DateTimeFormat('es-MX',{hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23',timeZone:'America/Mexico_City'});
		function showEvents(result){
			const tools=element('div','','tools');
			tools.append(element('h2','Historial de accesos'),button('Actualizar',readEvents));
			const recent=result.eventos.filter(e=>typeof e?.fecha==='string'&&Number.isFinite(Date.parse(e.fecha)))
				.sort((a,b)=>Date.parse(b.fecha)-Date.parse(a.fecha)).slice(0,50);
			const items=element('div','','event-list');
			items.setAttribute('aria-live','polite');
			events.replaceChildren(tools,items);
			if(!recent.length){
				items.append(element('p','Sin accesos registrados.'));
				return;
			}
			const table=element('table');
			table.setAttribute('aria-label','Historial de accesos');
			const headings=table.createTHead().insertRow();
			for(const text of ['Acceso','Lugar','Fecha','Hora']){
				const th=element('th',text);
				th.scope='col';
				headings.append(th);
			}
			const body=table.createTBody();
			for(const e of recent){
				const row=body.insertRow();
				const when=new Date(e.fecha);
				const result=String(e.resultado||'').trim().toLowerCase();
				const allowed=['aceptado','permitido','autorizado','concedido'].includes(result);
				const denied=['denegado','rechazado','no autorizado'].includes(result);
				const state=element('span',allowed?'Permitido':denied?'Denegado':result==='registrado'?'Registrado':'Sin confirmar',allowed?'allowed':denied?'denied':'');
				row.insertCell().append(state);
				row.insertCell().textContent=typeof e.lugar==='string'&&e.lugar.trim()?e.lugar.trim():'Lugar sin identificar';
				row.insertCell().textContent=accessDate.format(when);
				row.insertCell().textContent=accessClock.format(when);
			}
			items.append(table);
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
				if(neiboraUid(result)!==uuid || !Array.isArray(result.eventos))throw Error();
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
		async function load(info='',keep=false,checkResult=null,initial=false) {
			loadingHome=true;
			if (dialog.open) dialog.close();
			if(!keep)for (const group of groups) group.replaceChildren(element('p','Consultando la vivienda…'));
			const read=new AbortController();
			const loader=homeSpinner('Consultando la vivienda…',()=>read.abort(),root);
			try {
				const address=addressEditor?.load(read.signal,loader);
				// La ficha inicial queda disponible aunque el inventario siga en curso.
				if(initial && address && (document.documentElement.dataset.domicilioTab||'domicilio')==='domicilio'){
					address.then(()=>loader.remove(),()=>loader.remove());
				}
				const [result] = await Promise.all([request(null,read.signal),address]);
				read.signal.throwIfAborted();
				validate(result);
				const refreshFiscal=!data || JSON.stringify(result.permisos)!==JSON.stringify(data.permisos);
				schedules?.reset();
				data=result;
				list(checkResult?checkResult(result):info);
				if(refreshFiscal || info==='Datos guardados.')fiscal?.load();
				schedules?.load();
			} catch (error) {
				if (!active()) return;
				if(keep && data && !error.message.startsWith('Tu cuenta')){
					data.cobranza=null;data.tags=data.tags.map(t=>({...t,habilitado:null,estadoBD:null,permisosCanal:[],puedeCambiar:false,mensaje:''}));
					list(read.signal.aborted?'Consulta cancelada.':'No se pudo actualizar. Los estados de acceso quedaron sin confirmar.');
					return;
				}
				data=null;
				fiscal?.reset();
				schedules?.reset();
				for(const group of groups) group.replaceChildren(element('p',[info,read.signal.aborted?'Consulta cancelada.':error.message.startsWith('Tu cuenta')?error.message:'No fue posible consultar la vivienda.'].filter(Boolean).join(' '),'notice error'),button('Volver a consultar',()=>load()));
			} finally { loadingHome=false; loader.remove(); }
		}
		async function submit(payload,success) {
			if (busy || !active()) return;
			busy=true;
			const enabled=[...dialog.querySelectorAll('button:enabled,input:enabled,select:enabled')];
			enabled.forEach(node=>node.disabled=true);
			message('Esperando confirmación…');
			try {
				const result=await request({...payload,solicitudId:crypto.randomUUID()});
				if(['guardarGraciaSimulacion','generarCodigoSimulacion','revocarCodigoSimulacion'].includes(payload.accion)&&(result.simulacion!==true||neiboraUid(result)!==uuid||result.cobranza?.simulacion!==true||payload.accion==='guardarGraciaSimulacion'&&result.cobranza.graciaHasta!==payload.graciaHasta))throw Error();
				const pending=result.pendiente===true||['pendiente_envio','pendiente_vinculo'].includes(result.estadoFoto);
				const enrollment=payload.enviarAlLector||payload.accion==='reanudarAltaFacial';
				await load(result.guardado===false||enrollment&&result.guardado!==true?'No se confirmó el guardado.':pending||enrollment&&result.verificado!==true?'Solicitud recibida.':success);
			} catch (error) {
				if (!active()) return;
				if (error.message.startsWith('Tu cuenta')) {
					data=null;
					dialog.close();
					for (const group of groups) group.replaceChildren(element('p',error.message,'notice error'));
					return;
				}
				if(payload.accion==='asignarTag' && /^(Revisa los datos|Hay un cambio)/.test(error.message)){
					assignTag();
					message('No se pudo asignar la tag. Verifica que el número exista en el inventario y esté disponible.',true);
					return;
				}
				if (/^(Revisa los datos|El archivo)/.test(error.message)){
					enabled.forEach(node=>node.disabled=false);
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
			header.classList.remove('person-heading');
			warningPerson=null;
			warnings.remove();
			title.firstElementChild.textContent='Personas y accesos';
			const form=element('form');
			const footer=element('footer');
			const save=element('button',action,'primary');
			save.type='submit';
			footer.append(button('Volver',()=>dialog.close()),save);
			form.append(footer);
			panel.replaceChildren(notice,element('h3',heading),form);
			message('');
			if(!dialog.isConnected)document.body.append(dialog);
			if(!dialog.open)dialog.showModal();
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
  function showsOwner(person){
   return Array.isArray(person.roles)&&'rolPadron' in person?person.roles.includes('propietario'):person.esPropietario===true;
  }
  function canClassifyPerson(person){
   const rights=data.permisos;
   return !locked(person,'roles')&&rights.clasificar===true&&person.puedeClasificar!==false&&Array.isArray(data.rolesDisponibles)&&
    (rights.administrador===true||(!person.esPropietario&&!person.roles?.includes('propietario')));
  }
		function canOpenPerson(person){
			const rights=data.permisos;
			return rights.editar||rights.clasificar||rights.fotos||rights.vincularFoto||eligibleForDeparture(person);
		}
		function fiscalPerson(id){
			return data?.personas.find(p=>String(p.id)===id&&canOpenPerson(p));
		}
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
				if(role==='ocupante')label.title='Vive en el domicilio';
				if(role==='inquilino')label.title='Renta el inmueble';
				grid.append(label);
				return check;
			});
			parent.append(group);
			return {group,selected:()=>checks.filter(c=>c.checked).map(c=>c.value)};
		}
		function readImpact(result,person){
			const types=new Map(Object.entries({credencial:'Credencial personal',vinculo:'Vínculo',facial:'Rostro',qr:'QR',tag:'Tag',llavero:'Llavero',
				tag_domicilio:'Tag del domicilio',sin_persona:'Sin persona',otros_vinculos:'Otros vínculos',
				archivo:'Archivo',sincronizacion:'Sincronización',sin_clasificar:'Sin clasificar'}));
			if(result?.ok!==true)throw Error('respuesta');
			if(typeof result.uuid!=='string'||result.uuid.toLowerCase()!==uuid)throw Error('domicilio');
			if(result.personaId!==String(person.id))throw Error('vínculo');
			if(typeof result.versionImpacto!=='string'||!/^[A-F0-9]{64}$/i.test(result.versionImpacto))throw Error('versión');
			if(![result.personales,result.conservar,result.pendientes].every(Array.isArray))throw Error('inventario');
			function line(row){
				if(!types.has(row.tipo)||!Number.isSafeInteger(row.cantidad)||row.cantidad<1)throw Error();
				return types.get(row.tipo)+' × '+row.cantidad;
			}
			return {
				version:result.versionImpacto,
				personal:result.personales.map(row=>{
					if(!['credencial','facial','qr','tag','llavero'].includes(row.tipo))throw Error();
					return line(row);
				}),
				keep:result.conservar.map(line),
				tags:result.conservar.filter(row=>row.tipo==='tag_domicilio').reduce((total,row)=>total+row.cantidad,0),
				pending:result.pendientes.map(row=>(types.get(row.tipo)||'Revisión')+' · '+(row.motivo||'Pendiente de identificar')),
				allowed:result.puedeConfirmar===true&&result.soloVistaPrevia!==true
			};
		}
		function eligibleForDeparture(person){
			// La edición del padrón y la baja del vínculo tienen autorizaciones independientes.
			return person&&!locked(person,'baja')&&data?.permisos.administrador===true&&data.permisos.bajaRelacion===true&&!person.esPropietario&&
				Array.isArray(person.roles)&&person.roles.length===1&&person.roles[0]==='inquilino';
		}
		// Solo durante la sesión de esta vivienda. No persistir motivos ni reintentar automáticamente.
		const pendingDepartures=new Map();
		controller.signal.addEventListener('abort',()=>pendingDepartures.clear(),{once:true});
		function previewDeparture(person) {
			const snapshot=data;
			const abort=new AbortController();
			const view=element('dialog','','home-panel departure');
			view.setAttribute('aria-label','Baja del domicilio');
			const heading=element('header','','person-heading');
			const subject=element('div');
			subject.append(element('h2',person.nombre),element('small',trigger.dataset.direccion));
			const cancel=button('Cancelar',()=>view.close());
			heading.append(subject,cancel);
			const body=element('section');
			const status=element('p','Consultando impacto…');
			status.setAttribute('role','status');
			body.append(element('h3','Baja del domicilio'),element('p','Se dará de baja al inquilino de este domicilio. Se conservarán sus demás domicilios y los tags de la vivienda.'),status);
			view.append(heading,body);
			const valid=()=>active()&&snapshot===data&&eligibleForDeparture(person)&&data.personas.includes(person)&&dialog.open&&view.open&&!abort.signal.aborted;
			const dismiss=()=>{abort.abort();view.remove();};
			controller.signal.addEventListener('abort',dismiss,{once:true});
			dialog.addEventListener('close',()=>{if(!dialog.open)view.close();},{signal:abort.signal});
			view.onclose=()=>{
				// XOver reabre el diálogo al insertarlo para aplicar el fondo modal.
				if(view.open)return;
				abort.abort();
				controller.signal.removeEventListener('abort',dismiss);
				view.remove();
			};
			document.body.append(view);
			view.showModal();
			async function loadImpact(){
				try{
					const res=await context.fetchHome({impactoBaja:person.id},abort.signal);
					if(!res.ok)throw Error(String(res.status));
					const result=await res.json();
					if(!valid())return;
					const impact=readImpact(result,person);
					status.textContent='Revisa el impacto antes de confirmar.';
					const countTags=impact.tags;
					if(countTags!==snapshot.tags.length)impact.pending.push('El inventario de tags cambió. Actualiza la ficha.');
					for(const [label,items] of [
						['Accesos personales vigentes',impact.personal],
						['Se conservan',impact.keep],
						['Pendientes de verificar',impact.pending]
					]){
						body.append(element('h4',label+' ('+items.length+')'));
						if(items.length){
							const list=element('ul');
							for(const item of items)list.append(element('li',item));
							body.append(list);
						}
					}
					if(!impact.allowed||impact.pending.length||impact.personal.length){
						body.append(element('p',impact.personal.length?'Baja bloqueada. Hay accesos personales vigentes.':impact.pending.length?'Baja bloqueada. Revisa los pendientes y los permisos antes de continuar.':'Solo consulta. La confirmación de baja está desactivada.','notice error'));
						return;
					}
					const form=element('form');
					const reason=field(form,'Motivo de la baja','motivo','text');
					reason.required=true;
					reason.minLength=3;
					reason.maxLength=240;
					const label=element('label','','schedule-active');
					const ack=element('input');
					ack.type='checkbox';
					ack.required=true;
					label.append(ack,' Confirmo que revisé la baja de '+person.nombre+' en '+trigger.dataset.direccion+' y sus efectos.');
					const prepare=element('button','Confirmar baja del domicilio','primary confirm-departure');
					prepare.type='submit';
					const update=()=>{prepare.disabled=!valid()||!ack.checked||reason.value.trim().length<3;};
					reason.oninput=()=>{ack.checked=false;update();};
					ack.onchange=update;
					update();
					form.append(label,prepare);
					form.onsubmit=async e=>{
						e.preventDefault();
						update();
						if(prepare.disabled||busy||!form.reportValidity())return;
						const personaId=String(person.id),motivo=reason.value.trim();
						const previous=pendingDepartures.get(personaId);
						const payload=previous?.versionImpacto===impact.version&&previous.motivo===motivo?previous:
							{accion:'bajaRelacion',personaId,versionImpacto:impact.version,motivo,confirmar:true,solicitudId:crypto.randomUUID()};
						pendingDepartures.set(personaId,payload);
						busy=true;
						prepare.disabled=reason.disabled=ack.disabled=cancel.disabled=true;
						view.oncancel=event=>event.preventDefault();
						status.textContent='Comprobando la baja…';
						view.scrollTop=0;
						let verified=false,httpStatus;
						try{
							const response=await context.fetchHome(null,abort.signal,payload,'DELETE');
							httpStatus=response.status;
							if(!response.ok)throw Error(String(response.status));
							const result=await response.json();
							if(!valid())return;
							if(result.ok!==true||typeof result.uuid!=='string'||result.uuid.toLowerCase()!==uuid||result.personaId!==payload.personaId||
								result.ejecutada!==true||result.verificado!==true)throw Error();
							verified=true;
							await load('',false,fresh=>{
								const absent=!fresh.personas.some(row=>String(row.id)===payload.personaId);
								const preserved=snapshot.tags.every(old=>fresh.tags.some(tag=>tag.id===old.id&&
									tag.numero===old.numero&&tag.estadoBD===old.estadoBD));
								if(absent)pendingDepartures.delete(personaId);
								return absent&&preserved?'Baja del domicilio confirmada. Los tags de la vivienda se conservan.':
									'Se recibió la baja, pero la vivienda requiere verificación. Actualiza antes de continuar.';
							});
						}catch(error){
							if(!valid())return;
							const warning=error.message==='409'?'El vínculo cambió. Revisa la ficha y vuelve a consultar el impacto.':
								['401','403'].includes(error.message)?'Sesión o permisos insuficientes para dar de baja.':
								'Resultado sin confirmar. Consulta la vivienda antes de repetir la operación.';
							view.close();
							panel.replaceChildren(notice,button('Actualizar ficha',()=>load()));
							title.firstElementChild.textContent='Personas y accesos';
							const detail=httpStatus?'HTTP '+httpStatus:error.name==='TimeoutError'?'Tiempo agotado':'Sin respuesta HTTP disponible';
							message(warning+' '+detail+'.',true);
						}finally{
							busy=false;
							if(verified&&view.open)view.close();
						}
					};
					body.append(form);
				}catch(error){
					if(!valid())return;
					const detail=['respuesta','domicilio','vínculo','versión','inventario'].includes(error.message)?error.message:
						/^\d{3}$/.test(error.message)?'HTTP '+error.message:'consulta';
					status.textContent=['401','403'].includes(error.message)?'Sin permiso para consultar el impacto.':
						'Impacto sin verificar ('+detail+'). Cierra y vuelve a consultar la ficha.';
				}
			}
			loadImpact();
		}
		function edit(tipo,person,readOnly=false,pick=false,initialTab=0) {
			readOnly=readOnly||locked(person,'datosPersonales');
			const {form,footer,save}=editor(person?person.nombre:'Agregar persona','Guardar datos');
			const layout=element('div','','person-layout');
			const navigation=element('nav','','person-menu');
			navigation.setAttribute('aria-label','Secciones de la persona');
			const content=element('div','','person-body');
			layout.append(navigation,content);
			form.append(layout);
			const sections=[];
			function select(index){
				if((index===2||index===3)&&person)schedules?.attach(rules,person,showPhoto,hours,()=>select(3));
				if(index===0)personal.insertBefore(photoInput.box,name.parentElement);
				if(index===2&&person)photoArea.append(photoInput.box);
				photoInput.box.querySelector('.photo-access')?.toggleAttribute('hidden',index===2);
				save.hidden=index>=3||index===2&&!photoInput.payload().foto||readOnly&&(!canPhoto(person)||!roles.hidden);
				sections.forEach(({tab,pane},i)=>{
					pane.hidden=i!==index;
					tab.setAttribute('aria-pressed',String(i===index));
				});
			}
			function section(title){
				const index=sections.length;
				const tab=button(title,()=>select(index));
				const pane=element('div','','person-pane');
				pane.id='person-'+crypto.randomUUID();
				tab.setAttribute('aria-controls',pane.id);
				pane.append(element('h4',title));
				sections.push({pane,tab});
				navigation.append(tab);
				content.append(pane);
				return pane;
			}
			const personal=section('Datos personales'),roles=section('Roles'),access=section('Credenciales y dispositivos'),hoursPane=section('Horarios'),tax=section('Datos fiscales');
			const canClassify=!person || (canClassifyPerson(person));
			if(person&&!roleNames.propietario&&showsOwner(person))roles.append(element('small','Propietario','owner'));
			const choices=roleFields(roles,person?rolesOf(person):[tipo],canClassify);
			if(readOnly&&canClassify){
				const apply=button('Guardar roles',()=>{
					const selected=choices.selected();
					if(photoInput.payload().foto)return message('Guarda o descarta primero la foto seleccionada.',true);
					if(!selected.length&&!person.esPropietario)return message('Selecciona al menos un rol.',true);
					submit({accion:'clasificar',id:person.id,version:person.version,roles:selected},'Roles actualizados.');
				},'primary');
				apply.disabled=true;
				choices.group.onchange=()=>{apply.disabled=choices.selected().join()===rolesOf(person).join();};
				roles.append(apply);
			}
			roles.append(element('small','Marca Residente si vive aquí e Inquilino si renta la vivienda. Puedes marcar ambos.'));
			let changedFields=false;
			for(const pane of [personal,roles])pane.addEventListener('input',e=>{
				if(!e.target.closest('.photo-editor'))changedFields=true;
			});
			const photoInput=photoEditor(person,save,readOnly,()=>select(2),()=>changedFields,choices);
			if(!person){
				choices.group.addEventListener('change',photoInput.resetReader);
				personal.addEventListener('input',e=>{if(e.target.name==='nombre')photoInput.resetReader();});
			}
			photoInput.box.updateSave=()=>{
				save.hidden=!tax.hidden||!hoursPane.hidden||!access.hidden&&!photoInput.payload().foto||readOnly&&(!canPhoto(person)||!roles.hidden);
			};
			personal.append(photoInput.box);
			const name=field(personal,'Nombre completo','nombre','text',person?.nombre);
			name.required=true;
			name.maxLength=100;
			header.classList.add('person-heading');
			warningPerson=person;
			refreshWarnings();
			panel.querySelector('h3').remove();
			const showName=()=>{title.firstElementChild.textContent=name.value.trim()||person?.nombre||'Agregar persona';};
			name.addEventListener('input',showName);
			showName();
			field(personal,'Teléfono','telefono','tel',person?.telefono).maxLength=25;
			field(personal,'Correo electrónico','correo','email',person?.correo).maxLength=254;
			personal.querySelectorAll('input[name]').forEach(input=>{if(locked(person,input.name))input.readOnly=true;});
			form.addEventListener('invalid',()=>select(0),true);
			const details=element('div','','fiscal-detail');
			tax.append(details);
			const rules=element('div','','person-rules');
			const hours=element('div','','personal-hours');
			hoursPane.append(hours);
			const photoArea=element('div','','facial-credential');
			access.append(rules,photoArea);
			function showPhoto(){
				photoArea.replaceChildren();
				const method=facial();
				if(!method)return;
				if(!schedules.assigned(person,method)){
					photoArea.append(element('h5',method.etiqueta));
				}
				if(!access.hidden)photoArea.append(photoInput.box);
			}
			if(eligibleForDeparture(person)){
				personal.append(button('Dar de baja',()=>{
					if(!active()||busy||!data?.personas.includes(person))return;
					if(changedFields||photoInput.payload().foto)return message('Hay cambios sin guardar. Revisa la ficha antes de consultar la baja.',true);
					previewDeparture(person);
				},'danger review-departure'));
			}
			if(person)fiscal?.attach(details,person.id);
			else{
				rules.append(element('p','Guarda a la persona para asignar credenciales.'));
				hours.append(element('p','Guarda a la persona para definir su horario.'));
				details.append(element('p','Primero guarda a la persona para registrar su RFC. Puedes importar la CSF o la CIF.'));
			}
			form.append(footer);
			select(initialTab);
			if(readOnly){
				personal.querySelectorAll('input[name]').forEach(input=>input.readOnly=true);
				save.textContent='Guardar foto';
			}
			if(initialTab||readOnly)sections[initialTab].tab.focus();
			else name.focus();
			if(pick==='view')photoInput.expand();
			else if(pick)photoInput.pick();
			form.onsubmit=event=>{
				event.preventDefault();
				if(save.hidden||!photoInput.ready())return;
				const photoOnly=person&&photoInput.payload().foto&&!changedFields;
				if(readOnly||photoOnly)return submit({accion:'foto',id:person.id,version:person.version,...photoInput.payload()},'Foto guardada.');
				const values=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]));
				if (!values.nombre){select(0);name.focus();return message('Escribe el nombre de la persona.',true);}
				if(canClassify){
					values.roles=choices.selected();
					if(!values.roles.length && !person?.esPropietario){select(1);return message('Selecciona al menos un rol.',true);}
					if(!person)tipo=values.roles.some(id=>['residente','ocupante','inquilino'].includes(id))?'residente':'contacto';
				}
				submit({accion:'guardar',tipo,...values,...photoInput.payload(),...(person?{id:person.id,version:person.version}:{})},'Datos guardados.');
			};
		}
		function facial(){
			return schedules.methods().find(m=>m.campos.includes('foto')&&m.destinos.includes('persona')&&m.operaciones.includes('foto')&&m.reglas?.consentimiento===true);
		}
		function canPhoto(person){
			return !locked(person,'foto') && facial() && data?.permisos.fotos===true && (person?person.puedeFoto===true:data.permisos.alta===true);
		}
		function locked(record,field){
			return record?.estadoRegistro==='bloqueado'||record?.estadoCampos?.[field]==='bloqueado';
		}
		let warningPerson;
		const warnings=element('details','','person-warnings');
		const triangle=element('summary','⚠');
		const pendingList=element('ul');
		warnings.append(triangle,pendingList);
		function refreshWarnings(){
			if(!warningPerson)return;
			const messages=new Set();
			const records=[warningPerson,...(schedules?.warningRecords?.(warningPerson)||[])];
			for(const record of records){
				if(!record)continue;
				const explicit=[...(Array.isArray(record.advertencias)?record.advertencias:[]),
					...Object.entries(record).filter(([key])=>key.startsWith('warning:')).map(([,value])=>value)]
					.filter(value=>typeof value==='string'&&value.trim()).map(value=>value.trim());
				if(explicit.length){
					explicit.forEach(value=>messages.add(value));
					continue;
				}
				if(['pendiente_envio','pendiente_vinculo'].includes(record.estadoFoto))messages.add('Acceso facial pendiente');
				if(record.estado==='pendiente'||record.pendiente===true)messages.add(record.esHorario?'Horario pendiente':'Credencial pendiente');
				if(record.estado==='error')messages.add('Cambio sin aplicar');
			}
			if(!messages.size){warnings.remove();warnings.open=false;return;}
			triangle.setAttribute('aria-label','Pendientes ('+messages.size+')');
			triangle.title='Pendientes ('+messages.size+')';
			pendingList.replaceChildren(...Array.from(messages,text=>element('li',text)));
			if(!warnings.parentNode){warnings.open=false;header.insertBefore(warnings,title.nextSibling);}
		}
		function portrait(person){
			const frame=element('span','','face-frame');
			const initials=(person?.nombre||'').trim().split(/\s+/).slice(0,2).map(s=>s.charAt(0)).join('').toUpperCase();
			frame.textContent=initials||'+';
			frame.setAttribute('aria-hidden','true');
			if(person?.tieneFoto && facial()){
				const stop=new AbortController();
				frame.cancel=()=>stop.abort();
				context.fetchHome({foto:person.id},stop.signal).then(async response=>{
					if(!response.ok||response.headers.get('content-type')?.split(';')[0]!=='image/jpeg')throw Error();
					const blob=await response.blob();
					if(!frame.isConnected||!active()||stop.signal.aborted||!facial())return;
					const img=element('img');
					const src=URL.createObjectURL(blob);
					img.onload=img.onerror=()=>URL.revokeObjectURL(src);
					img.alt='';
					img.src=src;
					frame.replaceChildren(img);
				}).catch(()=>{frame.title='Vista previa no disponible';});
			}
			return frame;
		}
		function portraitColumn(person){
			const box=element('span','','portrait-column');
			box.refresh=()=>{
				if(box.childElementCount && facial())return;
				box.firstChild?.cancel?.();
				box.replaceChildren();
				box.hidden=!facial();
				if(box.hidden)return;
				box.append(portrait(person));
				if(person.tieneFoto||canPhoto(person))box.append(button(person.tieneFoto?'Ver foto':'Agregar foto',()=>{
					edit(person.tipo,person,data.permisos.editar!==true||person.puedeEditar===false,person.tieneFoto?'view':true);
				}));
			};
			box.refresh();
			return box;
		}
		function photoEditor(person,save,readOnly,access,dirty,choices){
			const box=element('div','','photo-editor');
			const file=element('input');
			file.type='file';
			file.accept='image/jpeg,image/png';
			file.hidden=true;
			file.setAttribute('aria-label','Fotografía JPG o PNG');
			const consent=element('input');
			consent.type='checkbox';
			const reader=element('input');
			reader.type='checkbox';
			const allowReader=()=>!person&&data?.permisos.envioFacialAlta===true&&canPhoto(null)&&choices.selected().includes('ocupante');
			const resetReader=()=>{reader.checked=false;if(original)render();};
			let original='',reading=false,invalid=false,editing=false;
			function validate(){
				save.disabled=busy||reading||invalid||!!original&&(!consent.checked||!canPhoto(person))||readOnly&&!original;
			}
			consent.onchange=validate;
			const pick=()=>{if(canPhoto(person)&&!reading)file.click();};
			file.onchange=async()=>{
				const current=file.files[0];
				if(!current)return;
				file.value='';
				reading=true;
				invalid=false;
				original='';
				reader.checked=consent.checked=false;
				message('');
				render();
				try{original=await photo(current);}
				catch(error){invalid=true;if(box.isConnected)message(error.constructor===Error?error.message:'No se pudo leer la foto. Verifica el formato JPG o PNG.',true);}
				finally{reading=false;if(box.isConnected)render();}
			};
			function render(){
				box.querySelector('.face-frame')?.cancel?.();
				box.replaceChildren();
				box.hidden=!facial();
				if(box.hidden){validate();box.updateSave?.();return;}
				const tools=element('div','','photo-tools');
				if(original){
					const preview=element('img','','face-preview');
					preview.alt='Foto seleccionada';
					preview.src=original;
					box.append(preview);
				}else box.append(portrait(person));
				box.append(tools);
				if(person?.tieneFoto){
					const large=box.classList.contains('expanded');
					tools.append(button(large?'Reducir':'Ver foto',()=>{box.classList.toggle('expanded');render();}));
					if(canPhoto(person)&&!editing)tools.append(button('Modificar',()=>{editing=true;render();}));
				}
				if(person){
					const go=button('Credenciales',access,'photo-access');
					go.setAttribute('aria-label','Ver credenciales de la persona');
					go.hidden=!!box.closest('.person-pane')?.querySelector('.person-rules');
					tools.append(go);
				}
				if(canPhoto(person)&&(!person?.tieneFoto||editing)){
					const choose=button(reading?'Procesando…':original||person?.tieneFoto?'Cambiar foto':'Agregar foto',pick);
					choose.disabled=reading;
					tools.append(file,choose);
					if(editing&&!reading)tools.append(button('Cancelar',()=>{
						editing=invalid=consent.checked=false;original='';message('');render();
					}));
					if(invalid)tools.append(button('Continuar sin cambiar foto',()=>{invalid=false;message('');render();}));
					if(original){
						tools.append(button('Descartar foto',()=>{original='';consent.checked=false;render();}));
						const label=element('label');
						label.append(consent,' Autorizo el uso de esta foto para acceso facial. Neibora conservará el archivo original.');
						tools.append(label);
						if(allowReader()){
							const send=element('label');
							const general=facial().reglas.puertasGenerales===true;
							send.append(reader,general?
								' Autorizo también enviar una copia optimizada al lector y habilitar el acceso facial a las puertas generales del coto según el horario de la persona.':
								' Autorizo también enviar una copia optimizada al lector para registrar el acceso facial de esta persona.');
							tools.append(send);
						}else reader.checked=false;
					}else{
						tools.append(element('small','JPG o PNG frontal · Hasta 1.5 MB y 16 MP · Mínimo 80 px por lado'));
						if(!reading&&!locked(person,'eliminarFoto')&&person?.puedeEliminarFoto===true&&person.tieneFoto&&facial().operaciones.includes('eliminarFoto')){
							tools.append(button('Eliminar foto',()=>{
								if(dirty())return message('Guarda primero los cambios de la ficha antes de eliminar la foto.',true);
								if(!canPhoto(person)||!facial()?.operaciones.includes('eliminarFoto')||!confirm('¿Eliminar la foto y cancelar el acceso biométrico de esta persona?'))return;
								submit({accion:'eliminarFoto',id:person.id,version:person.version,confirmar:true},'Solicitud de eliminación recibida.');
							},'danger'));
						}
					}
				}
				if(person&&!original){
					if(!locked(person,'foto')&&person.puedeReanudarAltaFacial===true&&data.permisos.administrador===true&&person.tieneFoto&&!editing&&!reading&&!invalid&&person.estadoFoto!=='registrada'){
						const resume=button('Reanudar registro facial',()=>{
							if(dirty())return message('Guarda primero los cambios de la ficha.',true);
							const confirm=button('Confirmar envío',()=>{
								if(busy||dirty()||original||!active()||person.puedeReanudarAltaFacial!==true)return;
								submit({accion:'reanudarAltaFacial',id:person.id,version:person.version,confirmar:true},'Registro facial actualizado.');
							},'primary');
							resume.replaceWith(confirm,button('Cancelar',render));
							confirm.focus();
						});
						tools.append(resume);
					}
				}
				validate();
				box.updateSave?.();
			}
			box.refresh=render;
			render();
			return {box,pick,resetReader,expand:()=>{box.classList.add('expanded');render();},ready:()=>{validate();return !save.disabled;},payload:()=>original?{foto:original,consentimiento:true,...(reader.checked&&allowReader()?{enviarAlLector:true}:{})}:{}};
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
		function tagNumber(tag){
			if(data.permisos.administrador===true && tag.numero!=null)return String(tag.numero);
			const digits=String(tag.etiqueta||'').replace(/\D/g,'');
			return digits.length>=4?'Tag ••••'+digits.slice(-4):'Tag';
		}
		function tagAllowed(){
			return data?.permisos.administrador===true && data.permisos.asignarTag===true &&
				schedules?.methods().some(m=>m.clave==='tag'&&m.campos.includes('tagId')&&m.destinos.includes('domicilio'));
		}
		function updateAccessActions(){
			refreshWarnings();
			trigger.querySelectorAll('.portrait-column').forEach(box=>box.refresh());
			const editor=panel.querySelector('.photo-editor');
			if(editor && !busy){editor.refresh();editor.updateSave?.();}
			const tools=tags.querySelector('.tools');
			if(!tools)return;
			let catalog=tags.querySelector('.device-catalog');
			if(!catalog){
				catalog=element('div','','device-catalog');
				tools.after(catalog);
			}
			const showTags=schedules?.devices(catalog)===true;
			tags.classList.toggle('other-device',!showTags);
			const allowed=showTags&&tagAllowed();
			tools.querySelector('.assign-tag')?.remove();
			if(allowed)tools.append(button('Asignar nueva tag',assignTag,'primary assign-tag'));
			for(const control of tags.querySelectorAll('.tag-switch,.tag-cancel')){
				control.hidden=!schedules?.methods().some(m=>m.clave==='tag'&&m.campos.includes('tagId'));
				control.disabled=!allowed||control.dataset.locked==='true';
			}
		}
		function assignTag(){
			if(!tagAllowed())return;
			const {form,footer}=editor('Asignar nueva tag','Revisar asignación');
			const number=field(form,'Número de tag','numero','text');
			number.required=true;
			number.inputMode='numeric';
			number.pattern='[0-9]{5,14}';
			number.maxLength=14;
			number.title='Escribe entre 5 y 14 dígitos.';
			number.autocomplete='off';
			form.append(footer);
			number.focus();
			form.onsubmit=event=>{
				event.preventDefault();
				const numero=number.value.trim();
				if(!tagAllowed())return;
				if(data.tags.some(t=>String(t.numero)===numero))return message('Esta tag ya está vinculada al domicilio.',true);
				const confirm=editor('Confirmar asignación','Asignar tag');
				confirm.form.prepend(element('p','Tag '+numero+' · '+trigger.dataset.direccion));
				confirm.form.onsubmit=e=>{
					e.preventDefault();
					submit({accion:'asignarTag',numero,confirmar:true},'Tag asignada al domicilio.');
				};
			};
		}
		function tagDoors(tag,details){
			const doors=Array.isArray(tag.puertas)?tag.puertas.filter(p=>typeof p?.nombre==='string'&&p.nombre.trim()):[];
			if(!doors.length){
				details.append(element('small','Accesos sin confirmar'));
				return 'Accesos sin confirmar';
			}
			const list=element('ul','','tag-doors');
			list.setAttribute('aria-label','Estado por puerta');
			const totals=new Map();
			for(const door of doors){
				const time=Date.parse(door.fechaConfirmacion);
				const current=!expired(tag)&&Number.isFinite(time)&&typeof door.actual==='boolean'?door.actual:null;
				const value=current===null?'Sin confirmar':current?'Habilitada':'Deshabilitada';
				const item=element('li');
				item.append(element('strong',door.nombre),element('span',value,current===null?'unknown':current?'allowed':'denied'));
				list.append(item);
				totals.set(value,(totals.get(value)||0)+1);
			}
			details.append(list);
			return [...totals].map(([label,count])=>label+' · '+count).join(' / ');
		}
		function canChangeTag(tag,cancel){
			if(!tagAllowed()||!data.tags.includes(tag)||tag.version==null||typeof tag.estadoBD!=='boolean')return false;
			if(cancel)return tag.estadoBD===false&&tag.desactivacionPendiente===true&&tag.puedeCancelarDesactivacion===true;
			return tag.puedeCambiar===true&&!tag.pendiente&&!data.estadoTagsPendiente&&!tag.desactivacionPendiente;
		}
		function changeTag(tag,cancel=false) {
			if(!active()||busy||!canChangeTag(tag,cancel))return;
			const enable=!tag.estadoBD;
			const verb=enable?'Habilitar':'Deshabilitar';
			const {form,save}=editor(cancel?'¿Cancelar la desactivación?':verb+' tag vehicular',cancel?'Reactivar tag':verb+' tag');
			if (!enable) save.className='danger';
			const number=element('p',tagNumber(tag)+' · '+trigger.dataset.direccion);
			form.prepend(number);
			if(cancel)number.after(element('p','Se solicitará reactivar la tag con los permisos que tenía.'));
			form.onsubmit=event=>{
				event.preventDefault();
				if(!canChangeTag(tag,cancel))return message('Actualiza la ficha antes de continuar.',true);
				submit({accion:'tag',id:tag.id,version:tag.version,habilitado:enable,...(cancel?{cancelarDesactivacion:true,confirmar:true}:{})},'');
			};
		}
		function canOrder(){
			return data?.permisos.ordenContacto===true&&data.personas.length>1&&Object.hasOwn(data,'versionOrdenContacto');
		}
		function orderContacts(){
			if(!active()||busy||!canOrder())return;
			const source=data,people=[...data.personas];
			const {form,footer,save}=editor('Orden de contacto','Guardar orden');
			const list=element('ol','','contact-order');
			form.insertBefore(list,footer);
			list.setAttribute('aria-label','Prioridad de contacto');
			let dragged=null;
			const modified=()=>people.some((person,i)=>person!==source.personas[i]);
			function move(from,to){
				if(busy||from===to||from<0||to<0||to>=people.length)return;
				people.splice(to,0,people.splice(from,1)[0]);
				dragged=null;
				draw();
				const row=list.children[to];
				const controls=row.querySelectorAll('button');
				(controls[to<from?0:1].disabled?row:controls[to<from?0:1]).focus();
			}
			function draw(){
				list.replaceChildren();
				people.forEach((person,i)=>{
					const row=element('li'),identity=element('div');
					row.draggable=true;
					row.tabIndex=-1;
					const position=element('span',String(i+1));
					identity.append(element('strong',person.nombre));
					if(person.telefono)identity.append(element('small',person.telefono));
					row.append(position,identity);
					for(const delta of [-1,1]){
						const control=button(delta<0?'↑':'↓',()=>move(i,i+delta));
						control.setAttribute('aria-label',(delta<0?'Subir a ':'Bajar a ')+person.nombre);
						control.disabled=!people[i+delta];
						row.append(control);
					}
					row.ondragstart=e=>{
						if(busy)return e.preventDefault();
						dragged=person;
						e.dataTransfer.effectAllowed='move';
						e.dataTransfer.setData('text/plain',String(i+1));
					};
					row.ondragover=e=>{
						if(!dragged||busy)return;
						e.preventDefault();
						row.classList.toggle('drop-target',dragged!==person);
					};
					row.ondragleave=()=>row.classList.remove('drop-target');
					row.ondragend=()=>{dragged=null;list.querySelectorAll('.drop-target').forEach(n=>n.classList.remove('drop-target'));};
					row.ondrop=e=>{
						e.preventDefault();
						if(dragged)move(people.indexOf(dragged),i);
					};
					list.append(row);
				});
				save.disabled=!modified();
			}
			draw();
			form.onsubmit=e=>{
				e.preventDefault();
				if(!active()||busy||source!==data||!canOrder()||!modified())return;
				submit({accion:'ordenarContactos',ids:people.map(p=>p.id),versionOrdenContacto:source.versionOrdenContacto,confirmar:true},'Orden de contacto actualizado.');
			};
		}
		function list(info='') {
			const rights=data.permisos;
			roleNames=Array.isArray(data.rolesDisponibles)
				? Object.fromEntries(data.rolesDisponibles.filter(r=>r.id!=='propietario'||rights.administrador===true&&rights.clasificar===true).map(r=>[r.id,r.id==='ocupante'?'Residente':r.nombre]))
				: {residente:'Residente',contacto:'Contacto'};
			for(const group of groups) {
				group.replaceChildren();
				if(info && group.dataset.grupo===document.documentElement.dataset.domicilioTab){
					const result=element('p',info,'notice');
					result.setAttribute('role','status');
					group.append(result);
				}
				const tools=element('div','','tools');
				tools.append(element('h2',group===tags?'Métodos de acceso':group===vehicles?'Vehículos autorizados':'Personas'));
				if(group===trigger&&canOrder())tools.append(button('Ordenar',orderContacts,'order-contacts'));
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
				if(!roleNames.propietario&&showsOwner(person))details.append(element('small','Propietario','owner'));
				const assigned=initial.map(key=>roleNames[key]);
				if(assigned.length)details.append(element('small',assigned.join(' · '),'assigned-roles'));
				const contact=[person.telefono,person.correo].filter(Boolean).join(' · ');
				if(contact)details.append(element('small',contact));
				row.append(portraitColumn(person),details);
				const canEdit=!locked(person,'datosPersonales')&&rights.editar===true && person.puedeEditar!==false;
				const canClassify=canClassifyPerson(person);
				if(canOpenPerson(person))
					row.append(button(canEdit||canClassify?'Editar':'Ver ficha',()=>edit(person.tipo,person,!canEdit)));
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
		// La proyección de cobranza nunca es la confirmación de una puerta.
		function collection(){
			const c=data?.cobranza;
			return data?.permisos.administrador===true && c?.simulacion===true ? c : null;
		}
		function projection(record,host,details){
			const c=collection(),impact=record?.cobranza;
			if(!c||!impact)return;
			const states=new Map([['pendiente_alternativa','Pendiente de acceso alternativo'],['deshabilitado','Deshabilitado'],['parcial','Parcial'],['sin_cambio','Sin cambios'],['sin_confirmar','Sin confirmar']]);
			const state=states.get(impact.estado)||'Sin confirmar';
			const label=element('small','Simulación · '+state,'collection-result');
			label.dataset.restricted=String(['deshabilitado','parcial'].includes(impact.estado));
			host.append(label);
			const points=Array.isArray(impact.puntos)?impact.puntos.filter(p=>typeof p?.nombre==='string'&&p.nombre.trim()):[];
			if(!points.length){
				if(details&&state==='Sin confirmar')details.append(element('small','Simulación pendiente de verificar los puntos de acceso.'));
				return;
			}
			const list=element('ul','','tag-doors');
			for(const point of points){
				const item=element('li'),value=point.habilitado;
				if(point.estado==='pendiente_alternativa'||point.pendienteAlternativa===true){
					item.append(element('strong',point.nombre),element('span','Pendiente de acceso alternativo'));
					list.append(item);
					continue;
				}
				item.append(element('strong',point.nombre),element('span',value===true?'Habilitado':value===false?'Deshabilitado':'Sin confirmar'));
				list.append(item);
			}
			if(details)details.append(element('strong','Simulación por punto'),list);
			else {
				const more=element('details','','collection-points');
				more.append(element('summary','Ver simulación por punto'),list);
				host.append(more);
			}
		}
		function showCollection(){
			const c=collection();
			if(!c)return;
			const states=new Map([['al_corriente','Al corriente'],['morosidad','Morosidad'],['gracia','En gracia'],['sin_regla','Sin regla configurada']]);
			const box=element('section','','collection-summary'),text=element('div');
			box.setAttribute('aria-label','Cobranza');
			text.append(element('strong','Cobranza · '+(states.get(c.estado)||'Sin confirmar')),element('span','Simulación','collection-badge'));
			if(typeof c.graciaHasta==='string'&&c.graciaHasta)text.append(element('small','Gracia hasta el '+c.graciaHasta.split('-').reverse().join('/')+' inclusive'));
			if(typeof c.regla==='string'&&c.regla)text.append(element('small',c.regla));
			text.append(element('small','Entradas vehiculares, peatonales y amenidades. Sin cambios en los equipos.'));
			box.append(text);
			if(c.puedeGestionarGracia===true&&c.version!=null){
				box.append(button(c.graciaHasta?'Editar gracia':'Definir gracia',()=>editGrace(c)));
			}
			if(c.puedeGestionarCodigos===true&&Array.isArray(c.codigosSeguridad)&&c.version!=null&&(c.puedeGenerarCodigo===true||c.codigosSeguridad.length))securityCodes(c,box);
			tags.querySelector('.tools')?.before(box);
		}
		function editGrace(c){
			if(!active()||busy||loadingHome||collection()!==c)return;
			const {form,footer,save}=editor('Gracia de cobranza · Simulación','Guardar simulación');
			title.firstElementChild.textContent='Cobranza';
			form.prepend(element('p','La gracia aplica hasta el final del día elegido, en la hora local del coto. Solo afecta la simulación.'));
			const date=field(form,'Fecha de gracia','graciaHasta','date',c.graciaHasta||'');
			date.required=true;
			date.min=c.hoy||new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City'}).format(new Date());
			date.max='9999-12-31';
			if(c.graciaHasta) {
				const remove=field(form,'Retirar la gracia','retirar','checkbox');
				remove.onchange=()=>{date.disabled=remove.checked;update();};
			}
			form.append(footer);
			function update(){save.disabled=!date.disabled&&(!date.value||date.value===c.graciaHasta||!date.validity.valid);}
			date.oninput=update;
			update();
			form.onsubmit=e=>{
				e.preventDefault();
				update();
				if(save.disabled||busy||loadingHome||!active()||collection()!==c)return;
				submit({accion:'guardarGraciaSimulacion',graciaHasta:date.disabled?null:date.value,version:c.version,confirmar:true},'Simulación actualizada.');
			};
		}
		function securityCodes(c,box){
			const section=element('details','','collection-codes');
			section.append(element('summary','Códigos de seguridad'),element('small','Simulación de ingreso peatonal. No se envían códigos ni se habilita el paso.'));
			const status=new Map([['simulado','Simulado'],['revocado','Revocado'],['vencido','Vencido'],['pendiente','Pendiente']]);
			for(const code of c.codigosSeguridad){
				const row=element('div','','collection-code');
				const date=typeof code.vigenteHasta==='string'?code.vigenteHasta.slice(0,10).split('-').reverse().join('/'):'';
				row.append(element('span','Registro '+String(code.id).slice(-8)+' · '+(status.get(code.estado)||'Sin confirmar')+(date?' · Hasta '+date:'')));
				if(code.id!=null&&code.estado==='simulado')row.append(button('Revocar',()=>codeEditor(c,code),'danger'));
				section.append(row);
			}
			if(!c.codigosSeguridad.length)section.append(element('small','Sin códigos registrados.'));
			if(c.puedeGenerarCodigo===true)section.append(button('Simular código',()=>codeEditor(c)));
			box.append(section);
		}
		function codeEditor(c,code){
			const permitted=()=>active()&&!busy&&!loadingHome&&collection()===c&&c.puedeGestionarCodigos===true&&(code?c.codigosSeguridad.includes(code)&&code.estado==='simulado':c.puedeGenerarCodigo===true);
			if(!permitted())return;
			const {form,footer}=editor(code?'Revocar registro '+String(code.id).slice(-8):'Código peatonal de prueba',code?'Confirmar revocación':'Crear en simulación');
			title.firstElementChild.textContent='Códigos de seguridad';
			form.prepend(element('p',code?'Se retirará únicamente el código de la simulación.':'Se reservará un código aleatorio de prueba. No abre la puerta ni se envía al residente.'));
			let date;
			if(!code){
				date=field(form,'Válido hasta','fechaHasta','date');
				date.required=true;
				date.min=c.hoy||new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City'}).format(new Date());
				date.max='9999-12-31';
			}
			form.append(footer);
			form.onsubmit=e=>{
				e.preventDefault();
				if(!permitted()||!form.reportValidity())return;
				const action=code?{accion:'revocarCodigoSimulacion',id:code.id}:{accion:'generarCodigoSimulacion',fechaHasta:date.value};
				submit({...action,version:c.version,confirmar:true},'Simulación actualizada.');
			};
		}
		function renderTags(){
			showCollection();
			clearTimeout(expiryTimer);
			updateAccessActions();
			const snapshot=data;
			const next=Math.min(...data.tags.filter(t=>!expired(t)).map(expiresAt).filter(Number.isFinite));
			if(Number.isFinite(next))expiryTimer=setTimeout(()=>{
				if(!active()||data!==snapshot||!tags.querySelector('.tools'))return;
				tags.replaceChildren(tags.querySelector('.tools'));
				renderTags();
			},Math.max(1,Math.min(900000,next-Date.now()+10)));
			if (!data.tags.length) tags.append(element('p','No hay tags vinculados a esta vivienda.','tag-state'));
			if(!data.tags.length)return;
			const table=element('table','','tag-table');
			table.setAttribute('aria-label','Tags vehiculares');
			const head=table.createTHead().insertRow();
			for(const name of ['Número','Último acceso','Estado']){
				const th=element('th',name);
				th.scope='col';
				head.append(th);
			}
			const body=table.createTBody();
			tags.append(table);
			for (const tag of data.tags) {
				const number=tagNumber(tag);
				const row=element('tr'),details=element('td'),more=element('tr');
				more.hidden=true;
				more.id='tag-detail-'+crypto.randomUUID();
				details.colSpan=3;
				more.append(details);
				const first=element('th'),lastAccess=element('td'),status=element('td');
				first.scope='row';
				let warning;
				const expand=button(number,()=>{
					more.hidden=!more.hidden;
					expand.setAttribute('aria-expanded',String(!more.hidden));
					warning?.setAttribute('aria-expanded',String(!more.hidden));
				},'tag-number');
				expand.setAttribute('aria-expanded','false');
				expand.setAttribute('aria-controls',more.id);
				expand.title='Consultar permisos por puerta';
				expand.setAttribute('aria-label',number);
				first.append(expand);
				const time=localTime(tag.ultimoAcceso);
				lastAccess.textContent=time==='Sin fecha'?'Sin registro':time;
				const pending=tag.pendiente===true || data.estadoTagsPendiente===true;
				const state=tag.estadoBD;
				const summary=tagDoors(tag,details);
				expand.title=summary;
				expand.setAttribute('aria-description',summary);
				const waiting=state===false&&(tag.desactivacionPendiente===true||tag.pendiente===true||(!expired(tag)&&tag.puertasHabilitadas>0));
				if(waiting){
					const count=!expired(tag)&&Number.isInteger(tag.puertasHabilitadas)?tag.puertasHabilitadas:null;
					const reason=count>0?(count===1?'1 puerta sigue habilitada':count+' puertas siguen habilitadas'):'Falta confirmar la desactivación';
					warning=button('⚠',()=>expand.click(),'tag-warning');
					warning.title=reason;
					warning.setAttribute('aria-label',reason+' · '+number);
					warning.setAttribute('aria-expanded','false');
					warning.setAttribute('aria-controls',more.id);
					status.append(warning,element('small','Deshabilitada'));
					if(tag.puedeCancelarDesactivacion===true&&tag.desactivacionPendiente===true&&tag.version!=null&&data.permisos.administrador===true&&data.permisos.asignarTag===true){
						const cancel=button('Cancelar desactivación',()=>changeTag(tag,true),'tag-cancel');
						cancel.disabled=!canChangeTag(tag,true);
						details.append(cancel);
					}
				}else if(typeof state==='boolean'){
					const control=button('',()=>changeTag(tag),'tag-switch');
					control.setAttribute('role','switch');
					control.setAttribute('aria-checked',String(state));
					control.setAttribute('aria-label','Estado de tag '+number);
					control.dataset.locked=String(pending||tag.puedeCambiar!==true||tag.version==null);
					control.hidden=!schedules?.methods().some(m=>m.clave==='tag'&&m.campos.includes('tagId'));
					control.disabled=!tagAllowed()||control.dataset.locked==='true';
					status.append(control,element('small',state?'Habilitada':'Deshabilitada'));
				}else status.append(element('small','Sin confirmar'));
				if(pending&&!waiting)status.append(element('small','Pendiente','pending'));
				projection(tag,status,details);
				row.append(first,lastAccess,status);
				body.append(row,more);
			}
		}
		load('',false,null,true).then(()=>{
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
