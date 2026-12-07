const CACHE = 'ink-iron-v2';
const CACHE_DATE_HEADER = 'X-Ink-Iron-Cached-At';
const BASE = [
  '/',
  '/manifest.webmanifest',
  '/icono-192.png',
  '/icono-512.png',
  '/react/',
  '/vue/',
  '/angular/'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    await guardarBase();
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(
      names
        .filter((name) => name.startsWith('ink-iron-') && name !== CACHE)
        .map((name) => caches.delete(name))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('authorization')) return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('modulo-pago')) return;

  if (request.mode === 'navigate') {
    event.respondWith(primeroRed(request));
    return;
  }

  if (request.destination || url.pathname.includes('/assets/')) {
    event.respondWith(primeroCache(request));
  }
});

self.addEventListener('message', (event) => {
  if (event.data?.type !== 'CHECK_OFFLINE_STATUS') return;

  event.waitUntil((async () => {
    const port = event.ports[0];
    if (!port) return;

    try {
      const probe = new URL('/', self.location.origin);
      probe.searchParams.set('__pwa_network_check', String(Date.now()));
      const response = await fetch(probe, { cache: 'no-store' });
      if (!response.ok) throw new Error('Network check failed');

      port.postMessage({ online: true, cachedAt: null });
    } catch {
      const cachedPage = await caches.match('/');
      port.postMessage({
        online: false,
        cachedAt: cachedPage?.headers.get(CACHE_DATE_HEADER) ?? null
      });
    }
  })());
});

async function guardarBase() {
  const cache = await caches.open(CACHE);
  const pages = [];

  for (const path of BASE) {
    try {
      const response = await fetch(path, { cache: 'reload' });
      if (!response.ok) throw new Error(`No se pudo precargar ${path}: ${response.status}`);

      const stampedResponse = await marcarCopia(response);
      await cache.put(path, stampedResponse.clone());
      if (path === '/' || path.endsWith('/')) pages.push({ path, response: stampedResponse });
    } catch (error) {
      console.error(`Error al precargar ${path}:`, error);
      if (path === '/') throw error;
    }
  }

  const assetPaths = new Set();
  for (const page of pages) {
    const html = await page.response.clone().text();
    const references = html.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/gi);
    for (const [, reference] of references) {
      const asset = new URL(reference, new URL(page.path, self.location.origin));
      if (asset.origin !== self.location.origin) continue;
      if (!/\.(?:js|css|mjs|svg|png|jpe?g|webp|ico|woff2?)$/i.test(asset.pathname)) continue;
      assetPaths.add(asset.pathname);
    }
  }

  await Promise.all([...assetPaths].map(async (path) => {
    try {
      const response = await fetch(path, { cache: 'reload' });
      if (!response.ok) throw new Error(`No se pudo precargar ${path}: ${response.status}`);
      await cache.put(path, await marcarCopia(response));
    } catch (error) {
      console.error(`Error al precargar el recurso ${path}:`, error);
    }
  }));
}

async function marcarCopia(response) {
  const headers = new Headers(response.headers);
  headers.set(CACHE_DATE_HEADER, new Date().toISOString());
  return new Response(response.clone().body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

async function primeroCache(request) {
  const cached = await caches.match(request, { ignoreVary: true });
  if (cached) return cached;

  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(CACHE);
    await cache.put(request, await marcarCopia(response));
  }
  return response;
}

async function primeroRed(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE);
      await cache.put(request, await marcarCopia(response));
    }
    return response;
  } catch {
    const cached = await caches.match(request, { ignoreVary: true })
      ?? (request.mode === 'navigate' ? await caches.match('/') : undefined);
    return cached ?? Response.error();
  }
}
