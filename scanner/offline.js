const status = document.querySelector('#offline-status');
function show(text) {
  if (status) status.textContent = text;
}

async function prepareOffline() {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) {
    show('Uso sin conexión no disponible en este navegador');
    return;
  }
  const script = new URL('./sw.js', import.meta.url);
  const scope = new URL('./', script).href;
  const registration = await navigator.serviceWorker.register(script, {scope, updateViaCache: 'none'});
  if (registration.scope !== scope) throw new Error('Ámbito de escáner incorrecto');
  const ready = () => show('Listo para usar sin conexión');
  if (registration.active?.state === 'activated') ready();
  else show('Preparando el escáner para usar sin conexión…');
  const watch = worker => {
    if (!worker) return;
    function changed() {
      if (worker.state === 'activated') ready();
      if (worker.state === 'redundant' && !registration.active) {
        show('Carga incompleta. Vuelve a abrir el escáner con conexión.');
      }
    }
    worker.addEventListener('statechange', changed);
    changed();
  };
  watch(registration.installing || registration.waiting || registration.active);
  registration.addEventListener('updatefound', () => watch(registration.installing));
}

prepareOffline().catch(() => show('Conéctate y recarga para preparar el modo sin conexión'));
