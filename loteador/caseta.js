(() => {
  'use strict';

  const frontend = 'https://neibora.com';
  if (location.origin !== frontend) return;
  const endpoint = 'https://srvdell.tail5b9327.ts.net/home-assistant/cantabria/caseta';
  const refreshInterval = 8000;
  let pendingOrder;

  function authorization() {
    const session = window.xover?.session;
    if (session?.status !== 'authorized' || !session.server) return null;
    const server = new URL(session.server, location.href);
    if (server.origin !== 'https://server.neibora.com') return null;
    const username = session.user_login;
    const header = session.authorization || session.id_token || '';
    if (typeof username !== 'string' || !username.trim() || typeof header !== 'string') return null;
    let token = /^Bearer (\S+)$/i.exec(header)?.[1] || header;
    if (/^Basic /i.test(header)) {
      try {
        const credential = atob(header.slice(6));
        const delimiter = credential.indexOf(':');
        if (delimiter < 0 || credential.slice(0, delimiter) !== username) return null;
        token = credential.slice(delimiter + 1);
      } catch {
        return null;
      }
    }
    if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token || '')) return null;
    return { username, token };
  }

  async function request(credential, state) {
    const headers = {
      Accept: 'application/json',
      Authentication: 'Bearer ' + credential.token,
      Username: credential.username
    };
    if (state) headers['Content-Type'] = 'application/json';
    // The generic XOver transport can replay requests on an authentication error.
    const response = await fetch(endpoint, {
      method: state ? 'POST' : 'GET', headers,
      body: state ? JSON.stringify({ state }) : undefined,
      redirect: 'error', cache: 'no-store', credentials: 'omit',
      signal: AbortSignal.timeout(12000)
    });
    if (!response.ok) throw response;
    const result = await response.json();
    if (!['on', 'off'].includes(result?.state) || typeof result.observedAt !== 'string' ||
        !Number.isFinite(Date.parse(result.observedAt))) throw new Error('Estado sin confirmar');
    return result;
  }

  function render(details, polygon, isSelected) {
    const heading = document.createElement('h5');
    heading.textContent = 'Caseta Cantabria (C1)';
    const figure = document.createElement('div');
    figure.className = 'col-12 image';
    figure.append(polygon);
    details.replaceChildren(figure, heading);

    const credential = authorization();
    if (!credential) {
      const signIn = document.createElement('p');
      signIn.textContent = 'Inicia sesión con Google en Neibora para consultar el relé.';
      details.append(signIn);
      return;
    }

    const controls = document.createElement('div');
    controls.setAttribute('data-caseta-controls', '');
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    const action = document.createElement('button');
    action.type = 'button';
    action.className = 'btn btn-primary';
    action.textContent = 'Control del relé';
    action.disabled = true;
    controls.append(status, action);
    details.append(controls);

    let confirmed;
    let timer;
    const current = () => {
      if (!controls.isConnected || !isSelected()) return false;
      const active = authorization();
      return active?.token === credential.token && active.username === credential.username;
    };

    function showState(result) {
      confirmed = result.state;
      action.textContent = confirmed === 'on' ? 'Apagar' : 'Encender';
      status.textContent = confirmed === 'on' ? 'Relé encendido.' : 'Relé apagado.';
    }

    function showError(error, ordering = false) {
      confirmed = undefined;
      action.disabled = true;
      if (error.status === 401) status.textContent = 'Tu sesión venció. Vuelve a iniciar sesión.';
      else if (error.status === 403) status.textContent = 'Tu cuenta no tiene permiso para controlar la caseta.';
      else if (ordering) status.textContent = 'No se pudo confirmar la orden. Volviendo a consultar el estado…';
      else status.textContent = 'Caseta desconectada. Buscando conexión…';
      if (error.status !== 401 && error.status !== 403) scheduleRead();
    }

    function scheduleRead() {
      clearTimeout(timer);
      if (current()) timer = setTimeout(read, refreshInterval);
    }

    async function read() {
      if (!current()) return;
      action.disabled = true;
      try {
        await pendingOrder?.catch(() => {});
        if (!current()) return;
        if (!navigator.onLine) throw new Error('Sin conexión');
        const result = await request(credential);
        if (!current()) return;
        showState(result);
        action.disabled = result.canWrite !== true;
        if (action.disabled) status.textContent += ' La escritura está deshabilitada.';
        scheduleRead();
      } catch (error) {
        if (current()) showError(error);
      }
    }

    action.addEventListener('click', async () => {
      if (!current() || !confirmed || action.disabled || pendingOrder) return;
      clearTimeout(timer);
      const desired = confirmed === 'on' ? 'off' : 'on';
      action.disabled = true;
      status.textContent = 'Esperando confirmación…';
      pendingOrder = request(credential, desired);
      try {
        const result = await pendingOrder;
        if (!current()) return;
        showState(result);
        if (result.state !== desired) status.textContent += ' El equipo devolvió un estado distinto al solicitado.';
        scheduleRead();
      } catch (error) {
        if (current()) showError(error, true);
      } finally {
        pendingOrder = undefined;
      }
    });
    status.textContent = 'Consultando estado…';
    read();
  }

  window.addEventListener('logout', () => document.querySelector('#Detalles [data-caseta-controls]')?.remove());
  window.loteadorCaseta = { render };
})();
