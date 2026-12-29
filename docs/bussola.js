// Bússola para quando a pessoa está parada: para onde o celular aponta, em norte verdadeiro.
// O giroscópio (orientação relativa) dá o movimento suave; a bússola (orientação absoluta) só
// acerta o norte devagar. A diferença entre os dois mede a confiança: com campo magnético limpo
// ela fica parada; perto de metal ela anda (no carro, andou 105° em 2 s).
import { rad, grau, difAng, limita } from './fisica.js?v=8';

// Matriz do aparelho para o mundo (x leste, y norte, z para cima), convenção da W3C.
export function matriz(alpha, beta, gamma) {
  const a = rad(alpha), b = rad(beta), g = rad(gamma);
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g);
  return [
    [ca * cg - sa * sb * sg, -sa * cb, ca * sg + sa * sb * cg],
    [sa * cg + ca * sb * sg, ca * cb, sa * sg - ca * sb * cg],
    [-cb * sg, sb, cb * cg],
  ];
}
const aplica = (M, v) => M.map(l => l[0] * v[0] + l[1] * v[1] + l[2] * v[2]);
const azimute = v => (grau(Math.atan2(v[0], v[1])) + 360) % 360;

// Eixo que representa "para onde olho": em pé, a câmera de trás (-z); deitado, o alto da tela.
export function eixos(M, anguloTela = 0) {
  const camera = aplica(M, [0, 0, -1]);
  const a = rad(anguloTela), topo = aplica(M, [Math.sin(a), Math.cos(a), 0]);
  return { camera, topo, levantado: Math.hypot(camera[0], camera[1]) };
}

export class Bussola {
  constructor() {
    this.rel = null;            // última orientação relativa: {M, t}
    this.difs = [];             // [t, diferença bússola - giroscópio] dos últimos segundos
    this.usaCamera = false;
    this.ultima = 0;
    this.precisaoIos = null;
    this.soAbsoluta = null;     // aparelho sem orientação relativa: {az, t}
  }
  eixo(M, anguloTela) {
    const e = eixos(M, anguloTela);
    if (e.levantado > 0.6) this.usaCamera = true; else if (e.levantado < 0.45) this.usaCamera = false;
    return azimute(this.usaCamera ? e.camera : e.topo);
  }
  // Android: deviceorientation (relativa) e deviceorientationabsolute chegam em separado.
  relativa(e, t, anguloTela) {
    if (e.alpha == null) return;
    this.rel = { M: matriz(e.alpha, e.beta, e.gamma), t };
    // iPhone: o mesmo evento traz a bússola (norte magnético do alto do APARELHO, não da tela).
    // Precisão negativa é leitura inválida; com o alto do aparelho quase vertical, a direção dele não vale.
    if (e.webkitCompassHeading != null && e.webkitCompassHeading >= 0 && (e.webkitCompassAccuracy ?? 0) >= 0) {
      const topo = aplica(this.rel.M, [0, 1, 0]);
      if (Math.hypot(topo[0], topo[1]) > 0.3) {
        this.anota(t, difAng(azimute(topo), e.webkitCompassHeading));
        this.precisaoIos = e.webkitCompassAccuracy ?? null;
      }
    }
    this.ultima = t;
  }
  absoluta(e, t, anguloTela) {
    if (e.alpha == null) return;
    const M = matriz(e.alpha, e.beta, e.gamma);
    if (this.rel && t - this.rel.t < 80) {
      // a mesma direção do aparelho vista pelos dois referenciais
      const v = [0, 0, -1], d = difAng(azimute(aplica(this.rel.M, v)), azimute(aplica(M, v)));
      const h = [0, 1, 0], d2 = difAng(azimute(aplica(this.rel.M, h)), azimute(aplica(M, h)));
      this.anota(t, eixos(M).levantado > 0.5 ? d : d2);
    } else {
      this.soAbsoluta = { az: this.eixo(M, anguloTela), t };
    }
    this.ultima = t;
  }
  anota(t, d) {
    this.difs.push([t, d]);
    while (this.difs.length && this.difs[0][0] < t - 3000) this.difs.shift();
  }
  // Média e espalhamento circulares da diferença nos últimos 3 s.
  estatistica() {
    if (this.difs.length < 3) return null;
    let s = 0, c = 0;
    for (const [, d] of this.difs) { s += Math.sin(rad(d)); c += Math.cos(rad(d)); }
    const n = this.difs.length, R = Math.hypot(s, c) / n;
    return { media: grau(Math.atan2(s, c)), espalhamento: grau(Math.sqrt(Math.max(0, -2 * Math.log(limita(R, 1e-9, 1))))) };
  }
  // Direção (norte magnético) e largura do leque, ou null se não houver leitura recente.
  leitura(t, anguloTela) {
    if (t - this.ultima > 1500) return null;
    const est = this.estatistica();
    if (this.rel && est) {
      const az = (this.eixo(this.rel.M, anguloTela) + est.media + 360) % 360;
      let largura = limita(35 + 2.5 * est.espalhamento, 35, 120);
      if (this.precisaoIos != null) largura = Math.max(largura, limita(2 * this.precisaoIos, 35, 120));
      return { az, largura, instavel: est.espalhamento > 20 || (this.precisaoIos ?? 0) > 30 };
    }
    if (this.soAbsoluta && t - this.soAbsoluta.t < 1500) return { az: this.soAbsoluta.az, largura: 70, instavel: false };
    return null;
  }
}
