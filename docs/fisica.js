// Física da seta do carro, separada da página para poder ser testada (testes/fisica.test.mjs).
// Tudo em metros num plano local (x para leste, y para norte) e segundos.

export const rad = d => d * Math.PI / 180, grau = r => r * 180 / Math.PI;
export const difAng = (a, b) => ((b - a + 540) % 360) - 180;   // de a para b, pelo caminho mais curto
export const limita = (v, a, b) => Math.max(a, Math.min(b, v));
export const unit = r => [Math.sin(rad(r)), Math.cos(rad(r))];
export const interp = (x, xs, ys) => {                          // interpolação linear por partes
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
  return ys.at(-1);
};
// Tempo de previsão: anda normal até 1,2 s (intervalo comum do GPS) e depois freia suave,
// parando em uns 2 s; `fatorVel` é a derivada (quanto da velocidade ainda vale).
export const prevista = i => i <= 1.2 ? i : 1.2 + 0.8 * (1 - Math.exp(-(i - 1.2) / 0.8));
export const fatorVel = i => i <= 1.2 ? 1 : Math.exp(-(i - 1.2) / 0.8);
// Velocidade média e final depois de `tau` segundos com aceleração `a`, sem passar de zero.
export function comAcel(v, a, tau) {
  if (tau <= 0) return [v, v];
  if (a < 0 && v + a * tau < 0) { const ts = -v / a; return [v * ts / 2 / tau, 0]; }
  return [v + a * tau / 2, v + a * tau];
}
// Deslocamento em arco: rumo inicial h (graus), taxa de giro w (graus/s), velocidade v, tempo tau.
export function arco(h, w, v, tau) {
  const h0 = rad(h), wr = rad(w);
  if (Math.abs(wr) < 1e-4) return [v * tau * Math.sin(h0), v * tau * Math.cos(h0)];
  return [v / wr * (Math.cos(h0) - Math.cos(h0 + wr * tau)), v / wr * (Math.sin(h0 + wr * tau) - Math.sin(h0))];
}

export class Seta {
  constructor(omega = 2.2) {
    this.omega = omega;
    this.fix = null;      // última leitura aceita: {x, y, v, rumo, precisao, t}
    this.bruta = null;    // última leitura recebida, para velocidade e rumo que faltem
    this.pos = null; this.vel = [0, 0];
    this.rumo = 0; this.girando = false;
  }

  // Leitura do GPS. `t` em segundos; `fator` > 1 só na simulação acelerada.
  // Devolve a velocidade usada (m/s), ou null se a leitura foi ignorada.
  leitura(mx, my, v, rumo, precisao, t, fator = 1) {
    const b = this.bruta;
    if (!Number.isFinite(v) && b) v = Math.hypot(mx - b.x, my - b.y) / Math.max(0.3, t - b.t);
    if (!Number.isFinite(v)) v = 0;
    let r = Number.isFinite(rumo) && v > 1 ? rumo : null;
    if (r === null && b && Math.hypot(mx - b.x, my - b.y) > 8) r = (grau(Math.atan2(mx - b.x, my - b.y)) + 360) % 360;
    if (r === null) r = this.fix?.rumo ?? 0;
    if (!b || Math.hypot(mx - b.x, my - b.y) > 3) this.bruta = { x: mx, y: my, t };
    const f = this.fix;
    // Leitura ruim logo depois de uma boa: ignora.
    if (f && precisao > 60 && f.precisao < 30 && t - f.t < 5) return null;
    let x = mx, y = my;
    if (f) {
      // Parado: a tremida do GPS entra só como média lenta.
      if (v < 0.8 && Math.hypot(mx - f.x, my - f.y) < precisao * 1.2) { x = f.x + (mx - f.x) * 0.15; y = f.y + (my - f.y) * 0.15; v = 0; }
      else {
        // Leitura imprecisa puxa menos: mistura com a posição prevista.
        const tp = prevista(t - f.t), [vm] = comAcel(f.v, f.acel, tp);
        const [dx, dy] = arco(f.rumo, f.taxa, vm * fator, tp);
        const px = f.x + dx, py = f.y + dy, w = limita(5 / Math.max(precisao, 3), 0.15, 1);
        x = px + (mx - px) * w; y = py + (my - py) * w;
      }
    }
    if (v > 1.8) this.girando = true; else if (v < 0.8) this.girando = false;
    // Taxa de giro pelas duas últimas leituras (curvas), suavizada e limitada.
    let taxa = 0;
    if (f && v > 2 && t - f.t > 0.2 && t - f.t < 3) {
      const bruta = limita(difAng(f.rumo, r) / (t - f.t), -30, 30);
      taxa = (f.taxa ?? 0) * 0.3 + bruta * 0.7;
    }
    // Aceleração pelas duas últimas velocidades (freada e arrancada), suavizada e limitada.
    let acel = 0;
    if (f && t - f.t > 0.2 && t - f.t < 3) acel = (f.acel ?? 0) * 0.3 + limita((v - f.v) / (t - f.t), -4, 1.5) * 0.7;
    this.fix = { x, y, v, rumo: r, taxa, acel, precisao, t };
    if (!this.pos) { this.pos = [x, y]; this.rumo = r; }
    return v;
  }

  // Um quadro: a seta segue a posição prevista como uma mola criticamente amortecida que também
  // recebe a velocidade do alvo, então não fica para trás nas retas nem dá tranco a cada leitura.
  passo(t, dt, fator = 1) {
    const f = this.fix;
    if (!f || !this.pos || dt <= 0) return;
    const idade = t - f.t, tau = prevista(idade);
    const [vm, vf] = comAcel(f.v, f.acel, tau);
    const [dx, dy] = arco(f.rumo, f.taxa, vm * fator, tau);
    const rumoAlvo = f.rumo + f.taxa * tau, [ux, uy] = unit(rumoAlvo), va = vf * fator * fatorVel(idade);
    let alvo = [f.x + dx, f.y + dy];
    const vAlvo = [ux * va, uy * va];
    // Sem ré: freando, a correção para trás é desprezada.
    const [sx, sy] = unit(this.rumo);
    const frente = (alvo[0] - this.pos[0]) * sx + (alvo[1] - this.pos[1]) * sy;
    if (f.v >= 0.8 && f.v < 1.5 && frente < 0 && frente > -15) alvo = [alvo[0] - sx * frente, alvo[1] - sy * frente];
    const ex = alvo[0] - this.pos[0], ey = alvo[1] - this.pos[1], w = this.omega;
    if (Math.hypot(ex, ey) > 200) { this.pos = alvo; this.vel = vAlvo; }
    else {
      this.vel[0] += (w * w * ex + 2 * w * (vAlvo[0] - this.vel[0])) * dt;
      this.vel[1] += (w * w * ey + 2 * w * (vAlvo[1] - this.vel[1])) * dt;
      // Quase parado, a seta não dá ré; parado, volta devagar (no máximo 0,6 m/s) para a média.
      if (f.v < 1.5) {
        const vf = this.vel[0] * sx + this.vel[1] * sy, minimo = f.v < 0.8 ? -0.6 : 0;
        if (vf < minimo) { this.vel[0] -= sx * (vf - minimo); this.vel[1] -= sy * (vf - minimo); }
      }
      this.pos[0] += this.vel[0] * dt; this.pos[1] += this.vel[1] * dt;
    }
    // Rumo: rápido nas curvas, firme nas retas; parado não gira.
    if (this.girando) {
      const dif = difAng(this.rumo, rumoAlvo);
      const tau = interp(Math.abs(dif), [5, 15], [0.9, 0.25]);
      this.rumo = (this.rumo + dif * (1 - Math.exp(-dt / tau)) + 360) % 360;
    }
  }
}
