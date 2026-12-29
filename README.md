# MapBiomas em campo

Página web que mostra onde você está, e para onde está olhando, sobre o mapa de uso da terra do MapBiomas 2025. Serve tanto andando a pé quanto de carro, como passageiro.

Por enquanto cobre duas regiões em Goiás:
- **Goiânia a Inhumas:** https://victorgit10.github.io/mapbiomas-nav/?regiao=goiania-inhumas
- **Caldas Novas:** https://victorgit10.github.io/mapbiomas-nav/?regiao=caldas-novas

Sem `?regiao=`, a página abre a última região usada. Se a pessoa chegar a outra região da lista, o mapa troca sozinho. A simulação de viagem fica em `#simular` (`#simular=4` vai 4 vezes mais rápido) e só existe para Goiânia a Inhumas.

## O que ela faz
- **Mapa:** ruas e estradas do OpenStreetMap (pelo Protomaps), por baixo delas o MapBiomas 2025 de **30 m** (Coleção 11) ou de **10 m** (Coleção 4, beta). O botão "30 m / 10 m" troca.
- **Tocar no mapa** abre um cartão com a classe do mapa que está na tela (cor, nome e grupo), a distância e a direção a partir de você, e o que o outro mapa diz no mesmo ponto. Fecha no X ou arrastando para baixo.
- **Menu (Camadas e ajustes):** escolha entre 30 m e 10 m com miniaturas feitas dos pixels do lugar, chave para mostrar o MapBiomas, opacidade, cores (Automático, Dia, Noite) e a legenda só com as classes da região, da mais comum para a menos comum, com a parte de cada uma. A folha fecha no X, tocando fora ou arrastando para baixo.
- **Com o MapBiomas na tela, o OpenStreetMap só dá ruas, nomes e linhas de rio;** a água vira contorno. Parques, verde urbano e prédios dele confundiam, porque apareciam pela transparência com cores fora da legenda. Desligado o MapBiomas no menu, o mapa comum volta inteiro.
- **Andando** (acima de 1 m/s), a seta e o mapa seguem o rumo do GPS, inclinados como num navegador de trânsito. **Parado** por 2 s, seguem a bússola, com um leque azul na direção em que o celular aponta. É a regra do Organic Maps.
  - O leque fica mais largo quando a bússola oscila, e aí aparece o aviso "Bússola instável: afaste-se de metal". A medida é a diferença entre a bússola e o giroscópio nos últimos 3 s (`docs/bussola.js`).
  - O aviso pega a oscilação, mas não um erro constante, como o de dentro do carro. Por isso, depois de andar a mais de 4 m/s, a seta fica com o último rumo do GPS até a pessoa caminhar uns 8 s (num semáforo ou porteira, ela não gira para a direção errada).
  - No iPhone, vale `webkitCompassHeading` (alto do aparelho); precisão negativa é leitura inválida e é ignorada.
  - Celular em pé: vale a câmera de trás. Deitado: vale o alto da tela.
  - Norte verdadeiro pelo WMM2025 (`docs/declinacao.js`, o mesmo do GeoGo).
- **A seta anda suave entre as leituras do GPS** (`docs/fisica.js`): prevê em arco pela velocidade, pela taxa de giro e pela aceleração. Se o GPS não mandar velocidade nem rumo, eles saem de uma reta ajustada aos últimos 10 s, que só conta como movimento se passar do ruído. `node testes/fisica.test.mjs` compara com a física da primeira versão e testa a pé.
- **Botão do norte** (no alto, à direita): alterna entre o mapa que gira com o rumo, inclinado, e o mapa plano com o norte para cima, melhor para olhar piquetes e talhões. A ponta vermelha sempre aponta o norte.
- **Nome da via** em que a seta está, embaixo, como no Waze (a via com nome mais perto, até uns 18 px).
- **Noite:** no menu, "Cores": Automático (escuro quando o sol está mais de 4° abaixo do horizonte no lugar), Dia ou Noite. O estilo escuro é o `dados/estilo-escuro.json`, com o MapBiomas mais escuro e os painéis escuros.
- **Funciona sem sinal depois da primeira visita:** a página e os mapas da região (de 20 a 25 MB) ficam guardados no celular. O progresso aparece no alto da tela até "Pronto: o mapa funciona sem sinal". Com sinal fraco, o service worker espera a rede no máximo 4 s e usa o guardado.
- **Sem permissão de localização**, aparece o passo a passo para liberar, com "Tentar de novo".
- **A posição é lida no aparelho** e não vai para lugar nenhum.

No carro, é só para quem vai de passageiro.

### Para pesquisa: `#registro`
Com `#registro` no endereço, a página grava os sensores a 20 Hz enquanto estiver aberta, para medir quanto o giroscópio deriva e quanto a bússola erra no carro (`docs/registro.js`):
- orientação relativa e absoluta (quatérnios do Generic Sensor e ângulos W3C);
- giroscópio;
- GPS;
- quando a página some e volta.

Tudo fica no celular até alguém tocar em "Baixar registro" no menu. O arquivo tem a posição: não publicar.

## Dados
Cada região tem uma pasta `docs/dados/<região>/`, e a lista com nome, limites e centro fica em `docs/dados/regioes.json`.

| Arquivo | Origem |
|---|---|
| `<região>/c11_30m.pmtiles` | Earth Engine `projects/mapbiomas-public/assets/brazil/lulc/collection11/mapbiomas_brazil_collection11_coverage_v3`, banda `classification_2025` |
| `<região>/c4_10m.pmtiles` | Earth Engine `projects/mapbiomas-public/assets/brazil/lulc_10m/collection4/mapbiomas_10m_collection4_coverage_v1`, banda `classification_2025` |
| `<região>/base.pmtiles` | Recorte do mapa diário do Protomaps (OpenStreetMap) |
| `goiania-inhumas/trajeto-demo.json` | Rota de Goiânia a Inhumas pelo OSRM, só para a simulação |
| `<região>/classes.json` | Parte de cada classe na região, nos dois mapas, contada nos blocos do zoom 14 (`ferramentas/classes_regiao.py`) |
| `legenda.json` | PDFs oficiais "Códigos das classes da legenda" (Coleção 11 e 10 m Coleção 4) |

Os blocos do MapBiomas são PNG com a cor de exibição de cada classe (`corMapa` em `legenda.json`). É a cor oficial, menos a da Área Urbanizada, e a página lê a classe pela cor. Cada pixel do bloco recebe a classe do pixel original mais próximo, sem média; nos zooms menores, recebe a classe mais frequente. A área de Caldas Novas é o município (limite do FAO GAUL) com uns 8 km de margem.

## Refazer
```
npm install && npm run vendor                                   # bibliotecas, fontes, ícones e os estilos claro e escuro
python -I ferramentas/baixa_mapbiomas.py caldas-novas           # precisa de Earth Engine e GEE_PROJECT
python -I ferramentas/gera_blocos.py caldas-novas               # PMTiles do MapBiomas
python -I ferramentas/recorta_base.py caldas-novas 20261227 15  # ruas (data do arquivo do Protomaps, zoom máximo)
python -I ferramentas/classes_regiao.py caldas-novas             # parte de cada classe na região, para a legenda do menu
node ferramentas/servidor.mjs                                   # teste local em http://localhost:8765
node testes/fisica.test.mjs                                     # física da seta
node testes/bussola.test.mjs <dados.json do GeoGo>              # bússola com leituras reais
```
Para criar uma região nova, acrescente-a em `docs/dados/regioes.json` e rode os quatro scripts com o id dela. Ao mudar algo em `docs/`, aumente juntos os `?v=` do `index.html` e a `versao` do `sw.js`.

## Créditos e licenças
MapBiomas (CC-BY 4.0) · © colaboradores do OpenStreetMap (ODbL) · Protomaps · MapLibre GL JS (BSD-3) · PMTiles (BSD-3) · WMM2025 (NOAA/NCEI, domínio público).
