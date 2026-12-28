////xo.listener.on('error', function () {
////    if (!(this instanceof HTMLImageElement)) return;
////    this.appendBefore(this.ownerDocument.createComment(`No se pudo descargar ${this.getAttribute("src")}`));
////    let svg = this.replaceWith(xo.xml.createNode(`<html:div class="p-4 m-2"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-image" viewBox="0 0 16 16">
////  <path d="M6.002 5.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z"/>
////  <path d="M2.002 1a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V3a2 2 0 0 0-2-2h-12zm12 1a1 1 0 0 1 1 1v6.5l-3.777-1.947a.5.5 0 0 0-.577.093l-3.71 3.71-2.66-1.772a.5.5 0 0 0-.63.062L1.002 12V3a1 1 0 0 1 1-1h12z"/>
////</svg></html:div>`))
////    svg.style.background = `repeating-linear-gradient( 55deg, rgba(0, 0, 0, 0.2), rgba(0, 0, 0, 0.2) 9px, rgba(0, 0, 1, 0.3) 9px, rgba(0, 0, 1, 0.3) 18px)`;
////})

xover.listener.on('beforeHashChange', function (new_hash, old_hash) {
    if (!['#', ''].includes(old_hash) && ["#aviso_privacidad", "#codigo_etica", "#terminos_condiciones"].includes(new_hash)) {
        event.preventDefault();
        if (xo.site.active == old_hash) {
            history.state.seed = new_hash;
        }
        xo.site.active = new_hash;
    }
})

xo.listener.on('beforeTransform::root[data]', function () {
    this.select(`/root/*[not(self::data)]|root/comment()|root/data[comment='disabled']`).remove()
})

xo.listener.on('fetch::root[data[not(comment)]]', function () {
    this.select(`/root/data[not(comment)]`).forEach(data => data.append(xo.xml.createNode("<comment/>")))
})

xo.listener.on('fetch::root[data/@name="telefono"]', function () {
    let phone = this.selectFirst(`/root/data[@name="telefono"]/value/text()`);
    xo.session.phone = phone;
})

xo.listener.on('error::[xo-stylesheet=desarrollos-info.xslt] section .row img', function () {
    this.closest('.row').remove()
})

xo.listener.on('error', function () {
    if (this.style) this.style.background = `repeating-linear-gradient( 55deg, rgba(0, 0, 0, 0.2), rgba(0, 0, 0, 0.2) 9px, rgba(0, 0, 1, 0.3) 9px, rgba(0, 0, 1, 0.3) 18px );`;
})

xo.listener.on('render::desarrollos-info.xslt', async function () {
    let active_map = document.querySelector("#map.in-viewport");
    if (active_map) {
        await initMap();
        await xo.delay(500);
        active_map.scrollIntoView();
    } else {
        window.scrollTo({ left: 0, top: 0 });
    }
})

xo.listener.on('beforeSet::data/value/text()', function ({ value, old }) {
    let new_text = value.toString()
    if (new_text.indexOf(':') == -1) {
        let title = old.substring(0, old.indexOf(':') + 1);
        new_text = `${title}${new_text}`
        value.textContent = new_text
    }
})

xo.listener.on('change::session:edit', function ({ value: editing }) {
    if (editing) {
        let store = new xo.Store(xo.stores.seed.document, { tag: `${xo.stores.seed.tag}~edit` });
        store.addStylesheet({
            "href": "resx-editor.xslt",
            "target": "body"
            , "action": "append"
        });
        store.render();
    }
})

xo.listener.on('click::div.list-group > a', function () {
    let selection = this.getAttribute("href");
    for (let component of this.closest(".carousel-container").querySelectorAll(".carousel")) {
        component.carousel && component.carousel.pause && component.carousel.pause()
        delete component.carousel;
        if (component.parentNode.matches(selection)) {
            initialize_carousel(component)
        }
    }
})

// El UID de navegación lo asigna el servidor. No generar ni convertir claves internas.
window.neiboraUid = function (record) {
  const read = key => record?.getAttribute?.(key) ?? record?.[key];
  for (const field of ['uid','UID','uuid','UUID']) {
    const value = String(read(field) || '').trim().toLowerCase();
    if (/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value) && !/^0+(-0+)+$/.test(value)) return value;
  }
  return '';
};

// Un único indicador por consulta principal. Los trackers de otros componentes se conservan.
;(() => {
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = '/estado_cuenta/deps/portal/spinner.css?v=261227_loader3';
  document.head.append(css);

  window.portalSpinner = function (message) {
    const node = document.createElement('px-loader');
    node.setAttribute('role','status');
    node.dataset.loadingMessage = message;
    return node;
  };

  xo.listener.on('beforeFetch', ({request, searchParams, target, event}) => {
    if (!request || !document.body || event.defaultPrevented || [...request.trackers].some(node => node?.localName === 'px-loader')) return;
    const seed = xo.site.seed;
    const source = request.source || target?.source;
    const from = searchParams?.get('FROM');
    const main = seed && (request.tags.has(seed) || source?.tag === seed || source?.tags?.has(seed));
    const map = from === 'Platform.loteador' && searchParams.get('@coto') === seed?.replace(/^#/, '');
    const menu = from === 'Platform.MenuWeb' && location.pathname === '/portal/';
    if (!main && !map && !menu) return;
    if (!from && !document.querySelector('[xo-source="seed"]')) return;

    const template = document.querySelector('template[data-loading-message]');
    const title = document.title.replace(/^Neibora\s*[-·]\s*/i, '').trim();
    const message = template?.dataset.loadingMessage || (title ? 'Cargando ' + title + '…' : 'Cargando…');
    // La vista conserva su indicador hasta terminar de renderizar.
    const inline = [...document.querySelectorAll('px-loader:not(.portal-request-spinner)')].find(el => el.getClientRects().length);
    const node = inline || window.portalSpinner(message);
    if (!inline) {
      node.classList.add('portal-request-spinner');
      (document.fullscreenElement || document.body).append(node);
    }
    request.trackers.add(node);
    function finish() {
      request.trackers.delete(node);
      if (!inline) node.remove();
    }
    // Incluye abortos, caché y cancelaciones que no alcanzan el 100 %.
    request.fetching.then(finish, finish);
  });
})();

xo.listener.silence('root/data[@name="pin"]/value/text()');

function xo_progress_listener({ status, percent }) {
  this.classList.add('aborted')
}
xo.listener.on('progress?status=499::progress', xo_progress_listener)

function initialize_carousel() {
    for (let target_carousel of document.querySelectorAll(".tab-pane.active .carousel, .desarrollo-info .carousel ")) {
        target_carousel.carousel = target_carousel.carousel || new bootstrap.Carousel(target_carousel, {
            interval: 5000
        });

        target_carousel.carousel.cycle();
    }
}

function saveXMLToFile(xmlContent, fileName) {
    var link = document.createElement('a');
    link.href = 'data:text/xml;charset=utf-8,' + encodeURIComponent(xmlContent);
    link.download = fileName;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}


function saveResx(scope) {
    let xml = scope.cloneNode(true);
    xml.select(`//@xo:*|//@state:*`).remove();
    saveXMLToFile(xml.toString(), 'file.resx')
}

function formatPhoneNumber(number) {
    const cleaned = String(number).replace(/\D/g, '');

    if (cleaned.length === 10) {
        return `${cleaned.slice(0, 3)}-${cleaned.slice(3, 6)}-${cleaned.slice(6)}`;
    }

    return cleaned;
}

Phone = () => formatPhoneNumber(xo.session.phone || "");

let pendingSessionReload;

function hasPendingDialogs() {
    return [...document.querySelectorAll('dialog[open], [role="dialog"]')].some(dialog => {
        if (dialog.matches('dialog[open]')) return true;
        return dialog.checkVisibility ? dialog.checkVisibility() : dialog.getClientRects().length > 0;
    })
}

function dialogsResolved() {
    return !hasPendingDialogs()
}

async function reloadWhenDialogsClose() {
    if (pendingSessionReload) return pendingSessionReload;
    pendingSessionReload = (async function () {
        await xo.delay(1);
        await xover.suspense('dialogsResolved');
        location.reload()
    })();
    return pendingSessionReload;
}

xo.listener.on('change::#session:authorization', function () {
    if (window.portalUidLogin?.waiting) return;
    return reloadWhenDialogsClose()
})

xo.listener.on('logout', function () {
    window.loteador && window.loteador.limpiar()
    xover.stores.seed.clear()
})

xo.listener.on('Response:reject?response.response_value.message', function ({ response }) {
    for (let container of [document.querySelector('.toast-container')]) {
        container.replaceContent(HTML(`<div class="toast align-items-center text-bg-danger" role="alert" aria-live="assertive" aria-atomic="true">
  <div class="d-flex">
    <div class="toast-body">
      ${response.response_value.message}
    </div>
    <button type="button" class="btn-close me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
  </div>
</div>`))
        container.dispatch('show')
    }
    event.preventDefault()
    event.stopPropagation()
})

xo.listener.on(`show::.toast-container`, function () {
    for (let toastTrigger of this.findAll('.toast')) {
        const toast = new bootstrap.Toast(toastTrigger);
        toast.show();
    }
})

async function updateTunnel() {
	 try {
			let gist = xover.manifest.session.gist;
			if (!gist) return false;
			await fetch(gist)
				 .then(res => res.text())
				 .then(gist => xover.session.server = gist["tunnel"] || gist)
			if (!xover.session.server) xover.session.server = prompt("Proporcione la dirección del túnel")
	 } catch (e) {
			console.error(e)
	 }
}
function image_manager() {
  let new_src = `/assets/img/logo_vertical.png`;
	let src = this.src || '';
  if (src && new xover.URL(src).filename === "logo.png" && src != new_src) {
    this.src = new_src;
  }
}
xo.listener.on('error::img', image_manager)

xover.listener.on('NetworkError', function ({ url }) {
    createToast({
        header: "Error de red"
        , body: `No se pudo acceder al servidor ${url.host}`
    })
})


function createToast({ header, body }) {
    const toast = document.createElement('div');
    toast.innerHTML = `
        <div class="toast show position-fixed bottom-0 end-0 m-3" style="z-index: 9999;">
            <div class="toast-header">
                <strong class="me-auto">${header || 'Aviso'}</strong>
                <button type="button" class="btn-close" data-bs-dismiss="toast"></button>
            </div>
            <div class="toast-body">${body}</div>
        </div>
    `;
    document.body.appendChild(toast);
    return toast;
}
