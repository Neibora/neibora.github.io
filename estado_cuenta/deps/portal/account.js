async function openPortalLogin(button) {
    button.closest('details').open = false;
    let dialog = document.querySelector('dialog.portal-login-dialog');
    if (dialog) { dialog.showModal(); return; }
    dialog = document.createElement('dialog');
    dialog.className = 'portal-login-dialog';
    dialog.setAttribute('aria-label', 'Iniciar sesión');
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'portal-login-close';
    close.textContent = 'Cerrar';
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
