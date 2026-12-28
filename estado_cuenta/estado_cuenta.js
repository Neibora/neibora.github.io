(function () {
	"use strict";

	const query = new URLSearchParams(location.search);
	const development = location.hash.slice(1).toLowerCase();
	const uid = query.get('@uid')?.trim().toLowerCase();
	const demo = !development && query.has('unidad') && !query.has('@uid') && !query.has('calle') && !query.has('numero');
	const fromPlan = query.has('@uid') || query.has('calle') || query.has('numero');
	const normalize = value => (value || '').trim().replace(/\s+/g, ' ').toLowerCase();
	const street = normalize(query.get('calle'));
	const number = normalize(query.get('numero'));
	const validUid = value => !!neiboraUid({uid:value});
	const legacyUid = /^[1-9]\d{0,9}$/.test(uid);
	const validCoto = id => /^[a-z0-9-]+$/.test(id) && !['domicilios','shell','login','settings','menu','sitemap','ws'].includes(id);
	const group = !fromPlan && validCoto(development);
	const valid = validCoto(development) &&
		(query.has('@uid') ? query.getAll('@uid').length === 1 && (validUid(uid) || legacyUid)
			: street && number && query.getAll('calle').length === 1 && query.getAll('numero').length === 1);

	// El servidor decide el acceso. La URL solo identifica la vivienda.
	xo.listener.on('inheritSearchParams', ({event, navigation, searchParams}) => {
		if (!valid || searchParams.get('FROM') !== 'Platform.EstadoCuenta' || !uid) {
			event.preventDefault();
			if (valid && !uid && searchParams.get('FROM') === 'Platform.EstadoCuenta') {
				searchParams.set('@calle', query.get('calle').trim());
				searchParams.set('@numero', query.get('numero').trim());
			}
			return;
		}
		for (const name of new Set(navigation.keys())) if (name !== '@uid') navigation.delete(name);
	});
	xo.listener.on('beforeFetch', ({event, searchParams}) => {
		// XOver también solicita el seed al inicializar el shell. Un 403 en ese
		// paso impediría renderizar el formulario de acceso del portal.
		if (searchParams.get('FROM') === 'Platform.EstadoCuenta' &&
			(!valid || xo.session.status !== 'authorized')) event.preventDefault();
	});
	window.addEventListener('hashchange', () => location.reload());
	window.addEventListener('logout', () => {
		document.querySelector('dialog.payment-receipt')?.close();
		document.getElementById('account-content')?.replaceChildren();
		location.reload();
	});
	window.addEventListener('login', () => { if (!uid) location.reload(); });
	window.addEventListener('portal-session-ready', mount);
	let current;
	async function mount() {
		const container = document.getElementById('account-content');
		if (container && container !== current) {
			const suspended = uid && xo.session.status !== 'authorized';
			if (suspended && !window.portalUidLogin) return;
			current = container;
			if (suspended && (!await window.portalUidLogin.checkSession() || !container.isConnected || current !== container)) return;
			const template = document.getElementById('account-template');
			const fragment = template.content.cloneNode(true);
			fragment.querySelector('#account-status').append(portalSpinner(template.dataset.loadingMessage));
			container.replaceChildren(fragment);
			loadAccount(container.querySelector('#account-host'), suspended);
		}
	}
	new MutationObserver(mount).observe(document.body, {childList:true, subtree:true});
	mount();

	function address(node) {
		const get = name => node.getAttribute(name)?.trim() || '';
		const coto = normalize(get('plano') || get('coto') || development);
		const key = neiboraUid(node);
		const label = get('nombre') || [get('calle'), get('numero')].join(' ').trim() || get('lote');
		const parts = label.match(/^(.+?)\s*#?\s+(\d[\w-]*)$/) || label.match(/^(.+?)\s*#\s*(\d[\w-]*)$/);
		const calle = get('calle') || parts?.[1];
		const numero = get('numero') || parts?.[2];
		if (!validCoto(coto) || !(validUid(key) || (calle && numero))) return;
		const params = validUid(key) ? '@uid=' + encodeURIComponent(key) : new URLSearchParams({calle, numero});
		return {
			coto, name: get('coto') || coto,
			href: '?' + params + '#' + coto,
			label: normalize(label).startsWith(normalize(get('coto') || coto) + ' ') ? label : (get('coto') || coto) + ' · ' + (label || 'Unidad ' + key),
			selected: valid && coto === development && (uid ? (legacyUid ? get('uid') === uid : key === uid) :
				normalize(calle) === street && normalize(numero) === number)
		};
	}

	function setupNavigation(picker, status) {
		function notice(message, href, text) {
			if (fromPlan || !picker.isConnected) return;
			status.replaceChildren(message);
			if (href) {
				const link = document.createElement('a');
				link.href = href;
				link.textContent = text;
				status.append(link);
			}
		}
		const entries = new Map();
		function directory(rows, groups) {
			const section = document.createElement('section');
			section.className = 'account-directory';
			const heading = document.createElement('h2');
			heading.textContent = groups ? 'Selecciona un fraccionamiento' : 'Selecciona un domicilio';
			const grid = document.createElement('div');
			grid.className = 'account-grid';
			section.append(heading);
			if (group) {
				const back = document.createElement('a');
				back.href = './';
				back.textContent = 'Ver todos los fraccionamientos';
				section.append(back);
			}
			if (rows.length > 1) {
				const input = document.createElement('input');
				input.type = 'search';
				input.placeholder = groups ? 'Buscar fraccionamiento' : 'Buscar domicilio';
				input.setAttribute('aria-label',input.placeholder);
				const count = document.createElement('small');
				const filter = () => {
					let visible = 0;
					for (const link of grid.children) {
						link.hidden = !normalize(link.textContent).includes(normalize(input.value));
						if (!link.hidden) visible++;
					}
					count.textContent = visible + ' de ' + rows.length;
				};
				input.addEventListener('input',filter);
				count.setAttribute('role','status');
				count.textContent = rows.length + (groups ? ' fraccionamientos' : ' domicilios');
				section.append(input,count);
			}
			for (const row of rows) {
				const a = document.createElement('a');
				a.href = row.href;
				a.textContent = row.label;
				grid.append(a);
			}
			section.append(grid);
			status.replaceChildren(section);
		}
		function update(message) {
			if (!picker.isConnected) return;
			const rows = [...entries.values()].sort((a,b) => a.label.localeCompare(b.label, 'es', {numeric:true}));
			const active = rows.find(row => row.selected);
			picker.replaceChildren();
			if (!active) picker.add(new Option(rows.length ? 'Selecciona una ubicación' : message, ''));
			for (const row of rows) picker.add(new Option(row.label, row.href));
			picker.value = active?.href || '';
			picker.disabled = rows.length === 0 || (rows.length === 1 && !!active);
		}
		picker.disabled = true;
		picker.addEventListener('change', () => {
			if (entries.has(picker.value) && !entries.get(picker.value).selected) location.assign(picker.value);
		});
		async function load() {
			await xover.ready;
			if (!picker.isConnected) return;
			if (xo.session.status !== 'authorized') {
				notice('Inicia sesión para consultar tus ubicaciones.');
				return update('Inicia sesión para ver ubicaciones');
			}
			try {
				const source = xover.stores['#domicilios'];
				await source.ready;
				const root = source.document.documentElement;
				if (root.localName !== 'Domicilios') throw Error();
				const nodes = [...root.querySelectorAll(':scope > Domicilio')];
				for (const node of nodes) {
					const item = address(node);
					if (item) entries.set(item.href, item);
				}
				if (!fromPlan) {
					if (entries.size !== nodes.length || (!nodes.length && Number(root.getAttribute('total')) > 0)) throw Error();
					if (!entries.size) {
						notice('Tu cuenta no tiene domicilios asociados.', '/loteador/', 'Solicitar asociación desde el loteador');
					} else {
						const all = [...entries.values()];
						const groups = new Map(all.map(row=>[row.coto,{href:'#'+row.coto,label:row.name}]));
						const grouped = !group && groups.size > 1;
						const rows = grouped ? [...groups.values()] : all.filter(row=>!group || row.coto === development);
						if (!rows.length) notice('No hay domicilios disponibles en este fraccionamiento.', './', 'Ver todos los domicilios');
						else if (rows.length === 1 && !(Number(root.getAttribute('total')) > nodes.length)) {
							location.replace(rows[0].href);
							return;
						} else directory(rows.sort((a,b)=>a.label.localeCompare(b.label,'es',{numeric:true})),grouped);
					}
				}
				update('Sin ubicaciones disponibles');
			} catch (error) {
				notice([401,403].includes(error?.status) ? 'No tienes acceso a las ubicaciones.' : 'No fue posible consultar tus ubicaciones.', '/', 'Ir al inicio');
				update('Ubicaciones no disponibles');
			}
		}
		load();
		return lot => {
			const item = address(lot);
			if (item && ![...entries.values()].some(row => row.selected)) {
				entries.set(item.href, item);
				update();
			}
		};
	}

	function loadAccount(host, resumed) {
		const status = document.getElementById('account-status');
		const picker = document.getElementById('lotePicker');
		const sourceState = document.getElementById('accountSourceState');
		const selectAccount = !demo && setupNavigation(picker, status);
		if (!demo && !fromPlan) {
			sourceState.textContent = '';
			status.textContent = 'Selecciona una ubicación para consultar el estado de cuenta.';
			return;
		}
		let xmlDocument;
		let xsltDocument;

		function fetchText(url) {
			return fetch(url).then(function (response) {
				if (!response.ok) throw new Error(url + " respondió " + response.status);
				return response.text();
			});
		}

		function parse(source, label) {
			var node = new DOMParser().parseFromString(source, "application/xml");
			if (node.querySelector("parsererror")) throw new Error(label + " no es válido.");
			return node;
		}

		function activateScripts(container) {
			container.querySelectorAll("script").forEach(function (oldScript) {
				var script = document.createElement("script");
				script.textContent = oldScript.textContent;
				oldScript.replaceWith(script);
			});
		}

		const payments = new Map();
		const attr = (node,key) => node.getAttribute(key)?.trim() || '';
		// Orden de presentación sobre la copia del XML, sin tocar el store ni los recibos.
		function orderOperations() {
			for (const period of xmlDocument.querySelectorAll('estado-resultados > periodo')) {
				const operations = [...period.querySelectorAll('cargos > cargo, ingresos > partida > movimiento')];
				const rows = operations.map(node => {
					const charge = node.localName === 'cargo';
					const date = attr(node,'fecha') || attr(node,charge ? 'fechaCargo' : 'fechaAplicacion') || attr(node,'fechaOperacion');
					const iso = date.replace(/^(\d{2})\/(\d{2})\/(\d{4})/, '$3-$2-$1').replace('T',' ');
					if (date) node.setAttribute('operationDate',iso.split(' ')[0]);
					// Sin fecha, los cargos se incluyen al inicio y los abonos al final del periodo.
					return {node,charge,key:iso || (charge ? '' : '~')};
				});
				rows.sort((a,b) => a.key < b.key ? -1 : a.key > b.key ? 1 : b.charge-a.charge);
				rows.forEach(({node},i)=>node.setAttribute('operationOrder',i+1));
			}
		}

		function indexPayments() {
			const listed = new Set();
			for (const line of xmlDocument.querySelectorAll('periodo > ingresos > partida > movimiento')) {
				if (!(Number(attr(line,'monto')) > 0)) continue;
				const reference = attr(line,'referencia');
				const date = attr(line,'fecha');
				const uid = attr(line,'pagoUid') || attr(line,'uidPago');
				const id = attr(line,'idMovimiento') || attr(line,'IdMovimiento');
				// El formato anterior sólo identifica la operación como "Pago N".
				const legacy = /^Pago\s+(\d+)$/i.exec(reference);
				const key = uid ? 'uid:'+uid : id ? 'id:'+id :
					legacy && date ? 'ref:'+legacy[1]+':'+date : 'line:'+payments.size;
				if (!payments.has(key)) payments.set(key, []);
				payments.get(key).push(line);
				const period = line.closest('periodo').getAttribute('id');
				const entry = JSON.stringify([period,normalize(attr(line,'lote')),key]);
				line.setAttribute('paymentKey', key);
				if (!listed.has(entry)) line.setAttribute('receiptKey', key);
				listed.add(entry);
			}
		}

		function reclassify(applications) {
			const lot = xmlDocument.querySelector('cartera > lote');
			const unit = neiboraUid(lot);
			if (!applications.length || !unit || xo.session.status !== 'authorized') return;
			const dialog = document.getElementById('reclass-template').content.firstElementChild.cloneNode(true);
			dialog.onclose = () => { if (!dialog.open) dialog.remove(); };
			document.body.append(dialog);
			const form = dialog.querySelector('form');
			const [source, select, input, cancel, submit] = form.elements;
			const preview = form.querySelector('.preview');
			const status = form.querySelector('[role=status]');
			const cents = value => Math.round(Number(value)*100);
			const currency = new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'});
			const money = value => currency.format(value/100);
			let line, available, charges;
			source.parentElement.hidden = applications.length === 1;
			source.replaceChildren(...applications.map((item,index) => new Option(
				[attr(item,'lote'),attr(item,'concepto'),attr(item,'periodoAplicado'),money(cents(attr(item,'monto')))]
					.filter(Boolean).join(' · '),String(index))));
			let busy = false;
			let refresh = false;
			dialog.oncancel = event => { if (busy || refresh) event.preventDefault(); };
			cancel.onclick = () => refresh ? location.reload() : dialog.close();
			cancel.textContent = 'Cancelar';
			const credit = xmlDocument.querySelector('estado-resultados > reclasificacion > saldoFavor[id]');
			const toCredit = () => !!credit && charges[select.selectedIndex] === credit;
			const fromCredit = () => attr(line,'sinAplicar') === '1' || (credit && attr(line,'cargoId') === attr(credit,'id'));
			const balance = () => toCredit() ? available : cents(attr(charges[select.selectedIndex],'saldo'));
			function update() {
				const amount = cents(input.value);
				submit.disabled = !charges.length || !input.validity.valid || amount <= 0;
				if (!charges.length) preview.textContent = '';
				else if (submit.disabled) preview.textContent = 'Ingresa de $0.01 a ' + money(cents(input.max)) + ' con hasta dos decimales.';
				else if (toCredit()) preview.textContent = 'Se reservarán ' + money(amount) + ' para aplicar después. Quedarán ' +
					money(available-amount) + ' en la aplicación original. La cuota de origen puede volver a quedar pendiente. El saldo neto no cambia.';
				else preview.textContent = 'Quedarán ' + money(available-amount) + (fromCredit() ? ' sin aplicar' : ' en el concepto original') +
					' y ' + money(balance()-amount) + ' por pagar en el destino.';
			}
			input.oninput = update;
			select.onchange = () => {
				submit.textContent = toCredit() ? 'Dejar saldo sin aplicar' : fromCredit() ? 'Aplicar saldo a favor' : 'Confirmar reclasificación';
				input.value = input.max = charges.length ? (Math.min(available,balance())/100).toFixed(2) : '';
				update();
			};
			source.onchange = () => {
				line = applications[source.selectedIndex];
				available = cents(attr(line,'monto'));
				charges = [...xmlDocument.querySelectorAll('estado-resultados > reclasificacion > cargo')]
					.filter(node => attr(node,'id') && attr(node,'id') !== attr(line,'cargoId') && cents(attr(node,'saldo')) > 0);
				if (credit && attr(credit,'id') && !fromCredit()) charges.push(credit);
				form.querySelector('.origin').textContent = [attr(lot,'calle')+' '+attr(lot,'numero'),attr(line,'referencia'),
					attr(line,'concepto'), money(available)].filter(Boolean).join(' · ');
				select.replaceChildren(...charges.map(node => new Option(node === credit ? 'Saldo a favor sin aplicar' :
					[attr(node,'periodo'),attr(node,'concepto'),money(cents(attr(node,'saldo')))].filter(Boolean).join(' · '),attr(node,'id'))));
				status.textContent = charges.length ? '' : fromCredit() ? 'No hay cargos pendientes. Tu saldo a favor sigue disponible.' : 'No hay otros cargos con saldo pendiente.';
				select.disabled = input.disabled = !charges.length;
				select.parentElement.hidden = input.parentElement.hidden = submit.hidden = !charges.length;
				cancel.textContent = charges.length ? 'Cancelar' : 'Cerrar';
				select.onchange();
			};
			source.onchange();
			form.onsubmit = async event => {
				event.preventDefault();
				if (busy || refresh || submit.disabled || !form.checkValidity()) return;
				const payload = {coto:development,uid:unit,aplicacionId:attr(line,'aplicacionId'),cargoId:select.value,
					monto:(cents(input.value)/100).toFixed(2),solicitudId:crypto.randomUUID()};
				busy = source.disabled = select.disabled = input.disabled = submit.disabled = cancel.disabled = true;
				status.textContent = 'Guardando reclasificación…';
				try {
					const url = new URL('/reclasificar.asp',xo.manifest.server.request);
					const request = xover.URL(url.href,undefined,{method:'POST',cache:'no-store',
						headers:{'Content-Type':'application/json',authorization:xo.session.authorization},body:JSON.stringify(payload)});
					const result = await xover.fetch.json(request);
					if (result?.ok !== true) throw Error();
					status.textContent = result.excel === 'sincronizado' ? 'Reclasificación guardada en la base de datos y en Excel.' :
						'Solicitud registrada en la base de datos. Sincronización con Excel pendiente. Los saldos se actualizarán al confirmar el corte.';
				} catch (error) {
					status.textContent = [401,403].includes(error?.status) ? 'No tienes permiso para reclasificar este abono.' :
						error?.status === 409 ? 'El abono o el saldo cambió. Actualiza el estado de cuenta para revisarlo.' :
						'No se pudo confirmar la operación. Actualiza y revisa los saldos antes de volver a intentarlo.';
				} finally {
					busy = cancel.disabled = false;
					refresh = true;
					cancel.textContent = 'Actualizar estado de cuenta';
					cancel.focus();
				}
			};
			dialog.showModal();
		}

		function receiptModel(lines, address) {
			const model = document.implementation.createDocument(null, 'ReciboPago');
			const original = lines.map(line=>line.querySelector(':scope > ReciboPago')).find(Boolean);
			if (original) {
				model.replaceChild(model.importNode(original, true), model.documentElement);
				return model;
			}
			const root = model.documentElement;
			const movement = lines[0];
			const receipt = xmlDocument.documentElement;
			root.setAttribute('origen', 'cuenta');
			root.setAttribute('lugar', attr(receipt,'desarrollo'));
			root.setAttribute('moneda', attr(receipt,'moneda'));
			const owner = root.appendChild(model.createElement('Propietario'));
			const homes = new Set(lines.map(line=>attr(line,'lote') || address));
			owner.setAttribute('domicilio', homes.size === 1 ? address : [...homes].join(', '));
			const payment = root.appendChild(model.createElement('Pago'));
			for (const key of ['fecha','folio','referencia','metodo','banco','estatus','fechaOperacion','fechaAplicacion','referenciaOperacion','referenciaAplicacion','beneficiario','montoLetra','saldoFavor','porDevolver','devuelto']) {
				const value = attr(movement,key);
				if (value) (['fecha','folio'].includes(key) ? root : payment).setAttribute(key, value);
			}
			const allocation = payment.appendChild(model.createElement('Aplicacion'));
			let cents = 0;
			for (const line of lines) {
				const row = allocation.appendChild(model.createElement('Cuota'));
				row.setAttribute('domicilio', homes.size === 1 ? address : attr(line,'lote'));
				row.setAttribute('concepto', attr(line,'concepto') || 'Abono');
				row.setAttribute('cubierto', attr(line,'monto'));
				if (attr(line,'periodoAplicado')) row.setAttribute('periodo',attr(line,'periodoAplicado'));
				cents += Math.round(Number(attr(line,'monto'))*100);
			}
			const received = attr(movement,'montoRecibido');
			root.setAttribute('titulo',received ? 'RECIBO DE PAGO' : 'APLICACIÓN DEL PAGO');
			payment.setAttribute('monto',received || (cents/100).toFixed(2));
			if (!received) payment.setAttribute('soloAplicado','1');
			return model;
		}

		async function loadReceiptViews() {
			const [summary, full] = await Promise.all(['resumen','recibo_pago'].map(async name =>
				parse(await fetchText('/estado_cuenta/deps/recibo_pago/' + name + '.xslt?v=261228_destino'), name)));
			// El polyfill transforma de forma síncrona, pero carga xsl:import en segundo plano.
			// Resolvemos las plantillas compartidas antes del primer render.
			const ns = 'http://www.w3.org/1999/XSL/Transform';
			const shared = Array.from(full.getElementsByTagNameNS(ns, 'template'))
				.filter(t => t.getAttribute('match') !== '/ReciboPago');
			summary.getElementsByTagNameNS(ns, 'import')[0].replaceWith(...shared.map(t => summary.importNode(t,true)));
			return [summary,full].map(sheet => {
				const processor = new XSLTProcessor();
				processor.importStylesheet(sheet);
				return processor;
			});
		}

		let receiptViews;
		function appendDocuments(view, lines) {
			// El servicio debe entregar sólo comprobantes cotejados y autorizados para este pago.
			const documents = new Map();
			for (const line of lines) {
				for (const node of line.querySelectorAll('Comprobantes > Comprobante[href]')) {
					const href = attr(node,'href');
					if (!href || !/^(https:\/\/|\/)/i.test(href)) continue;
					let url;
					try { url = new URL(href,location.origin); } catch { continue; }
					if (![location.origin,'https://server.neibora.com'].includes(url.origin) || url.username || url.password) continue;
					documents.set(attr(node,'uid') || url.href, url.href);
				}
			}
			let index = 0;
			for (const href of documents.values()) {
				const link = document.createElement('a');
				link.className = 'no-print receipt-evidence';
				link.href = href;
				link.target = '_blank';
				link.rel = 'noopener noreferrer';
				link.textContent = 'Ver comprobante enviado' + (documents.size > 1 ? ' ' + (++index) : '');
				view.append(link);
			}
		}

		async function showReceipt(lines, address) {
			const model = receiptModel(lines, address);
			const dialog = document.createElement('dialog');
			dialog.className = 'payment-receipt';
			dialog.setAttribute('aria-label','Recibo de pago');
			dialog.innerHTML = '<header><strong>Recibo de pago</strong><button type="button">Cerrar</button></header>' +
				'<div class="receipt-view" aria-live="polite">Cargando recibo…</div>' +
				'<footer class="no-print" hidden><button type="button">Ver documento</button><button type="button" hidden></button></footer>';
			const [close, toggle, action] = dialog.querySelectorAll('button');
			const applications = !demo && neiboraUid(xmlDocument.querySelector('cartera > lote')) ?
				lines.filter(line => attr(line,'aplicacionId') && Number(attr(line,'monto')) > 0) : [];
			const view = dialog.querySelector('.receipt-view');
			close.onclick = () => dialog.close();
			dialog.addEventListener('close',()=>dialog.remove(),{once:true});
			document.body.append(dialog);
			dialog.showModal();
			try {
				receiptViews ??= loadReceiptViews();
				const views = await receiptViews;
				if (!dialog.open) return;
				const display = full => {
					const fragment = views[Number(full)].transformToFragment(model,document);
					if (!fragment?.firstElementChild) throw Error('Vista de recibo vacía');
					view.replaceChildren(fragment);
					appendDocuments(view,lines);
					if (demo) view.prepend('DEMOSTRACIÓN · SIN VALIDEZ');
					dialog.classList.toggle('full-document', full);
					toggle.textContent = full ? 'Ver resumen' : 'Ver documento';
					action.hidden = !full && !applications.length;
					action.textContent = full ? 'Imprimir recibo' : 'Reclasificar';
					action.onclick = full ? () => window.print() : () => reclassify(applications);
					if (full) action.removeAttribute('aria-haspopup');
					else action.setAttribute('aria-haspopup','dialog');
					dialog.scrollTop = 0;
				};
				display(false);
				toggle.onclick = () => display(!dialog.classList.contains('full-document'));
				toggle.parentElement.hidden = false;
			} catch (error) {
				receiptViews = null;
				view.textContent = 'No se pudo abrir el recibo. Cierra esta ventana y vuelve a intentarlo.';
				console.error(error);
			}
		}

		function render(unidad) {
			var processor = new XSLTProcessor();
			processor.importStylesheet(xsltDocument);
			processor.setParameter(null, "unidad", unidad);
			host.replaceChildren(processor.transformToFragment(xmlDocument, document));
			activateScripts(host);
			const statement = host.querySelector('.account-app');
			if (!statement) throw Error('No hay estado de cuenta disponible.');
			statement.addEventListener('click', event => {
				const link = event.target.closest('a[data-receipt]');
				if (!link) return;
				event.preventDefault();
				event.stopPropagation();
				const lines = payments.get(link.dataset.receipt);
				if (lines) showReceipt(lines, link.dataset.address);
			});
			if (!fromPlan && history.replaceState) {
				var url = new URL(location.href);
				url.searchParams.set("unidad", unidad);
				url.hash = "";
				history.replaceState(null, "", url.pathname + url.search);
			}
		}

		function fillPicker() {
			var lots = Array.prototype.slice.call(xmlDocument.querySelectorAll("cartera > lote"));
			if (fromPlan) {
				const matches = lots.filter(lot => uid ? (legacyUid ? lot.getAttribute('uid') === uid : neiboraUid(lot) === uid) :
					normalize(lot.getAttribute('calle')) === street && normalize(lot.getAttribute('numero')) === number);
				if (lots.length !== 1 || normalize(xmlDocument.documentElement.getAttribute('desarrollo')) !== development ||
					matches.length !== 1 || !matches[0].getAttribute('id')) {
					throw new Error('No se encontró una cuenta única para este domicilio en la cartera autorizada.');
				}
				if ((legacyUid || !uid) && neiboraUid(matches[0])) {
					const canonical = address(matches[0]);
					if (canonical) history.replaceState(history.state,'',canonical.href);
				}
				selectAccount(matches[0]);
				const home = matches[0];
				const manage = picker.parentElement.querySelector('.manage-home');
				if (manage && neiboraUid(home) && development === 'cantabria') {
					manage.href = '/actualizacion_domicilio/#' + neiboraUid(home);
					manage.hidden = false;
				}
				sourceState.textContent = 'Corte ' + (xmlDocument.querySelector('cartera').getAttribute('fecha-corte') || 'actual');
				render(matches[0].getAttribute('id'));
				return;
			}
			picker.disabled = false;
			picker.replaceChildren();
			lots.sort(function (a, b) {
				return a.getAttribute("calle").localeCompare(b.getAttribute("calle"), "es", { numeric: true }) ||
					a.getAttribute("numero").localeCompare(b.getAttribute("numero"), "es", { numeric: true });
			});
			lots.forEach(function (lot) {
				var option = document.createElement("option");
				var balance = Number(lot.getAttribute("saldo") || 0);
				option.value = lot.getAttribute("id");
				option.textContent = lot.getAttribute("calle") + " " + lot.getAttribute("numero") +
					(balance > 0 ? " · debe $" + balance.toLocaleString("es-MX", { minimumFractionDigits: 2 }) : "");
				picker.appendChild(option);
			});
			var requested = new URLSearchParams(location.search).get("unidad");
			var initial = requested && lots.some(function (lot) { return lot.getAttribute("id") === requested; })
				? requested
				: (lots.some(function (lot) { return lot.getAttribute("id") === "30"; }) ? "30" : lots[0].getAttribute("id"));
			picker.value = initial;
			sourceState.textContent = (lots.length + " unidades de ejemplo · corte ") +
				(xmlDocument.querySelector("cartera").getAttribute("fecha-corte") || "actual");
			render(initial);
		}

		async function loadPortfolio() {
			if (!fromPlan) return parse(await fetchText("../estado_resultados/ejemplo.xml"), "El XML");
			if (!valid) throw new Error('El enlace de la vivienda está incompleto o no es válido.');
			await xover.ready;
			if (xo.session.status !== 'authorized') return null;
			const store = xover.stores.seed;
			if (resumed) await store.fetch({cache:'no-store'});
			else await store.ready;
			return store.document;
		}

		Promise.all([
			loadPortfolio(),
			fetchText("estado_cuenta.xslt?v=261228_recibo")
		]).then(function (sources) {
			if (!host.isConnected) return;
			if (!sources[0]) {
				sourceState.textContent = '';
				status.textContent = 'Inicia sesión para consultar el estado de cuenta de esta unidad.';
				return;
			}
			xmlDocument = sources[0].cloneNode(true);
			orderOperations();
			indexPayments();
			xsltDocument = parse(sources[1], "El XSLT");
			fillPicker();
			if (demo) picker.addEventListener("change", function () { render(this.value); });
		}).catch(function (error) {
			if (!host.isConnected) return;
			if (demo) picker.disabled = true;
			sourceState.textContent = "Cuenta no disponible";
			status.classList.add("error");
			status.innerHTML = '<div><span class="material-icons">error_outline</span>No fue posible cargar el estado de cuenta.<br><small></small></div>';
			status.querySelector("small").textContent = error?.message || "Comprueba tu acceso en el portal.";
		});
	}
}());
