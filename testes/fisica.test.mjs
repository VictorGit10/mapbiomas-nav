// Compara a física da seta antiga (v1) com a nova (docs/fisica.js) em situações de estrada.
// GPS a 1 leitura/s com ruído, 60 quadros/s. Uso: node testes/fisica.test.mjs
import { Seta, unit, difAng } from '../docs/fisica.js';

let semente = 7;
const aleat = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
const gauss = () => Math.sqrt(-2 * Math.log(aleat() + 1e-12)) * Math.cos(2 * Math.PI * aleat());

// Física antiga, como estava na primeira versão da página.
class SetaV1 {
  constructor() { this.fix = null; this.pos = null; this.rumo = 0; }
  leitura(x, y, v, rumo, prec, t) { this.fix = { x, y, v, rumo, t }; if (!this.pos) { this.pos = [x, y]; this.rumo = rumo; } return v; }
  passo(t, dt) {
    const f = this.fix, [ux, uy] = unit(f.rumo), d = f.v * Math.min(t - f.t, 2);
    const p = [f.x + ux * d, f.y + uy * d], a = 1 - Math.exp(-dt / 0.35);
    this.pos[0] += (p[0] - this.pos[0]) * a; this.pos[1] += (p[1] - this.pos[1]) * a;
    if (f.v > 2) this.rumo = (this.rumo + difAng(this.rumo, f.rumo) * (1 - Math.exp(-dt / 0.45)) + 360) % 360;
  }
}

// Trajeto verdadeiro: função t -> {x, y, v, rumo}.
function roda(trajeto, duracao, Classe, { ruido = 3, buracos = [] } = {}) {
  semente = 7;
  const s = new Classe(), dt = 1 / 60;
  const res = { atraso: [], lateral: [], acel: [], re: 0, rumoErro: [] };
  let prox = 0, velAnt = null, posAnt = null, along0 = null;
  for (let t = 0; t <= duracao; t += dt) {
    const v = trajeto(t);
    if (t >= prox) {
      prox += 1;
      if (!buracos.some(([a, b]) => t >= a && t < b)) {
        s.leitura(v.x + gauss() * ruido, v.y + gauss() * ruido, v.v + gauss() * 0.3, v.rumo + gauss() * 2, ruido + 2, t);
      }
    }
    s.passo(t, dt);
    if (t < 3) { posAnt = [...s.pos]; continue; }       // espera a primeira acomodação
    const [ux, uy] = unit(v.rumo), ex = s.pos[0] - v.x, ey = s.pos[1] - v.y;
    res.atraso.push(-(ex * ux + ey * uy));
    res.lateral.push(Math.abs(ex * uy - ey * ux));
    const vel = [(s.pos[0] - posAnt[0]) / dt, (s.pos[1] - posAnt[1]) / dt];
    if (velAnt) res.acel.push(Math.hypot(vel[0] - velAnt[0], vel[1] - velAnt[1]) / dt);
    // andou para trás em relação ao rumo verdadeiro?
    const anda = (s.pos[0] - posAnt[0]) * ux + (s.pos[1] - posAnt[1]) * uy;
    if (anda < 0) res.re += -anda;
    res.rumoErro.push(Math.abs(difAng(v.rumo, s.rumo)));
    velAnt = vel; posAnt = [...s.pos];
  }
  const m = a => a.reduce((x, y) => x + y, 0) / a.length;
  const q = (a, p) => [...a].sort((x, y) => x - y)[Math.floor(p * (a.length - 1))];
  return { 'atraso médio (m)': m(res.atraso).toFixed(1), 'erro lateral p95 (m)': q(res.lateral, 0.95).toFixed(1),
    'tranco médio (m/s²)': m(res.acel).toFixed(1), 'tranco p99 (m/s²)': q(res.acel, 0.99).toFixed(0),
    'ré total (m)': res.re.toFixed(1), 'erro de rumo p95 (°)': q(res.rumoErro, 0.95).toFixed(1) };
}

const reta = t => ({ x: 0, y: 25 * t, v: 25, rumo: 0 });                     // 90 km/h
const freada = t => {                                                        // 54 km/h, freia a 3 m/s² em t=10, para
  if (t < 10) return { x: 0, y: 15 * t, v: 15, rumo: 0 };
  const tf = Math.min(t - 10, 5);
  return { x: 0, y: 150 + 15 * tf - 1.5 * tf * tf, v: Math.max(0, 15 - 3 * (t - 10)), rumo: 0 };
};
const curva = t => {                                                         // 36 km/h, curva de 90° com raio de 40 m
  const v = 10, r = 40;
  if (t < 10) return { x: 0, y: v * t, v, rumo: 0 };
  const ang = Math.min((t - 10) * v / r, Math.PI / 2);
  if (ang < Math.PI / 2) return { x: r - r * Math.cos(ang), y: 100 + r * Math.sin(ang), v, rumo: ang * 180 / Math.PI };
  const tr = t - 10 - (Math.PI / 2) * r / v;
  return { x: r + v * tr, y: 140, v, rumo: 90 };
};

const casos = [
  ['Reta a 90 km/h', reta, 60, {}],
  ['Reta a 90 km/h com GPS parado 3 s', reta, 40, { buracos: [[20, 23]] }],
  ['Freada até parar', freada, 30, {}],
  ['Curva de 90° a 36 km/h', curva, 30, {}],
];
for (const [nome, traj, dur, op] of casos) {
  console.log('\n' + nome);
  console.table({ antiga: roda(traj, dur, SetaV1, op), nova: roda(traj, dur, Seta, op) });
}

// A pé, com GPS que não manda velocidade nem rumo (acontece em alguns aparelhos):
// parada, a seta não pode tremer nem girar; andando a 1,3 m/s, tem de achar o rumo.
{
  semente = 11;
  const s = new Seta(), dt = 1 / 60;
  let maxDesl = 0, maxGps = 0, giros = 0, girandoAntes = false;
  for (let t = 0; t <= 60; t += dt) {
    if (Math.abs(t - Math.round(t)) < dt / 2) { const x = gauss() * 4, y = gauss() * 4; if (t > 3) maxGps = Math.max(maxGps, Math.hypot(x, y)); s.leitura(x, y, NaN, NaN, 6, t); }
    s.passo(t, dt);
    if (t > 3) maxDesl = Math.max(maxDesl, Math.hypot(...s.pos));
    if (s.girando && !girandoAntes) giros++; girandoAntes = s.girando;
  }
  const a = new Seta();
  for (let t = 0; t <= 40; t += dt) {
    if (Math.abs(t - Math.round(t)) < dt / 2) a.leitura(1.3 * t * Math.sin(1) + gauss() * 3, 1.3 * t * Math.cos(1) + gauss() * 3, NaN, NaN, 5, t);
    a.passo(t, dt);
  }
  const erroRumo = Math.abs(difAng(a.rumo, 57.3));
  console.log(`\nA pé sem velocidade do GPS: parada, a seta se afasta no máximo ${maxDesl.toFixed(1)} m (o GPS pulou até ${maxGps.toFixed(1)} m) e começa a girar ${giros} vez(es);`
    + ` andando a 1,3 m/s, erro de rumo ${erroRumo.toFixed(0)}°`);
  if (giros > 0 || maxDesl > 0.8 * maxGps || erroRumo > 25) { console.log('FALHOU'); process.exitCode = 1; }
}
