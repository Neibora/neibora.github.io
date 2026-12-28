async function openPortalLogin(button) {
    const menu = button?.closest('details');
    if (menu) menu.open = false;
    let dialog = document.querySelector('dialog.portal-login-dialog');
    if (dialog) { dialog.showModal(); return; }
    dialog = document.createElement('dialog');
    dialog.className = 'portal-login-dialog';
    dialog.setAttribute('aria-label', 'Iniciar sesión');
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'portal-login-close';
    close.textContent = '×';
    close.setAttribute('aria-label', 'Cerrar');
    close.style.fontSize = '1.25rem';
    close.onclick = () => dialog.close();
    const content = document.createElement('section');
    dialog.append(close, content);
    // xover reopens newly appended dialogs to enable the modal backdrop.
    dialog.addEventListener('close', () => { if (!dialog.open) dialog.remove(); });
    (document.fullscreenElement || document.body).append(dialog);
    dialog.showModal();
    const card = xo.manifest.sources['#login'] === '/estado_cuenta/deps/portal/login.xml';
    content.textContent = 'Cargando inicio de sesión…';
    try {
        if (card) {
            // A late pageshow clears stale authorizations with null. Keep the
            // in-flight login from this dialog until its own request settles.
            const protectLogin = event => {
                if (event.detail.old === 'authorizing' && event.detail.value === null) event.preventDefault();
            };
            window.addEventListener('beforeChange::#session:status', protectLogin);
            dialog.addEventListener('close', () => {
                if (!dialog.open) window.removeEventListener('beforeChange::#session:status', protectLogin);
            });
            content.className = 'login';
            await xover.stores['#login'].render();
        } else {
            await xover.stores['#login'].render({target: content, href: '/login.xslt'});
        }
        dialog.querySelector('#username')?.focus();
    } catch (error) {
        content.textContent = 'No se pudo cargar el formulario. Cierra esta ventana y vuelve a intentarlo.';
        console.error('No se pudo mostrar el inicio de sesión.', error);
    }
}
xover.listener.on('login', function () {
    if (xover.session.status === 'authorized') document.querySelector('dialog.portal-login-dialog')?.close();
});

// Una espera compartida por enlace. XOver reanuda las solicitudes HTTP 401
// por su cuenta. Aquí se suspenden las consultas que aún no han empezado.
if (!window.portalUidLogin) {
    let pending;
    function hasUid() {
        const params = new URLSearchParams(location.search);
        return ['@uid','uid','uuid'].some(key => params.get(key)?.trim()) ||
            /^#(?:\d+|[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12})$/i.test(location.hash);
    }
    const authorized = () => xo.session.status === 'authorized' &&
        !!xo.session.user_login && xo.session.user_login !== 'guest';
    function checkSession() {
        if (pending && (pending.route !== location.href || authorized())) {
            const previous = pending;
            pending = null;
            previous.resume(previous.route === location.href && authorized());
        }
        if (authorized()) return true;
        if (!hasUid()) return false;
        if (!pending) pending = xover.ensureSuspense({route:location.href});
        const waiting = pending.suspense;
        if (!pending.prompted && xo.session.status !== 'authorizing' && document.body) {
            pending.prompted = true;
            openPortalLogin();
        }
        return waiting;
    }
    function expired() {
        if (!hasUid() || xo.session.status === 'authorizing') return;
        if (xo.session.status === 'authorized') xo.session.status = 'unauthorized';
        setTimeout(checkSession, 0);
    }
    window.portalUidLogin = { checkSession, expired, hasUid, get waiting() { return !!pending; } };
    for (const event of ['pageshow','hashchange','popstate','logout','login','beforeChange::#session:status']) {
        window.addEventListener(event, () => setTimeout(checkSession, 0));
    }
    xo.listener.on('Response:failure?status=401', ({request}) => {
        if (request?.settings?.authentication === '#login' &&
            request.url?.origin === xo.URL(xo.manifest.server.login).origin) expired();
    });
    Promise.resolve(xo.ready).then(() => {
        checkSession();
        window.dispatchEvent(new Event('portal-session-ready'));
    });
}
