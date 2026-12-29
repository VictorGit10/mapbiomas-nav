// MapBiomas em campo: onde você está e para onde olha, com o mapa de uso da terra por baixo.
// A posição é lida no aparelho e não sai dele.
import * as maplibregl from './vendor/maplibre-gl.mjs';
import { Seta, rad, grau, difAng, limita, interp } from './fisica.js?v=8';
import { Bussola } from './bussola.js?v=8';
import { declinacao } from './declinacao.js?v=8';
const { PMTiles, Protocol } = window.pmtiles;

const $ = id => document.getElementById(id);
const BASE = new URL('.', location.href).href;
// Região: ?regiao=<id> no endereço, senão a última usada, senão a primeira da lista.
const regioes = await (await fetch('dados/regioes.json')).json();
const pedida = new URLSearchParams(location.search).get('regiao');
const AREA = regioes.find(r => r.id === pedida) || regioes.find(r => r.id === localStorage.getItem('regiao')) || regioes[0];
localStorage.setItem('regiao', AREA.id);
const PASTA = BASE + 'dados/' + AREA.id + '/';
const URLS = { base: PASTA + 'base.pmtiles', 30: PASTA + 'c11_30m.pmtiles', 10: PASTA + 'c4_10m.pmtiles' };
const CACHE_MAPAS = 'mapas-v2';    // o mesmo nome de MAPAS no sw.js
for (const el of document.querySelectorAll('.nome-regiao')) el.textContent = AREA.nome;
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
const dentro = (r, [lon, lat]) => lon > r.oeste && lon < r.leste && lat > r.sul && lat < r.norte;
const naArea = p => dentro(AREA, p);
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
const porCodigo = new Map(legenda.map(c => [c.codigo, c]));
// Parte de cada classe na região, nos dois mapas (ferramentas/classes_regiao.py).
const classesRegiao = await fetch(PASTA + 'classes.json').then(r => r.ok ? r.json() : null).catch(() => null);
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
// Dois estilos de fundo (claro e escuro, para a noite), com o MapBiomas e o contorno da água por cima.
const bases = { claro: await (await fetch('dados/estilo-base.json')).json(), escuro: null };
async function base(tema) { return bases[tema] ??= await (await fetch('dados/estilo-escuro.json')).json(); }
// Com o MapBiomas na tela, as áreas coloridas do OpenStreetMap (parques, verde urbano, água, prédios)
// confundem: aparecem pela transparência ou cobrem o MapBiomas com cores que não são da legenda.
// Então saem, e a água fica só como contorno. Ruas, nomes e linhas de rio ficam.
const SO_SEM_MB = bases.claro.layers.filter(l => l.type === 'fill' && l.id !== 'earth' && l.id !== 'background').map(l => l.id);
function montaEstilo(origem, noite) {
  const estilo = structuredClone(origem);
  estilo.glyphs = BASE + 'fontes/{fontstack}/{range}.pbf';
  estilo.sprite = BASE + estilo.sprite;
  estilo.sources.protomaps.url = 'pmtiles://' + URLS.base;
  for (const m of [30, 10]) {
    estilo.sources['mb' + m] = { type: 'raster', url: 'pmtiles://' + URLS[m], tileSize: 256,
      attribution: m === 30 ? 'MapBiomas Coleção 11 (2025)' : 'MapBiomas 10 m Coleção 4 (2025)' };
  }
  // O MapBiomas fica acima do fundo e abaixo da água, das ruas e dos nomes. À noite, mais escuro.
  const antes = estilo.layers.findIndex(l => l.id === 'roads_runway');
  estilo.layers.splice(antes, 0, ...[30, 10].map(m => ({
    id: 'mb' + m, type: 'raster', source: 'mb' + m,
    layout: { visibility: prefs.mostra && prefs.mapa === m ? 'visible' : 'none' },
    paint: { 'raster-opacity': prefs.opacidade / 100, 'raster-resampling': 'linear', 'raster-fade-duration': 0,
      'raster-saturation': noite ? -0.2 : -0.1, 'raster-contrast': -0.05, 'raster-brightness-min': noite ? 0 : 0.08,
      'raster-brightness-max': noite ? 0.72 : 1 },
  })));
  const iAgua = estilo.layers.findIndex(l => l.id === 'water');
  estilo.layers.splice(iAgua + 1, 0, { id: 'water_contorno', type: 'line', source: 'protomaps', 'source-layer': 'water',
    filter: ['==', ['geometry-type'], 'Polygon'], layout: { visibility: prefs.mostra ? 'visible' : 'none' },
    paint: { 'line-color': noite ? '#6f9fe0' : '#1f5fb8', 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0.6, 16, 1.6], 'line-opacity': 0.9 } });
  for (const l of estilo.layers) if (SO_SEM_MB.includes(l.id) && prefs.mostra) (l.layout ??= {}).visibility = 'none';
  return estilo;
}
function aplicaFundo(comMB) {
  for (const id of SO_SEM_MB) if (mapa.getLayer(id)) mapa.setLayoutProperty(id, 'visibility', comMB ? 'none' : 'visible');
  mapa.setLayoutProperty('water_contorno', 'visibility', comMB ? 'visible' : 'none');
}

// ---------- tema: claro de dia, escuro à noite (pelo sol no lugar), ou o que a pessoa escolher ----------
prefs.tema ??= 'auto';
function alturaSol([lon, lat], t = new Date()) {     // graus acima do horizonte (fórmula da NOAA, simplificada)
  const d = t / 86400000 - 10957.5, g = rad((357.529 + 0.98560028 * d) % 360);
  const q = (280.459 + 0.98564736 * d) % 360, L = rad(q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g));
  const e = rad(23.439 - 0.00000036 * d), dec = Math.asin(Math.sin(e) * Math.sin(L));
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24, H = rad(gmst * 15 + lon) - ra;
  return grau(Math.asin(Math.sin(rad(lat)) * Math.sin(dec) + Math.cos(rad(lat)) * Math.cos(dec) * Math.cos(H)));
}
let posTema = null;                                   // última posição, para o sol (atualizada em recebe)
const temaDesejado = () => prefs.tema !== 'auto' ? prefs.tema : alturaSol(posTema || AREA.centro) < -4 ? 'escuro' : 'claro';
let temaAtual = temaDesejado();
document.body.classList.toggle('noite', temaAtual === 'escuro');
const estilo = montaEstilo(await base(temaAtual), temaAtual === 'escuro');
async function aplicaTema() {
  const t = temaDesejado();
  if (t === temaAtual) return;
  temaAtual = t;
  mapa.setStyle(montaEstilo(await base(t), t === 'escuro'), { diff: false });
  document.body.classList.toggle('noite', t === 'escuro');
  document.querySelector('meta[name=theme-color]').content = t === 'escuro' ? '#111418' : '#1b1f24';
}
setInterval(() => aplicaTema().catch(console.error), 60000);

const ultimaPos = JSON.parse(localStorage.getItem('ultimaPos') || 'null');
const mapa = new maplibregl.Map({
  container: 'mapa', style: estilo, center: ultimaPos && naArea(ultimaPos) ? ultimaPos : AREA.centro,
  zoom: 13, pitch: 0, maxPitch: 65, minZoom: 9,
  maxBounds: [[AREA.oeste - 0.3, AREA.sul - 0.3], [AREA.leste + 0.3, AREA.norte + 0.3]],
  attributionControl: false, fadeDuration: 0, pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
  locale: { 'Map.Title': 'Mapa', 'Marker.Title': 'Marcador' },
});
// Créditos: botão próprio (o do MapLibre ficava por baixo da névoa); abre sozinho na primeira vez.
$('creditos-botao').onclick = () => {
  const aberto = $('creditos-texto').hidden; $('creditos-texto').hidden = !aberto;
  $('creditos-botao').setAttribute('aria-expanded', aberto);
};
mapa.on('error', e => console.warn('mapa:', e.error?.message || e));
window.mapa = mapa;                       // para inspecionar pelo console
mapa.touchZoomRotate.disableRotation();   // seguindo o carro, girar com dois dedos atrapalha

// Seta do carro: marcador deitado no chão, posicionado sem arredondar o pixel, com o círculo
// de precisão do GPS dentro dele (fica no mesmo quadro que a câmera, sem tremer).
const elCarro = document.createElement('div');
elCarro.className = 'carro velho';
elCarro.innerHTML = `<div class="precisao"></div><svg class="leque" viewBox="-100 -100 200 200" aria-hidden="true" hidden>
  <defs><radialGradient id="g-leque" cx="0" cy="0" r="100" gradientUnits="userSpaceOnUse">
    <stop offset="0.15" stop-color="#1a73e8" stop-opacity=".75"/><stop offset="1" stop-color="#1a73e8" stop-opacity="0"/></radialGradient></defs>
  <path fill="url(#g-leque)"/></svg><svg viewBox="0 0 64 64" aria-hidden="true">
  <defs><filter id="sombra" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="1.5" stdDeviation="2" flood-opacity=".35"/></filter></defs>
  <circle cx="32" cy="32" r="22" fill="#fff" filter="url(#sombra)"/>
  <path d="M32 13 L45 45 L32 38 Z" fill="#1557b0"/><path d="M32 13 L19 45 L32 38 Z" fill="#1a73e8"/></svg>`;
const elPrecisao = elCarro.querySelector('.precisao'), elLeque = elCarro.querySelector('.leque');
let larguraDesenhada = 0;
function desenhaLeque(largura) {          // leque com o vértice no centro da seta, apontando para cima
  if (Math.abs(largura - larguraDesenhada) < 1) return;
  larguraDesenhada = largura;
  const a = rad(largura / 2), x = 100 * Math.sin(a), y = -100 * Math.cos(a);
  elLeque.querySelector('path').setAttribute('d', `M0 0 L${-x.toFixed(1)} ${y.toFixed(1)} A100 100 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)} Z`);
}
const carro = new maplibregl.Marker({ element: elCarro, rotationAlignment: 'map', pitchAlignment: 'map', subpixelPositioning: true });

// ---------- estado da navegação ----------
const seta = new Seta();     // física da seta (fisica.js), em metros no plano local
let vMostrada = 0, ultimaLeitura = 0;
let zoomAuto = 16.3, pitchAuto = 47, zoomManual = 0, toqueZoom = 0;
let seguindo = true, interagindo = false, ultimoToque = 0, transicao = null, ultimoQuadro = 0;
let simulacao = null, fatorSim = 1;
// Andando, a seta segue o rumo do GPS; parado, segue a bússola, com um leque (regra do Organic Maps).
const bussola = new Bussola();
const anguloTela = () => screen.orientation?.angle ?? window.orientation ?? 0;
let parado = true, desdeLento = 0, rumoTela = null, modoBussola = false, bussolaInstavel = false, larguraLeque = 60;
// Depois de andar de carro, a bússola erra (uns 70° no teste de 27/12) e o erro é constante: o leque
// não avisa. Então, até a pessoa caminhar uns 8 s, a seta fica com o último rumo do GPS, como no Waze.
let deCarro = false, desdeAndando = 0;
let decl = 0, declEm = null, trocando = false, estadoGps = '';

function recebe(lon, lat, v, rumo, precisao, vVisivel) {
  const agora = performance.now();
  if (!origem) origem = [lon, lat];
  const [mx, my] = paraXY(lon, lat);
  const primeira = !seta.pos;
  const usada = seta.leitura(mx, my, v, rumo, precisao, agora / 1000, fatorSim);
  if (!posTema) { posTema = [lon, lat]; aplicaTema().catch(console.error); } else posTema = [lon, lat];
  ultimaLeitura = agora;
  if (usada !== null) vMostrada = vVisivel ?? usada;
  atualizaAviso();
  $('aviso-area').hidden = naArea([lon, lat]);
  // Chegou a outra região conhecida (e ninguém escolheu esta pelo endereço): troca o mapa.
  const outra = !naArea([lon, lat]) && !pedida && !simulacao && regioes.find(r => r !== AREA && dentro(r, [lon, lat]));
  if (outra && !trocando) { trocando = true; localStorage.setItem('regiao', outra.id); location.reload(); return; }
  if (!declEm || distancia(declEm, [lon, lat]) > 20000) { declEm = [lon, lat]; decl = declinacao(lat, lon, 0, Date.now()); }
  if (primeira && seta.pos) { carro.setLngLat(paraLL(...seta.pos)).addTo(mapa); comecaTransicao(); }
  if (Math.random() < 0.1) localStorage.setItem('ultimaPos', JSON.stringify([lon, lat]));
}

function atualizaAviso() {
  const p = seta.fix?.precisao ?? 0, semFix = !seta.fix || performance.now() - ultimaLeitura > 15000;
  const txt = simulacao ? 'Simulação' : semFix && estadoGps ? estadoGps : p > 15 ? `GPS fraco (±${Math.round(p)} m)`
    : modoBussola && bussolaInstavel ? 'Bússola instável: afaste-se de metal' : '';
  $('gps').textContent = txt; $('gps').hidden = !txt;
  if (semFix && estadoGps && !seta.pos) $('aqui').textContent = estadoGps.startsWith('Procurando') ? 'Procurando posição…' : 'Sem localização';
}
setInterval(atualizaAviso, 1000);

// Quadro a quadro: a física anda a seta; a câmera vai junto.
function quadro(t) {
  requestAnimationFrame(quadro);
  const dt = Math.min(0.05, (t - (ultimoQuadro || t)) / 1000); ultimoQuadro = t;
  if (!seta.pos || dt <= 0) return;
  seta.passo(t / 1000, dt, fatorSim);
  const idade = (t - ultimaLeitura) / 1000;
  // Parado há 2 s: vale a bússola; andando a mais de 1 m/s: vale o rumo do GPS.
  // Sem leitura do GPS há 5 s, conta como parado (há aparelho que para de mandar quando a pessoa para).
  const v = idade > 5 ? 0 : seta.fix.v;
  if (v > 1) { parado = false; desdeLento = 0; }
  else if (v < 0.5) { desdeLento ||= t; if (t - desdeLento > 2000) parado = true; }
  if (v > 4) deCarro = true;
  if (v > 0.6 && v < 2.5) { desdeAndando ||= t; if (t - desdeAndando > 8000) deCarro = false; } else desdeAndando = 0;
  const lida = parado && !deCarro && !simulacao ? bussola.leitura(t, anguloTela()) : null;
  modoBussola = !!lida;
  const alvoRumo = lida ? (lida.az + decl + 360) % 360 : seta.rumo;
  if (lida) { bussolaInstavel = lida.instavel; larguraLeque += (lida.largura - larguraLeque) * (1 - Math.exp(-dt / 0.6)); desenhaLeque(larguraLeque); }
  if (elLeque.hasAttribute('hidden') === modoBussola) elLeque.toggleAttribute('hidden', !modoBussola);   // SVG não tem .hidden
  rumoTela = rumoTela == null ? alvoRumo : (rumoTela + difAng(rumoTela, alvoRumo) * (1 - Math.exp(-dt / (lida ? 0.15 : 0.3))) + 360) % 360;
  const rumoMostrado = rumoTela;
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
  // Norte para cima: mapa plano, sem girar (bom para olhar piquetes e talhões); senão, estilo Waze.
  const alvoCam = { center: ll, bearing: prefs.norte ? 0 : rumoMostrado, zoom: zoomAuto + zoomManual, pitch: prefs.norte ? 0 : pitchAuto };
  if (transicao) {
    const k = limita((t - transicao.t0) / 700, 0, 1), e = 1 - (1 - k) ** 3;
    const de = transicao.de;
    alvoCam.center = [de.center[0] + (ll[0] - de.center[0]) * e, de.center[1] + (ll[1] - de.center[1]) * e];
    alvoCam.bearing = de.bearing + difAng(de.bearing, alvoCam.bearing) * e;
    alvoCam.zoom = de.zoom + (alvoCam.zoom - de.zoom) * e;
    alvoCam.pitch = de.pitch + (alvoCam.pitch - de.pitch) * e;
    if (k >= 1) transicao = null;
  }
  // Parado e sem mudança: não redesenha (poupa bateria).
  const c = mapa.getCenter();
  if (!transicao && Math.abs(c.lng - alvoCam.center[0]) < 1e-7 && Math.abs(c.lat - alvoCam.center[1]) < 1e-7
      && Math.abs(difAng(mapa.getBearing(), alvoCam.bearing)) < (modoBussola ? 0.4 : 0.05) && Math.abs(mapa.getZoom() - alvoCam.zoom) < 0.002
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
  $('aqui-cor').style.visibility = c ? 'visible' : 'hidden';
}
setInterval(() => atualizaAqui().catch(console.error), 1000);

// ---------- toque no mapa: cartão com a classe do mapa na tela, e o que o outro mapa diz ----------
const pino = new maplibregl.Marker({ element: Object.assign(document.createElement('div'), { className: 'pino' }) });
const PONTOS = ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'];
const km = d => d < 1000 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1).replace('.', ',')} km`;
let toqueAtual = null;
async function preencheCartao() {
  if (!toqueAtual) return;
  const [lng, lat] = toqueAtual;
  const [c30, c10] = await Promise.all([classeEm(lng, lat, 30), classeEm(lng, lat, 10)]);
  const aqui = prefs.mapa === 30 ? c30 : c10, outro = prefs.mapa === 30 ? c10 : c30, mOutro = prefs.mapa === 30 ? 10 : 30;
  $('cartao-cor').style.background = aqui ? aqui.corMapa : 'transparent';
  $('cartao-grupo').textContent = aqui ? aqui.grupo : '';
  $('cartao-nome').textContent = aqui ? aqui.nome : naArea([lng, lat]) ? 'Sem classe neste ponto' : 'Fora da área do mapa';
  const partes = [`Mapa de ${prefs.mapa} m`];
  if (seta.pos) {
    const eu = paraLL(seta.pos[0], seta.pos[1]), d = distancia(eu, [lng, lat]);
    partes.push(d < 15 ? 'aqui' : `${km(d)} a ${PONTOS[Math.round(rumoEntre(eu, [lng, lat]) / 45) % 8]}`);
  }
  $('cartao-sub').textContent = partes.join(' · ');
  const el = $('cartao-outro');
  el.hidden = !aqui && !outro;
  el.classList.toggle('igual', !!aqui && aqui === outro);
  el.innerHTML = aqui && aqui === outro ? `O mapa de ${mOutro} m concorda.`
    : `<i class="amostra" style="background:${outro ? outro.corMapa : 'transparent'}"></i><span>No mapa de ${mOutro} m: <b>${outro ? outro.nome : 'sem classe'}</b></span>`;
}
mapa.on('click', async e => {
  toqueAtual = [e.lngLat.lng, e.lngLat.lat];
  await preencheCartao();
  $('cartao').hidden = false;
  pino.setLngLat(e.lngLat).addTo(mapa);
});
function escondeCartao() { $('cartao').hidden = true; pino.remove(); toqueAtual = null; }
$('cartao-fecha').onclick = escondeCartao;

// Arrastar para baixo fecha a folha e o cartão; um toque curto não conta.
function arrastaParaFechar(alvo, pega, fecha) {
  let y0 = null, dy = 0;
  pega.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    y0 = e.clientY; dy = 0; pega.setPointerCapture(e.pointerId); alvo.classList.add('arrastando');
  });
  pega.addEventListener('pointermove', e => {
    if (y0 === null) return;
    dy = Math.max(0, e.clientY - y0);
    alvo.style.setProperty('--arrasto', dy + 'px');
    if (alvo === $('cartao')) alvo.style.transform = `translateY(${dy}px)`;
  });
  const solta = () => {
    if (y0 === null) return;
    y0 = null; alvo.classList.remove('arrastando');
    alvo.style.removeProperty('--arrasto'); alvo.style.transform = '';
    if (dy > 70) fecha();
  };
  pega.addEventListener('pointerup', solta);
  pega.addEventListener('pointercancel', solta);
}
arrastaParaFechar($('cartao'), $('cartao'), escondeCartao);

// ---------- controles ----------
function aplicaCamada() {
  for (const m of [30, 10]) mapa.setLayoutProperty('mb' + m, 'visibility', prefs.mostra && prefs.mapa === m ? 'visible' : 'none');
  aplicaFundo(prefs.mostra);
  mostraControles();
  salvaPrefs(); ultimoAqui = null;
  preencheCartao().catch(console.error);
}
function mostraControles() {
  $('troca-mapa').querySelector('span').textContent = prefs.mapa + ' m';
  for (const b of document.querySelectorAll('.escolha-mapa button')) b.setAttribute('aria-checked', +b.dataset.mapa === prefs.mapa);
  $('opacidade').style.setProperty('--cheio', prefs.opacidade + '%');
  $('opacidade-valor').textContent = prefs.opacidade + '%';
  mostraLegenda();
}
// Legenda: as classes que existem na região, com a parte de cada uma no mapa que está na tela.
function mostraLegenda() {
  const lista = classesRegiao?.[prefs.mapa] ?? legenda.map(c => [c.codigo, null]);
  const aqui = $('aqui').textContent;
  $('legenda-mapa').textContent = `· mapa de ${prefs.mapa} m`;
  $('legenda').innerHTML = lista.map(([cod, f]) => {
    const c = porCodigo.get(cod);
    if (!c) return '';
    const pct = f === null ? '' : f >= 0.01 ? Math.round(f * 100) + '%' : '<1%';
    const cls = [c.nome === aqui && 'atual', f !== null && f < 0.01 && 'rara'].filter(Boolean).join(' ');
    return `<li${cls ? ` class="${cls}"` : ''}><i class="amostra" style="background:${c.corMapa}"></i><span>${c.nome}</span><small>${pct}</small>`
      + (f === null ? '' : `<span class="parte"><i style="width:${Math.max(1.5, f / lista[0][1] * 100).toFixed(1)}%;background:${c.corMapa}"></i></span>`) + '</li>';
  }).join('');
  // As classes com menos de 1% ficam recolhidas, atrás de uma linha só.
  const raras = lista.filter(([, f]) => f !== null && f < 0.01).length;
  if (raras) $('legenda').insertAdjacentHTML('beforeend', `<li class="mais"><button class="item item-botao" aria-expanded="false">`
    + `<span>Mais ${raras} classes com menos de 1%</span><svg class="chevron"><use href="#i-seta-dir"/></svg></button></li>`);
  $('legenda').querySelector('.mais button')?.addEventListener('click', e => {
    const aberto = $('legenda').classList.toggle('aberta'); e.currentTarget.setAttribute('aria-expanded', aberto);
    e.currentTarget.querySelector('span').textContent = aberto ? 'Mostrar menos' : `Mais ${raras} classes com menos de 1%`;
  });
}
// Miniaturas da escolha do mapa: os pixels de verdade em volta do centro da tela, sem suavizar.
async function desenhaMiniaturas() {
  const { lng, lat } = mapa.getCenter();
  const n = 2 ** ZQ, fx = (lng + 180) / 360 * n;
  const fy = (1 - Math.log(Math.tan(rad(lat)) + 1 / Math.cos(rad(lat))) / Math.PI) / 2 * n;
  const x = Math.floor(fx), y = Math.floor(fy);
  // Recorte de 48 px do bloco, centrado no ponto (dentro do bloco, para não juntar quatro).
  const px = limita(Math.floor((fx - x) * 256) - 24, 0, 208), py = limita(Math.floor((fy - y) * 256) - 24, 0, 208);
  for (const b of document.querySelectorAll('.escolha-mapa button')) {
    const d = await bloco(+b.dataset.mapa, x, y).catch(() => null);
    const tela = b.querySelector('canvas'), g = tela.getContext('2d');
    g.clearRect(0, 0, 96, 96);
    if (!d) continue;
    const img = new ImageData(48, 48);
    for (let j = 0; j < 48; j++) img.data.set(d.subarray(((py + j) * 256 + px) * 4, ((py + j) * 256 + px + 48) * 4), j * 48 * 4);
    const aux = new OffscreenCanvas(48, 48); aux.getContext('2d').putImageData(img, 0, 0);
    g.imageSmoothingEnabled = false; g.drawImage(aux, 0, 0, 96, 96);
  }
}
$('troca-mapa').onclick = () => { prefs.mapa = prefs.mapa === 30 ? 10 : 30; aplicaCamada(); };
for (const b of document.querySelectorAll('.escolha-mapa button')) b.onclick = () => { prefs.mapa = +b.dataset.mapa; aplicaCamada(); };
$('opacidade').value = prefs.opacidade;
$('opacidade').oninput = e => {
  prefs.opacidade = +e.target.value;
  for (const m of [30, 10]) mapa.setPaintProperty('mb' + m, 'raster-opacity', prefs.opacidade / 100);
  mostraControles(); salvaPrefs();
};
$('mostra-mb').checked = prefs.mostra;
$('mostra-mb').onchange = e => { prefs.mostra = e.target.checked; aplicaCamada(); };
let focoAntes = null;
const abreFolha = () => {
  focoAntes = document.activeElement;
  mostraLegenda(); desenhaMiniaturas().catch(console.error);
  $('folha').hidden = false; $('fundo').hidden = false;
  requestAnimationFrame(() => requestAnimationFrame(() => { document.body.classList.add('folha-aberta'); $('fecha').focus({ preventScroll: true }); }));
};
const fechaFolha = () => {
  document.body.classList.remove('folha-aberta');
  setTimeout(() => { $('folha').hidden = true; $('fundo').hidden = true; }, 320);
  focoAntes?.focus?.({ preventScroll: true });
};
$('menu').onclick = abreFolha;
$('fecha').onclick = fechaFolha;
$('fundo').onclick = fechaFolha;
addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!$('folha').hidden) fechaFolha(); else if (!$('cartao').hidden) escondeCartao(); });
arrastaParaFechar($('folha'), document.querySelector('.folha-cab'), fechaFolha);
mostraControles();

// ---------- GPS, tela acesa e simulação ----------
let vigiaGps = null;
async function telaAcesa() {
  try { if ('wakeLock' in navigator && document.visibilityState === 'visible') await navigator.wakeLock.request('screen'); } catch {}
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && (vigiaGps !== null || simulacao)) telaAcesa(); });

function mostraInterface() {
  $('abertura').hidden = true; $('painel').hidden = false;
  if (!localStorage.getItem('viuCreditos')) { $('creditos-botao').click(); setTimeout(() => { if (!$('creditos-texto').hidden) $('creditos-botao').click(); }, 6000); localStorage.setItem('viuCreditos', '1'); }
  requestAnimationFrame(ajustaMargens);
}
function ligaGps() {
  if (simulacao) paraSimulacao();
  $('ajuda-gps').hidden = true;
  if (vigiaGps !== null) navigator.geolocation.clearWatch(vigiaGps);
  if (!('geolocation' in navigator)) { estadoGps = 'Este navegador não dá a localização'; atualizaAviso(); return; }
  estadoGps = 'Procurando sua posição…'; atualizaAviso();
  vigiaGps = navigator.geolocation.watchPosition(
    p => { estadoGps = ''; $('ajuda-gps').hidden = true; if (!simulacao) recebe(p.coords.longitude, p.coords.latitude, p.coords.speed, p.coords.heading, p.coords.accuracy); registro?.gpsNoRegistro(p.coords); },
    e => {
      estadoGps = e.code === 1 ? 'Sem permissão de localização' : e.code === 2 ? 'Localização desligada no celular' : 'Ainda procurando. Fique em lugar aberto.';
      if (e.code !== 3) $('ajuda-gps').hidden = false;
      atualizaAviso();
    },
    { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
}
$('tenta-gps').onclick = ligaGps;
// Bússola: no iPhone precisa de permissão pedida num toque; no Android vem direto.
async function ligaBussola() {
  try { if (window.DeviceOrientationEvent?.requestPermission) await DeviceOrientationEvent.requestPermission(); } catch {}
  const trata = e => e.absolute ? bussola.absoluta(e, performance.now(), anguloTela()) : bussola.relativa(e, performance.now(), anguloTela());
  addEventListener('deviceorientation', trata);
  addEventListener('deviceorientationabsolute', trata);
}
$('comeca').onclick = () => { ligaBussola(); mostraInterface(); telaAcesa(); ligaGps(); iniciaRegistroSePedido(); };
$('so-simula').onclick = () => { mostraInterface(); telaAcesa(); simula(); };
$('simula').onclick = () => { fechaFolha(); simula(); };

// Viagem de demonstração pela rota real: uma leitura por segundo simulado, com ruído de GPS.
// Com rapidez r, cada leitura chega a cada 1/r s e o carro anda r vezes mais rápido no mapa.
async function simula(rapidez = 1, inicioKm = 0) {
  if (!AREA.demo) return;
  const rota = (await (await fetch(PASTA + 'trajeto-demo.json')).json()).coordenadas;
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
  atualizaAviso();
}
function paraSimulacao() { clearInterval(simulacao); simulacao = null; fatorSim = 1; $('gps').hidden = false; $('gps').textContent = 'Simulação terminada'; }
for (const id of ['simula', 'so-simula']) $(id).hidden = !AREA.demo;
if (AREA.demo) $('simula-txt').textContent = AREA.demo;

// ---------- #registro: grava os sensores para medir a deriva do giroscópio ----------
let registro = null;
async function iniciaRegistroSePedido() {
  if (!/registro/.test(location.hash) || registro) return;
  registro = await import('./registro.js?v=8');
  await registro.iniciaRegistro();
  $('registro-sec').hidden = false;
  setInterval(() => { $('registro-situacao').textContent = registro.situacaoRegistro(); }, 2000);
  $('registro-baixa').onclick = () => registro.baixaRegistro();
  $('registro-apaga').onclick = async () => { if (confirm('Apagar o registro guardado neste celular?')) { await registro.apagaRegistro(); } };
}
// #simular, #simular=4 (4 vezes mais rápido) ou #simular=1&km=20 (começa no km 20).
const pedidoSim = location.hash.match(/simular(?:=(\d+))?(?:&km=(\d+))?/);
if (pedidoSim) { mostraInterface(); simula(+(pedidoSim[1] || 1), +(pedidoSim[2] || 0)); }

// ---------- uso sem sinal (depois que o mapa abriu, para não disputar a rede) ----------
if ('serviceWorker' in navigator) {
  mapa.once('idle', () => navigator.serviceWorker.register('sw.js').then(() => preparaOffline())
    .catch(e => { estadoOffline('erro', 'Sem uso sem sinal neste navegador: ' + e.message); }));
}
// Aviso no alto com barra de progresso (fracao de 0 a 1, ou null para só o texto).
const avisaBaixa = (txt, ms, fracao = null) => {
  const b = $('baixando'); $('baixando-txt').textContent = txt; b.hidden = !txt;
  b.querySelector('.barra').hidden = fracao === null;
  if (fracao !== null) $('baixando-barra').style.width = (100 * fracao).toFixed(1) + '%';
  clearTimeout(b.fecha); if (ms) b.fecha = setTimeout(() => { b.hidden = true; }, ms);
};
const estadoOffline = (estado, txt) => { $('offline-item').dataset.estado = estado; $('offline').textContent = txt; };
async function preparaOffline() {
  navigator.storage?.persist?.().catch(() => {});      // pede ao navegador para não apagar os mapas
  const cache = await caches.open(CACHE_MAPAS);
  const lista = [URLS.base, URLS[30], URLS[10]];
  // Arquivos de mapa que não são de nenhuma região atual (versões antigas) saem da memória.
  const pastas = regioes.map(r => BASE + 'dados/' + r.id + '/');
  for (const req of await cache.keys()) if (!pastas.some(p => req.url.startsWith(p))) await cache.delete(req);
  const faltam = [];
  for (const u of lista) if (!(await cache.match(u))) faltam.push(u);
  if (!faltam.length) { estadoOffline('pronto', `Mapa guardado: funciona sem sinal em ${AREA.nome}.`); return; }
  // Mostra o progresso na tela principal: quem fecha antes do fim fica sem mapa no pasto.
  const tamanhos = await Promise.all(faltam.map(u => fetch(u, { method: 'HEAD', cache: 'no-store' }).then(r => +r.headers.get('content-length') || 0).catch(() => 0)));
  const total = tamanhos.reduce((a, b) => a + b, 0) || 1;
  let baixados = 0;
  const mostra = () => {
    const f = Math.min(0.99, baixados / total), pct = Math.round(100 * f) + '%';
    avisaBaixa(`Guardando o mapa para usar sem sinal · ${pct}`, 0, f);
    estadoOffline('baixando', `Guardando o mapa… ${pct}. Deixe a página aberta.`);
  };
  try {
    for (const u of faltam) {
      const r = await fetch(u, { cache: 'no-store' });
      if (!r.ok) throw new Error(r.status);
      const leitor = r.body.getReader(), partes = [];
      for (;;) {
        const { done, value } = await leitor.read();
        if (done) break;
        partes.push(value); baixados += value.length; mostra();
      }
      const cab = { 'Content-Type': 'application/octet-stream' };
      if (r.headers.get('etag')) cab.ETag = r.headers.get('etag');
      await cache.put(u, new Response(new Blob(partes), { headers: cab }));
    }
  } catch (e) {
    avisaBaixa('Não consegui guardar o mapa agora. Abra de novo com internet.', 10000);
    estadoOffline('erro', 'Não consegui guardar o mapa agora. Abra a página de novo com internet (de preferência Wi-Fi).');
    return;
  }
  avisaBaixa('Pronto: o mapa funciona sem sinal.', 6000);
  estadoOffline('pronto', `Mapa guardado: funciona sem sinal em ${AREA.nome}.`);
}

// ---------- botão do norte: alterna entre seguir o rumo (inclinado) e norte para cima (plano) ----------
const elNorte = $('norte');
function mostraNorte() {
  elNorte.classList.toggle('ativo', !!prefs.norte);
  elNorte.setAttribute('aria-label', prefs.norte ? 'Voltar a girar o mapa com o rumo' : 'Deixar o norte para cima');
}
mapa.on('rotate', () => { elNorte.querySelector('svg').style.transform = `rotate(${-mapa.getBearing()}deg)`; });
elNorte.onclick = () => { prefs.norte = !prefs.norte; salvaPrefs(); mostraNorte(); comecaTransicao(); };
mostraNorte();

// ---------- nome da via em que o carro está (como no Waze, embaixo) ----------
const VIAS = ['roads_highway', 'roads_major', 'roads_link', 'roads_minor', 'roads_minor_service', 'roads_other',
  'roads_bridges_highway', 'roads_bridges_major', 'roads_bridges_minor', 'roads_tunnels_major', 'roads_tunnels_minor'];
function distSeg(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, k = limita(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(p.x - a.x - k * dx, p.y - a.y - k * dy);
}
function atualizaVia() {
  if (!seta.pos || document.hidden) return;
  const p = mapa.project(paraLL(seta.pos[0], seta.pos[1])), r = 18;
  let melhor = null, dMin = r;
  const camadas = VIAS.filter(id => mapa.getLayer(id));
  for (const f of mapa.queryRenderedFeatures([[p.x - r, p.y - r], [p.x + r, p.y + r]], { layers: camadas })) {
    const nome = f.properties['name:pt'] || f.properties.name;
    if (!nome) continue;
    const linhas = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.type === 'MultiLineString' ? f.geometry.coordinates : [];
    for (const l of linhas) for (let i = 1; i < l.length; i++) {
      const d = distSeg(p, mapa.project(l[i - 1]), mapa.project(l[i]));
      if (d < dMin) { dMin = d; melhor = nome; }
    }
  }
  const el = $('via');
  if (melhor) { el.textContent = melhor; el.hidden = false; } else if (!el.hidden && !melhor) el.hidden = true;
}
setInterval(atualizaVia, 1500);

// ---------- tema no menu ----------
for (const b of document.querySelectorAll('#tema button')) {
  b.setAttribute('aria-pressed', b.dataset.tema === prefs.tema);
  b.onclick = () => {
    prefs.tema = b.dataset.tema; salvaPrefs();
    for (const o of document.querySelectorAll('#tema button')) o.setAttribute('aria-pressed', o === b);
    aplicaTema().catch(console.error);
  };
}

// Tudo carregado: libera o botão (até aqui ele mostra "Carregando…").
$('comeca').disabled = false; $('comeca').textContent = 'Começar';
document.body.dataset.pronto = '1';
