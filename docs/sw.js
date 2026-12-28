// Guarda a página e os mapas para uso sem sinal.
// Os .pmtiles são lidos aos pedaços (cabeçalho Range): com o arquivo inteiro guardado, o pedaço sai daqui.
const versao = 'nav-2';
const MAPAS = 'mapas-v1';
const PAGINA = ['./', 'index.html', 'app.js?v=1', 'estilo.css?v=1', 'vendor/maplibre-gl.css?v=1', 'vendor/pmtiles.js?v=1',
  'vendor/maplibre-gl.mjs', 'vendor/maplibre-gl-worker.mjs', 'vendor/maplibre-gl-shared.mjs',
  'dados/estilo-base.json', 'dados/legenda.json', 'dados/trajeto-demo.json', 'manifest.webmanifest', 'icone.svg',
  'icones/light.json', 'icones/light.png', 'icones/light@2x.json', 'icones/light@2x.png',
  ...['Regular', 'Medium', 'Italic'].flatMap(f => ['0-255', '256-511', '8192-8447'].map(r => `fontes/Noto%20Sans%20${f}/${r}.pbf`))];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(versao).then(c => c.addAll(PAGINA)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== versao && k !== MAPAS) await caches.delete(k);
    await self.clients.claim();
  })());
});

async function pedaco(req) {
  const guardado = await (await caches.open(MAPAS)).match(req.url);
  const faixa = req.headers.get('range');
  if (!guardado) return fetch(req);
  if (!faixa) return guardado;
  const corpo = await guardado.blob();
  const [, a, b] = faixa.match(/bytes=(\d+)-(\d*)/) || [];
  const ini = +a, fim = b ? Math.min(+b, corpo.size - 1) : corpo.size - 1;
  const cab = { 'Content-Type': 'application/octet-stream', 'Content-Range': `bytes ${ini}-${fim}/${corpo.size}`,
    'Content-Length': String(fim - ini + 1), 'Accept-Ranges': 'bytes' };
  const etag = guardado.headers.get('etag');
  if (etag) cab.ETag = etag;
  return new Response(corpo.slice(ini, fim + 1), { status: 206, headers: cab });
}

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || e.request.method !== 'GET') return;
  if (url.pathname.endsWith('.pmtiles')) { e.respondWith(pedaco(e.request)); return; }
  // Página: rede primeiro (para pegar versão nova), guardado se faltar sinal.
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copia = r.clone(); caches.open(versao).then(c => c.put(e.request, copia)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })
    .then(r => r || (e.request.mode === 'navigate' ? caches.match('index.html') : new Response('', { status: 404 })))));
});
