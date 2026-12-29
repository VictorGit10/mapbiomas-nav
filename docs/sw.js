// Guarda a página e os mapas para uso sem sinal.
// Os .pmtiles são lidos aos pedaços (cabeçalho Range): com o arquivo inteiro guardado, o pedaço sai daqui.
const versao = 'nav-10';
const MAPAS = 'mapas-v2';          // o mesmo nome de CACHE_MAPAS no app.js
const PAGINA = ['./', 'index.html', 'app.js?v=8', 'fisica.js?v=8', 'bussola.js?v=8', 'declinacao.js?v=8', 'registro.js?v=8', 'estilo.css?v=8', 'vendor/maplibre-gl.css?v=8', 'vendor/pmtiles.js?v=8',
  'vendor/maplibre-gl.mjs', 'vendor/maplibre-gl-worker.mjs', 'vendor/maplibre-gl-shared.mjs',
  'dados/estilo-base.json', 'dados/estilo-escuro.json', 'dados/legenda.json', 'dados/regioes.json', 'dados/goiania-inhumas/trajeto-demo.json', 'dados/goiania-inhumas/classes.json', 'dados/caldas-novas/classes.json', 'manifest.webmanifest', 'icone.svg',
  'icones/light.json', 'icones/light.png', 'icones/light@2x.json', 'icones/light@2x.png',
  'icones/dark.json', 'icones/dark.png', 'icones/dark@2x.json', 'icones/dark@2x.png',
  ...['Regular', 'Medium', 'Italic'].flatMap(f => ['0-255', '256-511', '8192-8447'].map(r => `fontes/Noto%20Sans%20${f}/${r}.pbf`))];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(versao).then(c => c.addAll(PAGINA)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    // Só os caches desta página: o endereço victorgit10.github.io é compartilhado com outros sites.
    for (const k of await caches.keys()) if (k.startsWith('nav-') && k !== versao) await caches.delete(k);
    await self.clients.claim();
  })());
});

// Arquivos de mapa já abertos ficam na memória enquanto o service worker estiver vivo.
const abertos = new Map();         // url -> Promise<{corpo: Blob, etag}>
async function guardado(url) {
  if (!abertos.has(url)) abertos.set(url, (async () => {
    const r = await (await caches.open(MAPAS)).match(url);
    return r ? { corpo: await r.blob(), etag: r.headers.get('etag') } : null;
  })());
  const g = await abertos.get(url);
  if (!g) abertos.delete(url);     // ainda não baixado: tenta de novo no próximo pedido
  return g;
}

async function pedaco(req) {
  const g = await guardado(req.url);
  const faixa = req.headers.get('range');
  if (!g) return fetch(req);
  const tam = g.corpo.size;
  if (!faixa) return new Response(g.corpo, { headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': String(tam) } });
  const [, a, b] = faixa.match(/bytes=(\d+)-(\d*)/) || [];
  const ini = +a, fim = b ? Math.min(+b, tam - 1) : tam - 1;
  const cab = { 'Content-Type': 'application/octet-stream', 'Content-Range': `bytes ${ini}-${fim}/${tam}`,
    'Content-Length': String(fim - ini + 1), 'Accept-Ranges': 'bytes' };
  if (g.etag) cab.ETag = g.etag;
  return new Response(g.corpo.slice(ini, fim + 1), { status: 206, headers: cab });
}

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || e.request.method !== 'GET') return;
  if (url.pathname.endsWith('.pmtiles')) { e.respondWith(pedaco(e.request)); return; }
  // Arquivos com versão no nome (?v=) e bibliotecas: o guardado vale, sem esperar a rede.
  const fixo = url.search.includes('v=') || /\/(vendor|fontes|icones)\//.test(url.pathname);
  e.respondWith((async () => {
    // (o MapLibre pede o worker com ?v=<versão dele>, que não é o endereço guardado)
    if (fixo) { const g = await caches.match(e.request) || (url.pathname.includes('/vendor/') && await caches.match(e.request, { ignoreSearch: true })); if (g) return g; }
    // O resto (a página e as listas): rede, mas com sinal fraco desiste em 4 s e usa o guardado.
    const rede = fetch(e.request).then(r => {
      if (r.ok) { const copia = r.clone(); caches.open(versao).then(c => c.put(e.request, copia)); }
      return r;
    });
    const guardado = () => caches.match(e.request, { ignoreSearch: true })
      .then(r => r || (e.request.mode === 'navigate' ? caches.match('index.html') : null));
    try {
      return await Promise.race([rede, new Promise((_, ruim) => setTimeout(() => ruim(new Error('lento')), 4000))]);
    } catch {
      return (await guardado()) || rede.catch(() => new Response('', { status: 404 }));
    }
  })());
});
