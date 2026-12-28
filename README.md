# MapBiomas na estrada

Página web de navegação que mostra, enquanto se anda de carro, o que o MapBiomas 2025 diz de cada lado da estrada. Por enquanto cobre o trecho de **Goiânia a Inhumas** (GO).

Página: https://victorgit10.github.io/mapbiomas-nav/ (simulação: `#simular`, ou `#simular=4` para ir 4 vezes mais rápido).

## O que ela faz
- Mapa com ruas e estradas (OpenStreetMap, pelo Protomaps), girando com o rumo do carro, inclinado e com a seta no terço de baixo, como num navegador de trânsito.
- Camada do MapBiomas por baixo das ruas: **30 m** (Coleção 11) ou **10 m** (Coleção 4, beta), ano de 2025. O botão "30 m / 10 m" troca.
- Tocar no mapa mostra a classe daquele ponto nos dois mapas, num cartão fixo, com a distância.
- A seta anda suave entre as leituras do GPS (`docs/fisica.js`): prevê em arco pela velocidade, pela taxa de giro e pela aceleração, e uma mola sem folga a leva até lá. Não fica para trás nas retas nem dá ré ao parar. `node testes/fisica.test.mjs` compara com a física da primeira versão.
- Ruas com borda escura, rodovias em âmbar, rios por cima do MapBiomas e a Área Urbanizada num tom mais suave que o oficial (a cor oficial fica em `legenda.json`).
- Depois da primeira visita funciona sem sinal: a página e os mapas (cerca de 20 MB) ficam guardados no celular.
- A posição é lida no aparelho e não é enviada a lugar nenhum.

Feita para o passageiro. Quem dirige não deve olhar a tela.

## Dados
| Arquivo | Origem |
|---|---|
| `docs/dados/c11_30m.pmtiles` | Earth Engine `projects/mapbiomas-public/assets/brazil/lulc/collection11/mapbiomas_brazil_collection11_coverage_v3`, banda `classification_2025` |
| `docs/dados/c4_10m.pmtiles` | Earth Engine `projects/mapbiomas-public/assets/brazil/lulc_10m/collection4/mapbiomas_10m_collection4_coverage_v1`, banda `classification_2025` |
| `docs/dados/base.pmtiles` | Recorte do mapa diário do Protomaps (OpenStreetMap) |
| `docs/dados/legenda.json` | PDFs oficiais "Códigos das classes da legenda" (Coleção 11 e 10 m Coleção 4) |
| `docs/dados/trajeto-demo.json` | Rota de carro de Goiânia a Inhumas pelo OSRM, só para a simulação |

Os blocos do MapBiomas são PNG com a cor de exibição de cada classe (`corMapa` em `legenda.json`; é a oficial, menos a da Área Urbanizada); a página lê a classe pela cor. Cada pixel do bloco recebe a classe do pixel original mais próximo, sem média; nos zooms menores, a classe mais frequente.

## Refazer
```
npm install && npm run vendor                      # bibliotecas, fontes, ícones e estilo
python -I ferramentas/baixa_mapbiomas.py           # precisa de Earth Engine e GEE_PROJECT
python -I ferramentas/gera_blocos.py               # PMTiles do MapBiomas
python -I ferramentas/recorta_base.py 20261227 15  # mapa de base (data do arquivo do Protomaps, zoom máximo)
node ferramentas/servidor.mjs                      # teste local em http://localhost:8765
node testes/fisica.test.mjs                        # física da seta
```
A área fica em `ferramentas/area.json`. Ao mudar algo em `docs/`, aumentar juntos os `?v=` do `index.html` e a `versao` do `sw.js`; ao mudar os mapas, também `MAPAS` no `sw.js` e o nome do cache em `app.js`.

## Créditos e licenças
MapBiomas (CC-BY 4.0) · © colaboradores do OpenStreetMap (ODbL) · Protomaps · MapLibre GL JS (BSD-3) · PMTiles (BSD-3).
