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
for (const tema of ['light', 'dark']) for (const f of ['.json', '.png', '@2x.json', '@2x.png'])
  await baixa('sprites/v4/' + tema + f, new URL('icones/' + tema + f, docs));

// Estilos do Protomaps (claro e, para a noite, escuro), com nomes em português, ajustados para
// ficar legíveis por cima das cores do MapBiomas: ruas com borda, rodovia âmbar, rótulos com halo,
// rios em azul firme, sem prédios e com poucos pontos de interesse.
const TEMAS = {
  claro: { flavor: 'light', sprite: 'icones/light', halo: 'rgba(255,255,255,0.95)', haloLugar: 'rgba(255,255,255,0.92)', escudo: '#1f2937',
    sky: { 'sky-color': '#bcd4ea', 'horizon-color': '#e8eef3', 'fog-color': '#e8eef3' },
    cores: {
      highway: '#ffd666', bridges_highway: '#ffd666', highway_casing_late: '#8a6a12', highway_casing_early: '#8a6a12',
      bridges_highway_casing: '#8a6a12',
      major: '#ffffff', bridges_major: '#ffffff', major_casing_late: '#5f6368', major_casing_early: '#5f6368', bridges_major_casing: '#5f6368',
      link: '#ffffff', link_casing: '#5f6368', bridges_link_casing: '#5f6368',
      minor_a: '#ffffff', minor_b: '#ffffff', minor_casing: '#7c858e', bridges_minor_casing: '#7c858e',
      minor_service: '#f6f6f6', minor_service_casing: '#9aa0a6', other: '#f6f6f6', bridges_other_casing: '#9aa0a6',
      water: '#4f9be8',
      roads_label_major: '#1f2937', roads_label_minor: '#2f3a48', roads_label_major_halo: '#ffffff', roads_label_minor_halo: '#ffffff',
      subplace_label: '#3c4450', subplace_label_halo: '#ffffff', city_label: '#1f2937', city_label_halo: '#ffffff',
    } },
  escuro: { flavor: 'dark', sprite: 'icones/dark', halo: 'rgba(14,16,20,0.92)', haloLugar: 'rgba(14,16,20,0.9)', escudo: '#e6e8eb',
    sky: { 'sky-color': '#0b1320', 'horizon-color': '#1b2431', 'fog-color': '#1b2431' },
    cores: {
      highway: '#b8913a', bridges_highway: '#b8913a', highway_casing_late: '#0e0c06', highway_casing_early: '#0e0c06',
      bridges_highway_casing: '#0e0c06',
      major: '#9aa0a7', bridges_major: '#9aa0a7', major_casing_late: '#0e1014', major_casing_early: '#0e1014', bridges_major_casing: '#0e1014',
      link: '#9aa0a7', link_casing: '#0e1014', bridges_link_casing: '#0e1014',
      minor_a: '#7a8088', minor_b: '#7a8088', minor_casing: '#0e1014', bridges_minor_casing: '#0e1014',
      minor_service: '#5f656d', minor_service_casing: '#0e1014', other: '#5f656d', bridges_other_casing: '#0e1014',
      water: '#3b6fb0',
      roads_label_major: '#e6e8eb', roads_label_minor: '#cfd3d8', roads_label_major_halo: '#0e1014', roads_label_minor_halo: '#0e1014',
      subplace_label: '#c3c8ce', subplace_label_halo: '#0e1014', city_label: '#eef0f2', city_label_halo: '#0e1014',
    } },
};
const larg = (...pares) => ['interpolate', ['exponential', 1.6], ['zoom'], ...pares];
const ajustes = {
  // largura da via (o "gap" da borda acompanha) e espessura da borda
  roads_highway: { w: larg(6, 1.2, 12, 2.6, 15, 7, 18, 20) },
  roads_highway_casing_late: { gap: larg(6, 1.2, 12, 2.6, 15, 7, 18, 20), w: ['interpolate', ['linear'], ['zoom'], 8, 0.8, 13, 1.8, 17, 2.6] },
  roads_highway_casing_early: { gap: larg(6, 1.2, 12, 2.6, 15, 7, 18, 20), w: ['interpolate', ['linear'], ['zoom'], 8, 0.8, 13, 1.8, 17, 2.6] },
  roads_major: { w: larg(6, 0, 12, 2, 15, 4.5, 18, 15) },
  roads_major_casing_late: { gap: larg(6, 0, 12, 2, 15, 4.5, 18, 15), w: ['interpolate', ['linear'], ['zoom'], 10, 0.6, 14, 1.4, 17, 2] },
  roads_major_casing_early: { gap: larg(6, 0, 12, 2, 15, 4.5, 18, 15), w: ['interpolate', ['linear'], ['zoom'], 10, 0.6, 14, 1.4, 17, 2] },
  roads_minor: { w: larg(11, 0, 12.5, 0.8, 15, 2.6, 18, 12) },
  roads_minor_casing: { gap: larg(11, 0, 12.5, 0.8, 15, 2.6, 18, 12), w: ['interpolate', ['linear'], ['zoom'], 12, 0, 13, 0.7, 16, 1.2] },
};
// Camadas que não aparecem nesta área.
const fora = new Set(['water_label_ocean', 'earth_label_islands', 'places_country', 'boundaries_country']);
for (const [nome, t] of Object.entries(TEMAS)) {
  const camadas = layers('protomaps', { ...namedFlavor(t.flavor), ...t.cores }, { lang: 'pt' });
  for (const c of camadas) {
    const a = ajustes[c.id];
    if (a?.w) c.paint['line-width'] = a.w;
    if (a?.gap) c.paint['line-gap-width'] = a.gap;
    if (['roads_other', 'roads_minor_service', 'roads_minor_service_casing'].includes(c.id)) c.minzoom = 15;
    if (c.id === 'buildings') c.layout = { ...c.layout, visibility: 'none' };
    if (c.id === 'pois') c.minzoom = 16.5;
    if (c.id === 'water') c.paint['fill-opacity'] = 0.9;
    if (c.id.startsWith('roads_labels_')) {
      c.layout['text-font'] = ['Noto Sans Medium'];
      c.layout['text-size'] = ['interpolate', ['linear'], ['zoom'], 13, 12, 17, 15];
      c.paint['text-halo-width'] = 2.2; c.paint['text-halo-color'] = t.halo;
    }
    if (c.id === 'roads_shields') {
      c.layout['text-size'] = 11; c.layout['icon-size'] = 1.15; c.paint['text-color'] = t.escudo;
    }
    if (c.id.startsWith('places_') || c.id === 'water_waterway_label' || c.id === 'water_label_lakes') {
      c.paint['text-halo-width'] = 2; c.paint['text-halo-color'] = t.haloLugar;
    }
  }
  const estilo = {
    version: 8,
    glyphs: 'fontes/{fontstack}/{range}.pbf',
    sprite: t.sprite,
    sources: { protomaps: { type: 'vector', url: 'pmtiles://dados/base.pmtiles',
      attribution: '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a> · <a href="https://protomaps.com">Protomaps</a>' } },
    // Céu e névoa para o horizonte quando o mapa está inclinado.
    sky: { ...t.sky, 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.8, 'fog-ground-blend': 1, 'atmosphere-blend': 0 },
    layers: camadas.filter(c => !fora.has(c.id)),
  };
  writeFileSync(new URL(nome === 'claro' ? 'dados/estilo-base.json' : 'dados/estilo-escuro.json', docs), JSON.stringify(estilo));
  console.log(nome, estilo.layers.length, 'camadas');
}
console.log('vendor ok');
