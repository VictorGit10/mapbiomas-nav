// MapBiomas na estrada: navegação com o mapa de uso da terra por baixo.
// A posição é lida no aparelho e não sai dele.
import * as maplibregl from './vendor/maplibre-gl.mjs';
const { PMTiles, Protocol } = window.pmtiles;

const $ = id => document.getElementById(id);
const BASE = new URL('.', location.href).href;
const URLS = { base: BASE + 'dados/base.pmtiles', 30: BASE + 'dados/c11_30m.pmtiles', 10: BASE + 'dados/c4_10m.pmtiles' };
const AREA = { oeste: -49.65, sul: -16.85, leste: -49.10, norte: -16.25 };
const ZQ = 14;                     // zoom dos blocos usados para ler a classe
const R = 6371008.8;
const rad = d => d * Math.PI / 180, grau = r => r * 180 / Math.PI;
const prefs = JSON.parse(localStorage.getItem('prefs') || '{}');
const salvaPrefs = () => localStorage.setItem('prefs', JSON.stringify(prefs));
prefs.mapa ??= 30; prefs.opacidade ??= 65; prefs.mostra ??= true;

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
const difAng = (a, b) => ((b - a + 540) % 360) - 180;   // de a para b, pelo caminho mais curto
const naArea = ([lon, lat]) => lon > AREA.oeste && lon < AREA.leste && lat > AREA.sul && lat < AREA.norte;

// ---------- dados: PMTiles, legenda e leitura da classe pela cor ----------
const protocolo = new Protocol();
maplibregl.addProtocol('pmtiles', protocolo.tile);
const arquivos = {};
for (const [k, u] of Object.entries(URLS)) { arquivos[k] = new PMTiles(u); protocolo.add(arquivos[k]); }

const legenda = await (await fetch('dados/legenda.json')).json();
const porCodigo = Object.fromEntries(legenda.map(c => [c.codigo, c]));
const porCor = new Map(legenda.map(c => [parseInt(c.cor.slice(1), 16), c]));
const blocos = new Map();          // cache dos blocos decodificados: "30/z/x/y" -> Uint8ClampedArray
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
    g.drawImage(img, 0, 0);
    return g.getImageData(0, 0, 256, 256).data;
  })();
  blocos.set(chave, p);
  if (blocos.size > 120) blocos.delete(blocos.keys().next().value);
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
const antes = estilo.layers.findIndex(l => l.id === 'roads_tunnels_other_casing');
estilo.layers.splice(antes, 0, ...[30, 10].map(m => ({
  id: 'mb' + m, type: 'raster', source: 'mb' + m,
  layout: { visibility: prefs.mostra && prefs.mapa === m ? 'visible' : 'none' },
  paint: { 'raster-opacity': prefs.opacidade / 100, 'raster-resampling': 'nearest', 'raster-fade-duration': 0 },
})));

const mapa = new maplibregl.Map({
  container: 'mapa', style: estilo, center: [-49.2550, -16.6799], zoom: 12.5, pitch: 0,
  maxPitch: 65, minZoom: 9, maxBounds: [[AREA.oeste - 0.3, AREA.sul - 0.3], [AREA.leste + 0.3, AREA.norte + 0.3]],
  attributionControl: false, fadeDuration: 0, pitchWithRotate: true,
});
mapa.addControl(new maplibregl.AttributionControl({ compact: true }), 'top-left');
// Créditos recolhidos no ícone (i), para não cobrir as faixas.
mapa.once('load', () => document.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'));
mapa.on('error', e => console.warn('mapa:', e.error?.message || e));
window.mapa = mapa;                       // para inspecionar pelo console
mapa.touchZoomRotate.disableRotation();   // no carro, girar com dois dedos atrapalha mais do que ajuda

const elCarro = document.createElement('div');
elCarro.className = 'carro sem-sinal';
elCarro.innerHTML = '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#fff"/><path d="M24 7 L37 38 L24 31 L11 38 Z" fill="#1a73e8" stroke="#0b4aa8" stroke-width="1.5" stroke-linejoin="round"/></svg>';
const carro = new maplibregl.Marker({ element: elCarro, rotationAlignment: 'map', pitchAlignment: 'map' });

// ---------- estado da navegação ----------
let ultimo = null;          // última leitura: {lon, lat, v (m/s), rumo, precisao, t (performance.now)}
let anterior = null;
let mostrado = null;        // posição desenhada: {lon, lat}
let rumoMostrado = 0, zoomMostrado = 16, seguindo = true, ultimoQuadro = 0, simulacao = null;

function recebe(lon, lat, v, rumo, precisao) {
  const agora = performance.now();
  // Rumo do aparelho; parado ele vem vazio, então usa o deslocamento ou mantém o último.
  let r = Number.isFinite(rumo) && v > 1 ? rumo : null;
  if (r === null && anterior && distancia([anterior.lon, anterior.lat], [lon, lat]) > 8) r = rumoEntre([anterior.lon, anterior.lat], [lon, lat]);
  if (r === null) r = ultimo?.rumo ?? 0;
  if (!Number.isFinite(v) || v === null) v = anterior ? distancia([anterior.lon, anterior.lat], [lon, lat]) / Math.max(0.5, (agora - anterior.t) / 1000) : 0;
  if (!anterior || distancia([anterior.lon, anterior.lat], [lon, lat]) > 8) anterior = { lon, lat, t: agora };
  ultimo = { lon, lat, v, rumo: r, precisao, t: agora };
  if (!mostrado) { mostrado = { lon, lat }; rumoMostrado = r; carro.setLngLat([lon, lat]).addTo(mapa); }
  $('velocidade').querySelector('b').textContent = Math.round(v * 3.6);
  $('gps').textContent = `GPS ±${Math.round(precisao)} m` + (simulacao ? ' · simulação' : '');
  $('aviso-area').hidden = naArea([lon, lat]);
}

// Desenho contínuo: prevê a posição pela velocidade (até 2 s) e corrige devagar.
function quadro(t) {
  requestAnimationFrame(quadro);
  if (!ultimo || t - ultimoQuadro < 30) return;
  const dtq = Math.min(0.2, (t - ultimoQuadro) / 1000); ultimoQuadro = t;
  const idade = (t - ultimo.t) / 1000;
  const previsto = anda(ultimo.lon, ultimo.lat, ultimo.rumo, ultimo.v * Math.min(idade, 2));
  const salto = distancia([mostrado.lon, mostrado.lat], previsto);
  const a = salto > 150 ? 1 : 1 - Math.exp(-dtq / 0.35);
  mostrado.lon += (previsto[0] - mostrado.lon) * a;
  mostrado.lat += (previsto[1] - mostrado.lat) * a;
  if (ultimo.v > 2) rumoMostrado = (rumoMostrado + difAng(rumoMostrado, ultimo.rumo) * (1 - Math.exp(-dtq / 0.45)) + 360) % 360;
  const kmh = ultimo.v * 3.6;
  const zAlvo = Math.max(14.6, Math.min(16.4, 16.4 - (kmh - 20) / 80 * 1.8));
  zoomMostrado += (zAlvo - zoomMostrado) * (1 - Math.exp(-dtq / 2.5));
  elCarro.classList.toggle('sem-sinal', idade > 4);
  carro.setLngLat([mostrado.lon, mostrado.lat]).setRotation(rumoMostrado);
  if (seguindo) {
    const h = mapa.getContainer().clientHeight;
    mapa.jumpTo({ center: [mostrado.lon, mostrado.lat], bearing: rumoMostrado, zoom: zoomMostrado, pitch: 55,
      padding: { top: h * 0.42, bottom: 0, left: 0, right: 0 } });
  }
}
requestAnimationFrame(quadro);

// Arrastar solta o mapa; o botão azul volta a seguir o carro.
mapa.on('dragstart', () => { seguindo = false; $('recentra').hidden = false; });
mapa.on('zoomstart', e => { if (e.originalEvent) { seguindo = false; $('recentra').hidden = false; } });
$('recentra').onclick = () => { seguindo = true; $('recentra').hidden = true; };

// ---------- faixas laterais ----------
const PERTO = [60, 100, 150, 220], LONGE = [320, 450, 600, 800], ABERTURA = [-20, 0, 20];
async function moda(lon, lat, rumo, distancias) {
  const conta = new Map();
  for (const d of distancias) for (const da of ABERTURA) {
    const [x, y] = anda(lon, lat, rumo + da, d);
    const c = await classeEm(x, y);
    if (c) conta.set(c.codigo, (conta.get(c.codigo) || 0) + 1);
  }
  let melhor = null, n = 0;
  for (const [k, v] of conta) if (v > n) { melhor = k; n = v; }
  return melhor;
}
const estadoFaixa = { esq: { mostrado: null, candidato: null }, dir: { mostrado: null, candidato: null } };
async function atualizaFaixas() {
  if (!ultimo || !mostrado) return;
  const { lon, lat } = mostrado;
  const aqui = await classeEm(lon, lat);
  $('aqui').textContent = aqui ? `Aqui: ${aqui.nome}` : naArea([lon, lat]) ? 'Aqui: sem classe' : '';
  for (const [lado, sinal] of [['esq', -1], ['dir', 1]]) {
    const r = rumoMostrado + sinal * 90;
    const perto = await moda(lon, lat, r, PERTO), longe = await moda(lon, lat, r, LONGE);
    const chave = `${perto}|${longe}`, e = estadoFaixa[lado];
    // Só troca o texto quando a leitura nova se repete (uns 2 s), para não piscar.
    if (chave !== e.mostrado) {
      if (chave === e.candidato || e.mostrado === null) { e.mostrado = chave; desenhaFaixa(lado, perto, longe); }
      else e.candidato = chave;
    } else e.candidato = null;
  }
}
function desenhaFaixa(lado, perto, longe) {
  const el = $(lado), cp = porCodigo[perto], cl = porCodigo[longe];
  el.querySelector('b').textContent = cp ? cp.nome : 'Sem dado';
  el.querySelector('small').textContent = cl && longe !== perto ? `depois ${cl.nome}` : '';
  el.querySelector('.cor').style.background = cp ? cp.cor : '#555';
}
setInterval(() => atualizaFaixas().catch(console.error), 1000);

// ---------- toque no mapa: a classe daquele ponto nos dois mapas ----------
mapa.on('click', async e => {
  const { lng, lat } = e.lngLat;
  const [c30, c10] = await Promise.all([classeEm(lng, lat, 30), classeEm(lng, lat, 10)]);
  const linha = (c, t) => `<div><span style="background:${c ? c.cor : '#ccc'}"></span>${t}: ${c ? c.nome : 'sem dado'}</div>`;
  new maplibregl.Popup({ closeButton: false, maxWidth: '260px' }).setLngLat(e.lngLat)
    .setHTML(`<div class="balao"><b>MapBiomas 2025</b>${linha(c30, '30 m')}${linha(c10, '10 m')}</div>`).addTo(mapa);
});

// ---------- controles ----------
function aplicaCamada() {
  for (const m of [30, 10]) mapa.setLayoutProperty('mb' + m, 'visibility', prefs.mostra && prefs.mapa === m ? 'visible' : 'none');
  $('troca-mapa').textContent = prefs.mapa + ' m';
  salvaPrefs();
  for (const e of Object.values(estadoFaixa)) { e.mostrado = null; e.candidato = null; }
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
$('menu').onclick = () => { $('folha').hidden = false; };
$('fecha').onclick = () => { $('folha').hidden = true; };
$('legenda').innerHTML = legenda.filter(c => [3, 4, 9, 11, 12, 15, 19, 20, 21, 24, 25, 30, 31, 33, 36, 39, 41, 46, 47].includes(c.codigo))
  .map(c => `<li><i style="background:${c.cor}"></i>${c.nome}</li>`).join('');
$('troca-mapa').textContent = prefs.mapa + ' m';

// ---------- GPS, tela acesa e simulação ----------
let vigiaGps = null, trava = null;
async function telaAcesa() {
  try { if ('wakeLock' in navigator && document.visibilityState === 'visible') trava = await navigator.wakeLock.request('screen'); } catch {}
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && (vigiaGps !== null || simulacao)) telaAcesa(); });

function mostraInterface() {
  $('abertura').hidden = true; $('faixas').hidden = false; $('painel').hidden = false;
}
function ligaGps() {
  if (simulacao) paraSimulacao();
  if (!('geolocation' in navigator)) { $('gps').textContent = 'Este navegador não dá a localização'; return; }
  vigiaGps = navigator.geolocation.watchPosition(
    p => { if (!simulacao) recebe(p.coords.longitude, p.coords.latitude, p.coords.speed, p.coords.heading, p.coords.accuracy); },
    e => { $('gps').textContent = e.code === 1 ? 'Sem permissão de localização' : 'GPS indisponível: ' + e.message; },
    { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
}
$('comeca').onclick = () => { mostraInterface(); telaAcesa(); ligaGps(); };
$('so-simula').onclick = () => { mostraInterface(); telaAcesa(); simula(); };
$('simula').onclick = () => { $('folha').hidden = true; simula(); };

// Viagem de demonstração pela rota real, uma leitura por segundo, com ruído de GPS.
async function simula(rapidez = 1, inicioKm = 0) {
  const rota = (await (await fetch('dados/trajeto-demo.json')).json()).coordenadas;
  const acum = [0];
  for (let i = 1; i < rota.length; i++) acum.push(acum[i - 1] + distancia(rota[i - 1], rota[i]));
  const total = acum.at(-1);
  let s = inicioKm * 1000, i = 0;
  simulacao = setInterval(() => {
    const kmh = s < 9000 ? 50 : s > total - 3000 ? 45 : 90;      // cidade, estrada, chegada
    s += kmh / 3.6 * rapidez;
    if (s >= total) { paraSimulacao(); return; }
    while (acum[i + 1] < s) i++;
    const f = (s - acum[i]) / (acum[i + 1] - acum[i]);
    const p = [rota[i][0] + (rota[i + 1][0] - rota[i][0]) * f, rota[i][1] + (rota[i + 1][1] - rota[i][1]) * f];
    const ruido = anda(p[0], p[1], Math.random() * 360, Math.random() * 4);
    recebe(ruido[0], ruido[1], kmh / 3.6, rumoEntre(rota[i], rota[i + 1]) + (Math.random() - 0.5) * 4, 5);
  }, 1000 / rapidez);
}
function paraSimulacao() { clearInterval(simulacao); simulacao = null; $('gps').textContent = 'Simulação terminada'; }
// #simular, #simular=4 (4 vezes mais rápido) ou #simular=1&km=20 (começa no km 20).
const pedidoSim = location.hash.match(/simular(?:=(\d+))?(?:&km=(\d+))?/);
if (pedidoSim) { mostraInterface(); simula(+(pedidoSim[1] || 1), +(pedidoSim[2] || 0)); }

// ---------- uso sem sinal ----------
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').then(() => preparaOffline()).catch(e => { $('offline').textContent = 'Sem uso off-line: ' + e.message; });
}
async function preparaOffline() {
  const cache = await caches.open('mapas-v1');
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
  $('offline').textContent = '✓ Pronto para usar sem sinal entre Goiânia e Inhumas.';
}
