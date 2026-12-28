// MapBiomas na estrada: navegação com o mapa de uso da terra por baixo.
// A posição é lida no aparelho e não sai dele.
import * as maplibregl from './vendor/maplibre-gl.mjs';
import { Seta, rad, grau, difAng, limita, interp } from './fisica.js?v=3';
const { PMTiles, Protocol } = window.pmtiles;

const $ = id => document.getElementById(id);
const BASE = new URL('.', location.href).href;
const URLS = { base: BASE + 'dados/base.pmtiles', 30: BASE + 'dados/c11_30m.pmtiles', 10: BASE + 'dados/c4_10m.pmtiles' };
const CACHE_MAPAS = 'mapas-v2';    // o mesmo nome de MAPAS no sw.js
const AREA = { oeste: -49.65, sul: -16.85, leste: -49.10, norte: -16.25 };
const ZQ = 14;                     // zoom dos blocos usados para ler a classe
const R = 6371008.8, M_GRAU = Math.PI * R / 180;
const prefs = JSON.parse(localStorage.getItem('prefs') || '{}');
const salvaPrefs = () => localStorage.setItem('prefs', JSON.stringify(prefs));
prefs.mapa ??= 30; prefs.opacidade ??= 70; prefs.mostra ??= true;

// ---------- geodésia simples ----------
function anda(lon, lat, rumo, dist) {            // ponto a `dist` metros na direção `rumo` (graus)
  const d = dist / R, b = rad(rumo), f1 = rad(lat), l1 = rad(lon);
  const f2 = Math.asin(Math.sin(f1) * Math.cos(d) + Math.cos(f1) * Math.sin(d) * Math.cos(b));
  const l2 = l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(f1), Math.cos(d) - Math.sin(f1) * Math.sin(f2));
  return [grau(l2), grau(f2)];
}
function distancia(a, b) {
  const df = rad(b[1] - a[1]), dl = rad(b[0] - a[0]);
  const h = Math.sin(df / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dl / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function rumoEntre(a, b) {
  const f1 = rad(a[1]), f2 = rad(b[1]), dl = rad(b[0] - a[0]);
  return (grau(Math.atan2(Math.sin(dl) * Math.cos(f2), Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl))) + 360) % 360;
}
const naArea = ([lon, lat]) => lon > AREA.oeste && lon < AREA.leste && lat > AREA.sul && lat < AREA.norte;
// Plano local em metros (leste, norte) em torno de uma origem: a física da seta roda aqui.
let origem = null;
const paraXY = (lon, lat) => [(lon - origem[0]) * M_GRAU * Math.cos(rad(origem[1])), (lat - origem[1]) * M_GRAU];
const paraLL = (x, y) => [origem[0] + x / (M_GRAU * Math.cos(rad(origem[1]))), origem[1] + y / M_GRAU];

// ---------- dados: PMTiles, legenda e leitura da classe pela cor ----------
const protocolo = new Protocol();
maplibregl.addProtocol('pmtiles', protocolo.tile);
const arquivos = {};
for (const [k, u] of Object.entries(URLS)) { arquivos[k] = new PMTiles(u); protocolo.add(arquivos[k]); }

const legenda = await (await fetch('dados/legenda.json')).json();
for (const c of legenda) c.corMapa ??= c.cor;
const porCor = new Map(legenda.map(c => [parseInt(c.corMapa.slice(1), 16), c]));
const blocos = new Map();          // poucos blocos decodificados: "30/x/y" -> Uint8ClampedArray
async function bloco(mapa, x, y) {
  const chave = `${mapa}/${x}/${y}`;
  if (blocos.has(chave)) return blocos.get(chave);
  const p = (async () => {
    const r = await arquivos[mapa].getZxy(ZQ, x, y);
    if (!r || !r.data) return null;
    const img = await createImageBitmap(new Blob([r.data], { type: 'image/png' }),
      { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(256, 256) : Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0); img.close();
    return g.getImageData(0, 0, 256, 256).data;
  })();
  blocos.set(chave, p);
  if (blocos.size > 16) blocos.delete(blocos.keys().next().value);
  return p;
}
async function classeEm(lon, lat, mapa = prefs.mapa) {
  if (!naArea([lon, lat])) return null;
  const n = 2 ** ZQ, fx = (lon + 180) / 360 * n;
  const fy = (1 - Math.log(Math.tan(rad(lat)) + 1 / Math.cos(rad(lat))) / Math.PI) / 2 * n;
  const x = Math.floor(fx), y = Math.floor(fy);
  const d = await bloco(mapa, x, y);
  if (!d) return null;
  const i = (Math.floor((fy - y) * 256) * 256 + Math.floor((fx - x) * 256)) * 4;
  if (d[i + 3] === 0) return null;
  return porCor.get((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]) || null;
}

// ---------- mapa ----------
const estilo = await (await fetch('dados/estilo-base.json')).json();
estilo.glyphs = BASE + 'fontes/{fontstack}/{range}.pbf';
estilo.sprite = BASE + 'icones/light';
estilo.sources.protomaps.url = 'pmtiles://' + URLS.base;
for (const m of [30, 10]) {
  estilo.sources['mb' + m] = { type: 'raster', url: 'pmtiles://' + URLS[m], tileSize: 256,
    attribution: m === 30 ? 'MapBiomas Coleção 11 (2025)' : 'MapBiomas 10 m Coleção 4 (2025)' };
}
// O MapBiomas fica acima do fundo e abaixo da água, das ruas e dos nomes.
const antes = estilo.layers.findIndex(l => l.id === 'roads_runway');
estilo.layers.splice(antes, 0, ...[30, 10].map(m => ({
  id: 'mb' + m, type: 'raster', source: 'mb' + m,
  layout: { visibility: prefs.mostra && prefs.mapa === m ? 'visible' : 'none' },
  paint: { 'raster-opacity': prefs.opacidade / 100, 'raster-resampling': 'linear', 'raster-fade-duration': 0,
    'raster-saturation': -0.1, 'raster-contrast': -0.05, 'raster-brightness-min': 0.08 },
})));

const ultimaPos = JSON.parse(localStorage.getItem('ultimaPos') || 'null');
const mapa = new maplibregl.Map({
  container: 'mapa', style: estilo, center: ultimaPos && naArea(ultimaPos) ? ultimaPos : [-49.2550, -16.6799],
  zoom: 13, pitch: 0, maxPitch: 65, minZoom: 9,
  maxBounds: [[AREA.oeste - 0.3, AREA.sul - 0.3], [AREA.leste + 0.3, AREA.norte + 0.3]],
  attributionControl: false, fadeDuration: 0, pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
});
mapa.addControl(new maplibregl.AttributionControl({ compact: true }), 'top-left');
mapa.once('load', () => document.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'));
mapa.on('error', e => console.warn('mapa:', e.error?.message || e));
window.mapa = mapa;                       // para inspecionar pelo console
mapa.touchZoomRotate.disableRotation();   // seguindo o carro, girar com dois dedos atrapalha

// Seta do carro: marcador deitado no chão, posicionado sem arredondar o pixel, com o círculo
// de precisão do GPS dentro dele (fica no mesmo quadro que a câmera, sem tremer).
const elCarro = document.createElement('div');
elCarro.className = 'carro velho';
elCarro.innerHTML = `<div class="precisao"></div><svg viewBox="0 0 64 64" aria-hidden="true">
  <defs><filter id="sombra" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="1.5" stdDeviation="2" flood-opacity=".35"/></filter></defs>
  <circle cx="32" cy="32" r="22" fill="#fff" filter="url(#sombra)"/>
  <path d="M32 13 L45 45 L32 38 Z" fill="#1557b0"/><path d="M32 13 L19 45 L32 38 Z" fill="#1a73e8"/></svg>`;
const elPrecisao = elCarro.querySelector('.precisao');
const carro = new maplibregl.Marker({ element: elCarro, rotationAlignment: 'map', pitchAlignment: 'map', subpixelPositioning: true });

// ---------- estado da navegação ----------
const seta = new Seta();     // física da seta (fisica.js), em metros no plano local
let vMostrada = 0, ultimaLeitura = 0;
let zoomAuto = 16.3, pitchAuto = 47, zoomManual = 0, toqueZoom = 0;
let seguindo = true, interagindo = false, ultimoToque = 0, transicao = null, ultimoQuadro = 0;
let simulacao = null, fatorSim = 1;

function recebe(lon, lat, v, rumo, precisao, vVisivel) {
  const agora = performance.now();
  if (!origem) origem = [lon, lat];
  const [mx, my] = paraXY(lon, lat);
  const primeira = !seta.pos;
  const usada = seta.leitura(mx, my, v, rumo, precisao, agora / 1000, fatorSim);
  ultimaLeitura = agora;
  if (usada !== null) vMostrada = vVisivel ?? usada;
  atualizaGps(precisao);
  $('aviso-area').hidden = naArea([lon, lat]);
  if (primeira && seta.pos) { carro.setLngLat(paraLL(...seta.pos)).addTo(mapa); comecaTransicao(); }
  if (Math.random() < 0.1) localStorage.setItem('ultimaPos', JSON.stringify([lon, lat]));
}

function atualizaGps(precisao) {
  const ruim = precisao > 15;
  $('gps').textContent = simulacao ? 'Simulação' : ruim ? `GPS fraco (±${Math.round(precisao)} m)` : '';
  $('gps').hidden = !simulacao && !ruim;
}

// Quadro a quadro: a física anda a seta; a câmera vai junto.
function quadro(t) {
  requestAnimationFrame(quadro);
  const dt = Math.min(0.05, (t - (ultimoQuadro || t)) / 1000); ultimoQuadro = t;
  if (!seta.pos || dt <= 0) return;
  seta.passo(t / 1000, dt, fatorSim);
  const idade = (t - ultimaLeitura) / 1000, rumoMostrado = seta.rumo;
  const kmh = vMostrada * 3.6;
  zoomAuto += (interp(kmh, [0, 35, 80, 110], [16.8, 16.3, 15.0, 14.6]) - zoomAuto) * (1 - Math.exp(-dt / 2.5));
  pitchAuto += (interp(kmh, [0, 35, 80, 110], [45, 48, 55, 58]) - pitchAuto) * (1 - Math.exp(-dt / 2.5));
  if (zoomManual && t - toqueZoom > 15000) zoomManual *= Math.exp(-dt / 1.5);   // volta ao zoom automático
  const ll = paraLL(seta.pos[0], seta.pos[1]);
  const velho = idade > 4;
  if (velho !== elCarro.classList.contains('velho')) elCarro.classList.toggle('velho', velho);
  carro.setLngLat(ll).setRotation(rumoMostrado);
  // Círculo de precisão em pixels no zoom atual (blocos de 512 px no MapLibre).
  const mpp = 78271.517 * Math.cos(rad(ll[1])) / 2 ** mapa.getZoom();
  const diam = limita(2 * seta.fix.precisao / mpp, 0, 400);
  elPrecisao.style.width = elPrecisao.style.height = diam.toFixed(1) + 'px';
  // Velocímetro sem pular de número em número.
  const vel10 = Math.round(kmh);
  if ($('velocidade').dataset.v !== String(vel10)) { $('velocidade').dataset.v = vel10; $('velocidade').querySelector('b').textContent = vel10; }

  // Volta a seguir sozinho depois de 15 s sem tocar, andando.
  if (!seguindo && !interagindo && seta.fix.v > 2 && t - ultimoToque > 15000) recentra();
  if (!seguindo || interagindo) return;
  const alvoCam = { center: ll, bearing: rumoMostrado, zoom: zoomAuto + zoomManual, pitch: pitchAuto };
  if (transicao) {
    const k = limita((t - transicao.t0) / 700, 0, 1), e = 1 - (1 - k) ** 3;
    const de = transicao.de;
    alvoCam.center = [de.center[0] + (ll[0] - de.center[0]) * e, de.center[1] + (ll[1] - de.center[1]) * e];
    alvoCam.bearing = de.bearing + difAng(de.bearing, rumoMostrado) * e;
    alvoCam.zoom = de.zoom + (alvoCam.zoom - de.zoom) * e;
    alvoCam.pitch = de.pitch + (alvoCam.pitch - de.pitch) * e;
    if (k >= 1) transicao = null;
  }
  // Parado e sem mudança: não redesenha (poupa bateria).
  const c = mapa.getCenter();
  if (!transicao && Math.abs(c.lng - alvoCam.center[0]) < 1e-7 && Math.abs(c.lat - alvoCam.center[1]) < 1e-7
      && Math.abs(difAng(mapa.getBearing(), alvoCam.bearing)) < 0.05 && Math.abs(mapa.getZoom() - alvoCam.zoom) < 0.002
      && Math.abs(mapa.getPitch() - alvoCam.pitch) < 0.05) return;
  mapa.jumpTo(alvoCam);
}
requestAnimationFrame(quadro);

function comecaTransicao() {
  const c = mapa.getCenter();
  transicao = { t0: performance.now(), de: { center: [c.lng, c.lat], bearing: mapa.getBearing(), zoom: mapa.getZoom(), pitch: mapa.getPitch() } };
}
function recentra() {
  seguindo = true; zoomManual = 0; $('recentra').hidden = true;
  mapa.touchZoomRotate.disableRotation();
  comecaTransicao();
}

// Margens da câmera: a seta fica a uns 70% da altura livre (em pé) ou 60% (deitado).
function ajustaMargens() {
  const altura = mapa.getContainer().clientHeight;
  const alturaPainel = $('painel').hidden ? 0 : $('painel').getBoundingClientRect().height;
  const livre = altura - alturaPainel, deitado = innerWidth > innerHeight;
  mapa.setPadding({ top: Math.max(0, livre * (deitado ? 0.2 : 0.4)), bottom: alturaPainel, left: 0, right: 0 });
}
addEventListener('resize', () => requestAnimationFrame(ajustaMargens));

// Arrastar solta o mapa (e libera girar); pinça muda o zoom sem soltar o carro.
mapa.on('dragstart', e => {
  if (!e.originalEvent) return;
  seguindo = false; transicao = null; ultimoToque = performance.now(); $('recentra').hidden = false;
  mapa.touchZoomRotate.enableRotation();
});
mapa.on('zoomstart', e => { if (e.originalEvent) { interagindo = true; ultimoToque = performance.now(); } });
mapa.on('zoomend', e => {
  if (!interagindo) return;
  interagindo = false; ultimoToque = toqueZoom = performance.now();
  if (seguindo) zoomManual = mapa.getZoom() - zoomAuto;
});
mapa.on('move', e => { if (e.originalEvent) ultimoToque = performance.now(); });
$('recentra').onclick = recentra;

// ---------- classe do ponto onde o carro está ----------
let ultimoAqui = null;
async function atualizaAqui() {
  if (!seta.pos || document.hidden) return;
  const ll = paraLL(seta.pos[0], seta.pos[1]);
  if (ultimoAqui && distancia(ultimoAqui, ll) < 10) return;
  ultimoAqui = ll;
  const c = await classeEm(ll[0], ll[1]);
  $('aqui').textContent = c ? c.nome : naArea(ll) ? 'Sem classe' : 'Fora da área';
  $('aqui-cor').style.background = c ? c.corMapa : 'transparent';
}
setInterval(() => atualizaAqui().catch(console.error), 1000);

// ---------- toque no mapa: cartão fixo com a classe nos dois mapas ----------
const pino = new maplibregl.Marker({ element: Object.assign(document.createElement('div'), { className: 'pino' }) });
let fechaCartao = null;
mapa.on('click', async e => {
  const { lng, lat } = e.lngLat;
  const [c30, c10] = await Promise.all([classeEm(lng, lat, 30), classeEm(lng, lat, 10)]);
  const linha = (c, t) => `<li><i style="background:${c ? c.corMapa : '#ccc'}"></i><span>${c ? c.nome : 'Sem dado'}</span><small>${t}</small></li>`;
  const d = seta.pos ? distancia(paraLL(seta.pos[0], seta.pos[1]), [lng, lat]) : null;
  $('cartao-lista').innerHTML = linha(c30, '30 m') + linha(c10, '10 m');
  $('cartao-dist').textContent = d === null ? '' : d < 1000 ? `a ${Math.round(d / 10) * 10} m` : `a ${(d / 1000).toFixed(1).replace('.', ',')} km`;
  $('cartao').hidden = false;
  pino.setLngLat(e.lngLat).addTo(mapa);
  clearTimeout(fechaCartao);
  fechaCartao = setTimeout(escondeCartao, 12000);
});
function escondeCartao() { $('cartao').hidden = true; pino.remove(); }
$('cartao-fecha').onclick = escondeCartao;

// ---------- controles ----------
function aplicaCamada() {
  for (const m of [30, 10]) mapa.setLayoutProperty('mb' + m, 'visibility', prefs.mostra && prefs.mapa === m ? 'visible' : 'none');
  $('troca-mapa').textContent = prefs.mapa + ' m';
  salvaPrefs(); ultimoAqui = null;
}
$('troca-mapa').onclick = () => { prefs.mapa = prefs.mapa === 30 ? 10 : 30; aplicaCamada(); };
$('opacidade').value = prefs.opacidade;
$('opacidade').oninput = e => {
  prefs.opacidade = +e.target.value;
  for (const m of [30, 10]) mapa.setPaintProperty('mb' + m, 'raster-opacity', prefs.opacidade / 100);
  salvaPrefs();
};
$('mostra-mb').checked = prefs.mostra;
$('mostra-mb').onchange = e => { prefs.mostra = e.target.checked; aplicaCamada(); };
const abreFolha = () => { $('folha').hidden = false; $('fundo').hidden = false; requestAnimationFrame(() => document.body.classList.add('folha-aberta')); };
const fechaFolha = () => { document.body.classList.remove('folha-aberta'); setTimeout(() => { $('folha').hidden = true; $('fundo').hidden = true; }, 200); };
$('menu').onclick = abreFolha;
$('fecha').onclick = fechaFolha;
$('fundo').onclick = fechaFolha;
$('legenda').innerHTML = legenda.filter(c => [3, 4, 9, 11, 12, 15, 19, 20, 21, 24, 25, 30, 31, 33, 36, 39, 41, 46, 47].includes(c.codigo))
  .map(c => `<li><i style="background:${c.corMapa}"></i>${c.nome}</li>`).join('');
$('troca-mapa').textContent = prefs.mapa + ' m';

// ---------- GPS, tela acesa e simulação ----------
let vigiaGps = null;
async function telaAcesa() {
  try { if ('wakeLock' in navigator && document.visibilityState === 'visible') await navigator.wakeLock.request('screen'); } catch {}
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && (vigiaGps !== null || simulacao)) telaAcesa(); });

function mostraInterface() {
  $('abertura').hidden = true; $('painel').hidden = false;
  requestAnimationFrame(ajustaMargens);
}
function ligaGps() {
  if (simulacao) paraSimulacao();
  if (!('geolocation' in navigator)) { $('gps').hidden = false; $('gps').textContent = 'Este navegador não dá a localização'; return; }
  $('gps').hidden = false; $('gps').textContent = 'Procurando GPS…';
  vigiaGps = navigator.geolocation.watchPosition(
    p => { if (!simulacao) recebe(p.coords.longitude, p.coords.latitude, p.coords.speed, p.coords.heading, p.coords.accuracy); },
    e => { $('gps').hidden = false; $('gps').textContent = e.code === 1 ? 'Sem permissão de localização' : 'GPS indisponível'; },
    { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
}
$('comeca').onclick = () => { mostraInterface(); telaAcesa(); ligaGps(); };
$('so-simula').onclick = () => { mostraInterface(); telaAcesa(); simula(); };
$('simula').onclick = () => { fechaFolha(); simula(); };

// Viagem de demonstração pela rota real: uma leitura por segundo simulado, com ruído de GPS.
// Com rapidez r, cada leitura chega a cada 1/r s e o carro anda r vezes mais rápido no mapa.
async function simula(rapidez = 1, inicioKm = 0) {
  const rota = (await (await fetch('dados/trajeto-demo.json')).json()).coordenadas;
  const acum = [0];
  for (let i = 1; i < rota.length; i++) acum.push(acum[i - 1] + distancia(rota[i - 1], rota[i]));
  const total = acum.at(-1);
  let s = inicioKm * 1000, i = 0;
  fatorSim = rapidez;
  simulacao = setInterval(() => {
    const kmh = s < 9000 ? 50 : s > total - 3000 ? 45 : 90;      // cidade, estrada, chegada
    s += kmh / 3.6;
    if (s >= total) { paraSimulacao(); return; }
    while (acum[i + 1] < s) i++;
    const f = (s - acum[i]) / (acum[i + 1] - acum[i]);
    const p = [rota[i][0] + (rota[i + 1][0] - rota[i][0]) * f, rota[i][1] + (rota[i + 1][1] - rota[i][1]) * f];
    const ruido = anda(p[0], p[1], Math.random() * 360, Math.random() * 4);
    recebe(ruido[0], ruido[1], kmh / 3.6, rumoEntre(rota[i], rota[i + 1]) + (Math.random() - 0.5) * 4, 5);
  }, 1000 / rapidez);
  atualizaGps(5);
}
function paraSimulacao() { clearInterval(simulacao); simulacao = null; fatorSim = 1; $('gps').hidden = false; $('gps').textContent = 'Simulação terminada'; }
// #simular, #simular=4 (4 vezes mais rápido) ou #simular=1&km=20 (começa no km 20).
const pedidoSim = location.hash.match(/simular(?:=(\d+))?(?:&km=(\d+))?/);
if (pedidoSim) { mostraInterface(); simula(+(pedidoSim[1] || 1), +(pedidoSim[2] || 0)); }

// ---------- uso sem sinal (depois que o mapa abriu, para não disputar a rede) ----------
if ('serviceWorker' in navigator) {
  mapa.once('idle', () => navigator.serviceWorker.register('sw.js').then(() => preparaOffline())
    .catch(e => { $('offline').textContent = 'Sem uso off-line: ' + e.message; }));
}
async function preparaOffline() {
  const cache = await caches.open(CACHE_MAPAS);
  const lista = [URLS.base, URLS[30], URLS[10]];
  let feitos = 0;
  for (const u of lista) {
    if (await cache.match(u)) { feitos++; continue; }
    $('offline').textContent = `Baixando os mapas para usar sem sinal (${feitos + 1} de ${lista.length})…`;
    try {
      const r = await fetch(u, { cache: 'no-store' });
      if (!r.ok) throw new Error(r.status);
      await cache.put(u, r);
      feitos++;
    } catch (e) { $('offline').textContent = 'Não consegui baixar os mapas agora. Tento de novo na próxima vez.'; return; }
  }
  $('offline').textContent = 'Pronto para usar sem sinal entre Goiânia e Inhumas.';
}
