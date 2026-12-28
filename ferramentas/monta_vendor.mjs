// Copia as bibliotecas para docs/vendor, baixa fontes e ícones do Protomaps e gera o estilo do mapa.
// Tudo fica dentro de docs/, para a página funcionar sem internet depois da primeira visita.
// Uso: npm run vendor
import { cpSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { layers, namedFlavor } from '@protomaps/basemaps';

const docs = new URL('../docs/', import.meta.url);
const nm = new URL('../node_modules/', import.meta.url);
const vendor = new URL('vendor/', docs);
mkdirSync(vendor, { recursive: true });
for (const f of ['maplibre-gl.mjs', 'maplibre-gl-worker.mjs', 'maplibre-gl-shared.mjs', 'maplibre-gl.css'])
  cpSync(new URL('maplibre-gl/dist/' + f, nm), new URL(f, vendor));
cpSync(new URL('pmtiles/dist/pmtiles.js', nm), new URL('pmtiles.js', vendor));

const assets = 'https://protomaps.github.io/basemaps-assets/';
async function baixa(origem, destino) {
  if (existsSync(destino)) return;
  const r = await fetch(assets + origem);
  if (!r.ok) { console.warn('faltou', origem, r.status); return; }
  writeFileSync(destino, Buffer.from(await r.arrayBuffer()));
}
// Faixas Unicode do português: latim básico e estendido, e pontuação (travessão, aspas curvas).
for (const fonte of ['Noto Sans Regular', 'Noto Sans Medium', 'Noto Sans Italic']) {
  const pasta = new URL(`fontes/${fonte}/`, docs); mkdirSync(pasta, { recursive: true });
  for (const faixa of ['0-255', '256-511', '8192-8447'])
    await baixa(`fonts/${encodeURIComponent(fonte)}/${faixa}.pbf`, new URL(`${faixa}.pbf`, pasta));
}
mkdirSync(new URL('icones/', docs), { recursive: true });
for (const f of ['light.json', 'light.png', 'light@2x.json', 'light@2x.png'])
  await baixa('sprites/v4/' + f, new URL('icones/' + f, docs));

// Estilo claro do Protomaps, com nomes em português. A página completa os endereços relativos.
const estilo = {
  version: 8,
  glyphs: 'fontes/{fontstack}/{range}.pbf',
  sprite: 'icones/light',
  sources: { protomaps: { type: 'vector', url: 'pmtiles://dados/base.pmtiles',
    attribution: '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a> · <a href="https://protomaps.com">Protomaps</a>' } },
  layers: layers('protomaps', namedFlavor('light'), { lang: 'pt' }),
};
writeFileSync(new URL('dados/estilo-base.json', docs), JSON.stringify(estilo));
console.log('vendor ok;', estilo.layers.length, 'camadas no estilo');
console.log(estilo.layers.map(l => l.id).join(' '));
