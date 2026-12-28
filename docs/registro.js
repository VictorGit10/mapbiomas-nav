// Registro contínuo dos sensores, só com #registro no endereço: serve para medir quanto o
// giroscópio deriva e quanto a bússola erra dentro do carro. Fica só neste celular (IndexedDB)
// até alguém tocar em "Baixar registro". Tem a posição: não publicar.
const LOJA = 'registro', HZ = 20;
let bd = null, linhas = [], total = 0, inicio = 0, ultimoOri = { rel: 0, abs: 0 }, sensores = [];

const abre = () => new Promise((ok, ruim) => {
  const r = indexedDB.open('mapbiomas-registro', 1);
  r.onupgradeneeded = () => r.result.createObjectStore(LOJA, { autoIncrement: true });
  r.onsuccess = () => ok(r.result); r.onerror = () => ruim(r.error);
});
const loja = modo => bd.transaction(LOJA, modo).objectStore(LOJA);
function anota(...l) { linhas.push(l); total++; }
async function descarrega() {
  if (!linhas.length || !bd) return;
  const pedaco = linhas; linhas = [];
  await new Promise((ok, ruim) => { const r = loja('readwrite').add(pedaco); r.onsuccess = ok; r.onerror = () => ruim(r.error); });
}

// Generic Sensor API (Chrome Android): quatérnios sem o problema dos ângulos perto de 90°.
function ligaSensor(Classe, nome, opcoes) {
  if (!(Classe in window)) return anota('aviso', Date.now(), `${Classe} indisponível`);
  try {
    const s = new window[Classe]({ frequency: HZ, ...opcoes });
    s.addEventListener('reading', () => {
      const t = Date.now();
      if (s.quaternion) anota(nome, t, ...s.quaternion.map(v => +v.toFixed(5)));
      else anota(nome, t, +s.x.toFixed(4), +s.y.toFixed(4), +s.z.toFixed(4));
    });
    s.addEventListener('error', e => anota('aviso', Date.now(), `${Classe}: ${e.error?.name || e.error}`));
    s.start(); sensores.push(s);
  } catch (e) { anota('aviso', Date.now(), `${Classe}: ${e.message}`); }
}

export async function iniciaRegistro() {
  bd = await abre();
  inicio = Date.now();
  anota('inicio', inicio, navigator.userAgent, screen.orientation?.angle ?? null);
  ligaSensor('RelativeOrientationSensor', 'rel', { referenceFrame: 'device' });
  ligaSensor('AbsoluteOrientationSensor', 'abs', { referenceFrame: 'device' });
  ligaSensor('Gyroscope', 'giro', {});
  // Os eventos antigos também, a 20 Hz: são o que a página de foto grava.
  const ori = e => {
    const t = Date.now(), k = e.absolute ? 'abs' : 'rel';
    if (t - ultimoOri[k] < 1000 / HZ || e.alpha == null) return;
    ultimoOri[k] = t;
    anota(e.absolute ? 'ori-abs' : 'ori-rel', t, e.alpha, e.beta, e.gamma, e.webkitCompassHeading ?? null);
  };
  addEventListener('deviceorientation', ori); addEventListener('deviceorientationabsolute', ori);
  // Ao sumir da tela, grava já: o Android pode matar a aba sem avisar.
  document.addEventListener('visibilitychange', () => { anota('visivel', Date.now(), document.visibilityState); if (document.hidden) descarrega().catch(() => {}); });
  addEventListener('pagehide', () => { anota('saiu', Date.now()); descarrega(); });
  setInterval(() => descarrega().catch(() => {}), 10000);
}
export const gpsNoRegistro = c => anota('gps', Date.now(), c.longitude, c.latitude, c.accuracy, c.speed, c.heading);
export function situacaoRegistro() {
  const min = inicio ? Math.round((Date.now() - inicio) / 60000) : 0;
  return `Gravando sensores há ${min} min (${total.toLocaleString('pt-BR')} leituras).`;
}
export async function baixaRegistro() {
  await descarrega();
  const tudo = await new Promise((ok, ruim) => { const r = loja('readonly').getAll(); r.onsuccess = () => ok(r.result.flat()); r.onerror = () => ruim(r.error); });
  const blob = new Blob([JSON.stringify({ versao: 1, colunas: {
    rel: 't, x, y, z, w (RelativeOrientationSensor, aparelho)', abs: 't, x, y, z, w (AbsoluteOrientationSensor)',
    giro: 't, x, y, z (rad/s)', 'ori-rel': 't, alpha, beta, gamma', 'ori-abs': 't, alpha, beta, gamma, webkitCompassHeading',
    gps: 't, lon, lat, precisão, velocidade, rumo', visivel: 't, estado' }, linhas: tudo })], { type: 'application/json' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `registro-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json` });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export async function apagaRegistro() {
  linhas = []; total = 0;
  await new Promise(ok => { const r = loja('readwrite').clear(); r.onsuccess = ok; r.onerror = ok; });
}
