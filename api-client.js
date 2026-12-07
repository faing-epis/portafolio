// Adaptador transparente /api/* -> Google Apps Script Web App (para GitHub Pages y modo estático)
(() => {
  const SESSION_KEY = 'epis_gas_session';
  const OVERRIDE_KEY = 'epis_gas_api_url';

  try {
    const qs = new URLSearchParams(window.location.search);
    const gasParam = qs.get('gasUrl');
    if (gasParam === 'off') {
      localStorage.removeItem(OVERRIDE_KEY);
    } else if (gasParam && gasParam.startsWith('https://script.google.com/')) {
      localStorage.setItem(OVERRIDE_KEY, gasParam.trim());
    }
  } catch {}

  function resolveGasUrl() {
    try {
      const ov = localStorage.getItem(OVERRIDE_KEY);
      if (ov && ov.startsWith('https://')) return ov.trim();
    } catch {}
    return String(window.EPIS_CONFIG?.GAS_API_URL || '').trim();
  }

  const nativeFetch = window.fetch.bind(window);

  window.fetch = async (input, init = {}) => {
    const rawUrl = typeof input === 'string' ? input : input?.url || '';
    const gasUrl = resolveGasUrl();

    if (!gasUrl || !rawUrl.startsWith('/api/')) {
      return nativeFetch(input, init);
    }

    const parsedUrl = new URL(rawUrl, window.location.origin);
    const query = {};
    parsedUrl.searchParams.forEach((v, k) => {
      query[k] = v;
    });

    const method = String(init?.method || 'GET').toUpperCase();
    let body = null;
    if (init?.body !== undefined && init?.body !== null) {
      if (typeof init.body === 'string') {
        try { body = JSON.parse(init.body); } catch { body = init.body; }
      } else {
        body = init.body;
      }
    }

    let token = '';
    try { token = localStorage.getItem(SESSION_KEY) || ''; } catch {}
    const portalBaseUrl = `${window.location.origin}${window.location.pathname.replace(/\/[^/]*$/, '')}`;

    const res = await nativeFetch(gasUrl, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        route: parsedUrl.pathname,
        method,
        query,
        body,
        token,
        portalBaseUrl
      })
    });

    const text = await res.text();
    let envelope = null;
    try {
      envelope = JSON.parse(text);
    } catch {
      return new Response(
        JSON.stringify({
          success: false,
          message: 'Apps Script no devolvió JSON válido. Verifica que esté implementado como "Ejecutar como: Yo" y "Quién tiene acceso: Cualquier usuario".'
        }),
        { status: 502, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
      );
    }

    try {
      if (envelope.sessionToken) localStorage.setItem(SESSION_KEY, envelope.sessionToken);
      if (envelope.clearSession) localStorage.removeItem(SESSION_KEY);
    } catch {}

    const payload = envelope.data !== undefined ? envelope.data : envelope;
    const status = Number(envelope.status || (payload?.success === false ? 400 : 200));

    return new Response(JSON.stringify(payload), {
      status,
      headers: { 'Content-Type': 'application/json; charset=utf-8' }
    });
  };
})();
