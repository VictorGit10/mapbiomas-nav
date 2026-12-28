// Confere a bússola com leituras reais gravadas pela página de foto (dados.json).
// Uso: node testes/bussola.test.mjs <dados.json> [<dados.json> ...]
// Compara a direção da câmera dada pela Bussola com a da bússola pura (orientação absoluta).
import { readFileSync } from 'node:fs';
import { Bussola, matriz, eixos } from '../docs/bussola.js';
const az = v => (Math.atan2(v[0], v[1]) * 180 / Math.PI + 360) % 360;
for (const arq of process.argv.slice(2)) {
  const d = JSON.parse(readFileSync(arq, 'utf8'));
  const b = new Bussola(), ang = d.tela?.angulo ?? 0;
  for (const o of [...d.orientacao].sort((a, c) => a.t - c.t)) (o.absoluta ? b.absoluta : b.relativa).call(b, o, o.t, ang);
  const ultAbs = d.orientacao.filter(o => o.absoluta).at(-1);
  const pura = az(eixos(matriz(ultAbs.alpha, ultAbs.beta, ultAbs.gamma), ang).camera);
  const l = b.leitura(d.orientacao.at(-1).t, ang), est = b.estatistica();
  console.log(d.id, `| Bussola ${l.az.toFixed(1)}° (eixo ${b.usaCamera ? 'câmera' : 'topo'}) | bússola pura ${pura.toFixed(1)}°`
    + ` | app (resumo.direcao) ${d.resumo.direcao.toFixed(1)}° | leque ${l.largura.toFixed(0)}° | espalhamento ${est.espalhamento.toFixed(1)}° | instável ${l.instavel}`);
}
