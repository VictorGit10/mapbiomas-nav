# O que os grandes apps abertos de mapa têm que o nosso ainda não tem

Pesquisa comparativa para o **MapBiomas em campo** (PWA em MapLibre + PMTiles) · 29/12/2026

## Como ler este relatório

- **[C] Conferido** — vi o recurso no código, no README, nas strings de interface ou numa issue do próprio repositório, com link para o arquivo/issue.
- **[I] Impressão geral** — vem do site oficial, da ficha de loja ou de conhecimento anterior; não abri código (vale sobretudo para os apps fechados: Avenza, SW Maps, Locus, Felt).
- **O que li do nosso app:** `README.md`, `docs/index.html`, `app.js`, `estilo.css`, `sw.js`, `manifest.webmanifest`, `package.json` (MapLibre GL JS 6.23.1, PMTiles 4.5.0, `@protomaps/basemaps` 5.7.2). Nada foi alterado na pasta do app.
- **Amostra:** 16 produtos com interface (apps de mapa/navegação, apps de campo, GFW, Resource Watch, MapBiomas, OSM web), 2 vitrines de biblioteca (MapLibre, Protomaps) e 4 fechados como referência. Estrelas e licenças foram consultadas pela API do GitHub em 29/12/2026 e são aproximadas.
- **Contagem de "N de 16 apps":** considera os 16 produtos com interface da tabela (não conta MapLibre, Protomaps nem os fechados; quando um app aparece só por biblioteca/README, digo isso).

### O que o nosso já tem hoje [C]

MapLibre + PMTiles + base Protomaps/OSM; raster do MapBiomas 30 m (Coleção 11) e 10 m (Coleção 4) com troca, opacidade e liga/desliga; tema claro/escuro pelo sol + escolha manual; tocar no mapa mostra a classe nos dois mapas e a distância; seta suave com física (`docs/fisica.js`) e bússola com leque, aviso de instabilidade e declinação WMM2025 (`docs/bussola.js`, `docs/declinacao.js`); botão do norte; nome da via; offline automático da região atual com progresso e espera de rede de 4 s (`docs/sw.js`); tela acesa; ajuda de permissão de localização; abertura explicativa; atribuição compacta; simulação `#simular`; registro de sensores `#registro`.

Em navegação, física da seta, bússola, noite pelo sol e offline automático, o nosso já está no nível dos melhores. **As lacunas estão nas ferramentas de consulta e de campo** (buscar, medir, salvar, compartilhar, coordenadas, legenda viva, camadas extras, comparar anos) — justamente o que quase todos eles têm.

---

## 1. Tabela dos projetos

| Projeto | Repositório | Licença | Estrelas aprox. | O que tem de mais forte para o nosso caso |
|---|---|---|---|---|
| **Organic Maps** | https://github.com/organicmaps/organicmaps | Apache-2.0 | ~16,5 mil | Referência de app offline: busca, favoritos, download de mapas, camadas (trânsito, trilha, relevo, satélite), compartilhar localização, modo noite automático; é a fonte da regra seta/bússola que já seguimos. [C] |
| **CoMaps** | https://github.com/comaps/comaps (espelho do Codeberg) | Apache-2.0 | ~694 | Fork do Organic Maps; mesma base + gravação de trajeto, editor básico, Android Auto/CarPlay; README muito claro sobre recursos. [C] |
| **OsmAnd** | https://github.com/osmandapp/OsmAnd | GPL-3.0 (código); arte CC-BY-NC-ND e partes proprietárias | ~6,2 mil | O mais completo em ferramentas: medir com encaixe na via, gravar trajeto, formatos de coordenada/EPSG, 4 modos de dia/noite (inclui sensor de luz), busca por categoria, "Configurar mapa". [C] |
| **StreetComplete** | https://github.com/streetcomplete/StreetComplete | GPL-3.0 | ~5,2 mil | Melhor UX para quem não é técnico: missões no mapa, tutorial com ilustrações que acompanham a rotação do mapa, tema claro/escuro/sistema, baixar dados da área atual, overlays, desfazer, notas. [C] |
| **Every Door** | https://github.com/Zverik/every_door | GPL-3.0-or-later | ~573 | Editor de POIs em Flutter: folha inferior de edição, legenda por tipo, várias imagens de fundo (WMS/TMS/MBTiles/vetor), download por grade de blocos, tamanho de cada cache, atribuição por camada, histórico de versões. [C] |
| **Maps.me (histórico)** | https://github.com/mapsme/omim | Apache-2.0 | ~4,6 mil | Ancestral do Organic Maps; útil só como história — último envio em out/2022. [C] |
| **GNOME Maps** | https://github.com/GNOME/gnome-maps (espelho; issues no GitLab) | GPL-2.0-or-later | ~81 | Acabamento de app de desktop: cartão do lugar com Wikipédia/horário/favorito/rota, popover de camadas GPX/KML, exportar vista em PNG, tema escuro pelo sistema, busca + roteamento. [C] |
| **Headway** | https://github.com/headwaymaps/headway | Apache-2.0 (web/servidor; iOS AGPL-3.0) | ~3 mil | Front-end Vue/MapLibre muito limpo: papéis tipográficos, cartão de lugar com horário e botão de copiar, busca por categorias, comparação de rotas, i18n; não tem PWA (`pwa: false`). [C] |
| **Cartes.app** | https://github.com/cartesapp/cartes (arquivado; atual: https://codeberg.org/cartes/web) | AGPL-3.0 | ~290 | Web/MapLibre com folha arrastável de vários encaixes, busca fuzzy de categorias, medir pelo `maplibre-gl-terradraw`, bússola, estilos (satélite, terreno, fotos Panoramax), compartilhar por URL. [C] |
| **OpenStreetMap web** | https://github.com/openstreetmap/openstreetmap-website | GPL-2.0 | ~2,9 mil | Referência de painéis: busca com "onde estou", camadas + legenda, compartilhar (link curto/longo com marcador, embed, geo URI, imagem), direções com unidades, 114 idiomas. [C] |
| **QField** | https://github.com/opengisch/QField | GPL-2.0 | ~1,4 mil | Campo pesado: medir linha/área com fechar polígono, guia interativo passo a passo, painel com árvore de camadas e tema, altura de antena e indicador de precisão, gravação por tempo/distância, trava de toque na tela, 3D. [C] |
| **Mergin Maps (mobile)** | https://github.com/MerginMaps/mobile | GPL-2.0 | ~396 | Design system próprio (MMText, MMBadge, MMSegmentControl…), escala e controles que somem após 3 s, medir e stakeout com distância restante e modo de proximidade, GPS info, temas e filtros de camada. [C] |
| **ODK Collect** | https://github.com/getodk/collect | Apache-2.0 | ~814 | Coleta de campo: mapa com MapLibre, precisão visual, colocar ponto tocando/andando/manual, basemap/estilos/camadas, offline. [C] |
| **KoboToolbox + Enketo** | https://github.com/kobotoolbox/kpi e https://github.com/enketo/enketo-core | AGPL-3.0 (kpi) / Apache-2.0 (enketo) | ~195 / ~79 | Mapa de respostas com Leaflet + agrupamento + mapa de calor; configurações (cores dos marcadores, overlays, limite de consulta, pergunta de geoponto); widgets geográficos do Enketo. [C] |
| **MapLibre GL JS** | https://github.com/maplibre/maplibre-gl-js | BSD-3-Clause | ~12,4 mil | O que já usamos: controles prontos (escala, localização, navegação, tela cheia), opção `locale` para traduzir rótulos, exemplos oficiais (medir distância, localizar, trocar idioma, contornos). [C] |
| **Protomaps basemaps** | https://github.com/protomaps/basemaps (+ https://github.com/protomaps/basemaps-assets) | BSD-3-Clause (código) / CC0 (desenho do mapa) | ~797 (+ ~96 assets) | 5 sabores (light, dark, white, grayscale, black), exemplos de troca de tema e idioma, "sanduíche" de camadas; fontes e sprites que já baixamos. [C] |
| **Global Forest Watch** | https://github.com/wri/gfw e https://github.com/wri/gfw-mapbuilder | MIT | ~321 / ~36 | Painéis de camadas e legenda mais completos do levantamento: opacidade/visibilidade/informação por camada, linha do tempo, busca por coordenadas/UTM, medir área/perímetro, imprimir, análise com gráficos. [C] |
| **Resource Watch** | https://github.com/resource-watch/resource-watch | MIT | ~73 | Cortina para comparar duas camadas, basemap com rótulos liga/desliga, desenhar polígono, modal de compartilhar com link curto. [C] |
| **MapBiomas** | https://github.com/mapbiomas/user-toolkit e https://github.com/mapbiomas/alert_QGIS_plugin | MIT (código) + CC BY 4.0 (dados); plugin com licença própria | ~15 (antecessor ~116) / ~2 | `user-toolkit`: escolher região/coleção/território, ver ano a ano, exportar GeoTIFF e CSV, arquivos de legenda QML/LYRX/SLD/CSV; plugin Alerta: filtros, resumo, gráficos, antes/depois, exportações com dicionário de dados. [C] |
| **Google Earth Engine community** | https://github.com/google/earthengine-community | Apache-2.0 | ~839 | Só tutoriais e notebooks da comunidade; não é app — referência para receitas de dados, não de interface. [C] |
| **Avenza Maps** (fechado) | https://www.avenza.com/avenza-maps/ | Proprietária | — | Mapas georreferenciados offline pré-carregados, coleta com GPS + fotos + atributos, navegação offline, exportação para SIG, formulários. [I] |
| **SW Maps** (fechado) | https://play.google.com/store/apps/details?id=np.com.softwel.swmaps | Proprietária | — | Coletor GIS: ponto/linha/polígono com atributos, stakeout, medir distância e área, várias bases online e cache de tiles, PDFs geográficos, exportação GPKG/KMZ/Shapefile/GeoJSON/CSV. [I] |
| **Locus Map** (fechado) | https://www.locusmap.app/ | Proprietária | — | Mapas e roteamento offline, planejador de rota com perfil de elevação, gravação de trajeto e exportação, tela principal personalizável, rastreamento ao vivo. [I] |
| **Felt** (fechado) | https://felt.com/ | Proprietária | — | Estética e colaboração: app de campo offline, layouts de impressão com legenda/escala/norte, análise espacial, compartilhar link/embed, tabela de dados. [I] |

Notas: o GitHub de Cartes está **arquivado** (último envio em set/2026; o desenvolvimento foi para o Codeberg); CoMaps e GNOME Maps no GitHub são espelhos (issues no Codeberg/GitLab); o `user-toolkit` do MapBiomas mudou de `mapbiomas-brazil` para `mapbiomas` (o antigo, com ~116 estrelas, aponta para o novo).

---

## 2. Recursos que aparecem em vários deles e faltam no nosso (do mais comum ao mais raro)

Ordem por quantos dos 16 produtos com interface têm o recurso [C]. "Parcial" = temos uma versão menor.

### 2.1 Escolher camadas, estilos e fundo — 14 de 16 · no nosso: **parcial**
Temos só o MapBiomas 30/10 com opacidade e tema claro/escuro. Eles deixam escolher **o que está no mapa** e **qual desenho do mapa**:
- Organic Maps: folha de camadas (`fragment_toggle_map_layer.xml`, `item_layer.xml`) e strings de camadas: trânsito, trilha, ciclismo, satélite, metrô, terreno 3D, exterior (`android/app/src/main/res/values/strings.xml#L598-L606`, `#L750`, `#L828`).
- CoMaps: "Map Styles and Layers" (`android/app/src/main/res/values/strings.xml#L714`) e camada de trânsito (`#L712`).
- OsmAnd: "Configurar mapa — mudar estilo, camadas e outras opções" (`OsmAnd/res/values/strings.xml#L1086`, `#L4885`) e ação rápida de estilo (`#L1262`).
- Cartes: `StyleChooser.tsx`, `TerrainChooser.tsx`, `PanoramaxChooser.tsx`, `satellite.ts`, `styles.ts` (satélite, terreno, trilhos, transporte…) em https://github.com/cartesapp/cartes/tree/master/app/styles.
- GFW MapBuilder: aba de camadas com grupos, interruptores, radio, opacidade e versão (`src/js/components/leftPanel/layersPanel/LayersTabView.tsx`, `BasemapLayersGroup.tsx`, `LayerTransparencySlider.tsx`, `LayerVersionPicker.tsx`).
- GFW principal: menu de conjuntos de dados e menu de basemaps (`components/map-menu/components/sections/datasets/`, `components/basemaps/basemaps-menu/component.jsx`).
- Resource Watch: basemap e rótulos liga/desliga (`components/map/controls/basemap/component.jsx#L79-L87`).
- Every Door: várias imagens de fundo — Bing, WMS, TMS, MBTiles e vetor (`lib/screens/settings/imagery.dart`, `lib/models/imagery/`).
- Mergin Maps: temas de mapa do projeto (`app/qml/map/MMMapThemeDrawer.qml#L20-L60`) e busca de camadas (`app/qml/layers/MMLayersListSearchPage.qml#L21-L79`).
- QField: árvore de camadas + combo de tema no painel (`src/app/qml/QfDashBoard.qml#L32-L33`, `#L81`).
- GNOME Maps: popover de camadas GPX/KML com ligar/desligar (`src/layersPopover.js#L34-L59`).
- ODK Collect: fonte do basemap (`strings/src/main/res/values/strings.xml#L517-L519`) e "Basemap, styles, layers" (`#L853`); KoboToolbox: aba de overlays nas configurações do mapa (`jsapp/js/components/map/MapSettings.tsx#L80-L83`).
- StreetComplete: overlays (`app/src/commonMain/composeResources/values/strings.xml#L21`).
- Protomaps basemaps: 5 sabores (`styles/src/flavors.ts#L111`, `#L214`, `#L317`, `#L399`, `#L481`) e exemplo de troca de tema/idioma (`README.md#L8`).
- (Só não têm de forma clara: Headway — issue aberta pedindo troca de estilo, https://github.com/headwaymaps/headway/issues/85 — e o `user-toolkit` do MapBiomas, que troca coleção, território e estilo de base, não camadas.)

### 2.2 Busca de lugar e endereço — 10 de 16 · no nosso: **falta**
Nenhuma caixa de busca no `index.html`/`app.js`.
- Organic Maps: texto "Search" (`strings.xml#L23`), tela `fragment_search.xml` e categorias em `fragment_search_categories.xml`.
- CoMaps: "Search by name or an address or by point of interest category" (`README.md#L97`).
- OsmAnd: busca por perto (`OsmAnd/res/values/strings.xml#L426-L429`).
- Every Door: painel de navegação com `NominatimNavigator` (`lib/screens/modes/navigate.dart#L11-L38`).
- GNOME Maps: geocoder GraphHopper/Photon no README e `src/searchBar.js`, `src/searchPopover.js`.
- Headway: `README.md` ("searching for points of interest and addresses") e `services/frontend/www-app/src/components/SearchBox.vue`.
- Cartes: `app/PlaceSearch/index.tsx`, `_components/SearchBar.tsx`, `_components/SearchResults/SearchHistory.tsx` (histórico de buscas).
- OSM web: busca + "onde estou" + atalho de direções (`app/views/layouts/_search.html.erb#L9-L22`).
- GFW MapBuilder: `src/js/components/mapWidgets/searchWidget.tsx`; GFW principal: busca com coordenadas/graus decimais/UTM (`components/map-menu/components/sections/search/component.jsx#L29-L32`).
- Resource Watch: `components/map/controls/search/component.js`.
- Para nós: precisa funcionar **sem sinal** ou avisar com clareza que só busca com internet; salvar histórico e pontos vistos.

### 2.3 Marcar e salvar pontos (pinos, favoritos, listas) — 9 de 16 · no nosso: **falta** (só pino temporário de 12 s)
- Organic Maps: "Bookmarks and Tracks" (`strings.xml#L76`), `fragment_bookmark_list.xml`; issue aberta pedindo busca em favoritos, +54 (https://github.com/organicmaps/organicmaps/issues/808).
- OsmAnd: "My Places" (`OsmAnd/res/values/strings.xml#L4778`).
- GNOME Maps: favoritar/desfavoritar com estrela (`src/placeButtons.js#L57-L94`) e popover de favoritos (`src/favoritesPopover.js`).
- Cartes: `app/BookmarkButton.tsx`, `app/Bookmarks.tsx`, `app/QuickBookmarks.tsx`.
- QField: `src/app/qml_compat/BookmarkList.qml`, `BookmarkProperties.qml`.
- Mergin Maps: alvos de stakeout (`app/qml/map/MMStakeoutTools.qml`, `app/qml/gps/MMStakeoutDrawer.qml`).
- ODK Collect: "Add marker" (`strings.xml#L584`) e "Long press to place mark or tap add marker button" (`#L658`).
- StreetComplete: notas no mapa (`strings.xml#L62-L64`); Every Door: `lib/screens/editor/note.dart`.
- SW Maps e Avenza [I]: feições salvas com atributos/fotos.

### 2.4 Baixar região e gerenciar o que está guardado — 9 de 16 · no nosso: **parcial** (baixa sozinho a região atual, sem escolha, tamanho nem remoção)
- Organic Maps: `fragment_downloader.xml`, `activity_download_resources.xml`; CoMaps: `README.md#L89`.
- OsmAnd: mapas offline por região (padrão do app).
- StreetComplete: "Download data here" com limites ("Please zoom in further", "Stop the current download and download here instead?") (`strings.xml#L25-L28`).
- Every Door: download por grade de blocos com zoom base e limite de 20 blocos (`lib/screens/settings/downloader.dart#L29-L33`) e tela de caches com tamanho de cada um (`lib/screens/settings/caches.dart#L28-L32`).
- GNOME Maps: `src/downloads.js`, `src/preferencesDownloads.js`, `src/offlineDataSource.js`.
- Mergin Maps: `app/qml/dialogs/MMDownloadProjectDialog.qml`; QField: projetos locais + QFieldCloud (`src/app/qml/QfCloudScreen.qml`).
- ODK Collect: camadas offline (`strings.xml#L536`).
- Faltam no nosso: ver tamanho, apagar, baixar outra região, data/versão da coleção.

### 2.5 Régua/escala e medir distância e área — 5 apps + controle nativo · no nosso: **falta**
- Escala: `ScaleControl` do MapLibre (`maplibre/maplibre-gl-js/src/ui/control/scale_control.ts`), usado no Headway com 120 px (`services/frontend/www-app/src/components/BaseMap.vue#L331-L352`); QField (`src/app/qml_compat/ScaleBar.qml`); Mergin (`app/qml/map/components/MMMapScaleBar.qml`); GFW (`components/map/components/scale/component.jsx`).
- Medir distância e área: OsmAnd ("OsmAnd will connect the points with routes…", `OsmAnd/res/values/strings.xml#L4152`); QField (`src/app/qml/QfMeasuringTool.qml#L13-L14`, `#L76-L90` — vira área quando o primeiro e o último ponto se aproximam); Mergin (`app/qml/gps/MMMeasureDrawer.qml#L31-L87` — comprimento/perímetro e área); Cartes (`app/effects/useTerraDraw.ts#L3-L19`, usa `@watergis/maplibre-gl-terradraw` com linha, polígono, retângulo, círculo, mão livre, seleção); GFW MapBuilder (`measureContent.tsx#L32-L116` — área, perímetro, distância e escolha de unidades); exemplo oficial do MapLibre (`test/examples/measure-distances.html`).
- SW Maps [I]: "measure distance and area".

### 2.6 Gravar trajeto e exportar (GPX/KML/GeoJSON) — 8 de 16 · no nosso: **falta** (o `#registro` é de sensores, escondido e sem exportar trajeto)
- Organic Maps: gravador de trajeto (issue fechada, +78: https://github.com/organicmaps/organicmaps/issues/613), "Export GPX" (`strings.xml#L618`) e favoritos + trajetos juntos (`#L76`); CoMaps: `README.md#L107`, `#L109`.
- OsmAnd: salvar/parar gravação (`OsmAnd/res/values/strings.xml#L2816-L2818`) e ação rápida "Add track" (`#L229`).
- QField: sessão e configurações de rastreio com intervalo de tempo, distância mínima e limite de erro (`src/app/qml/QfTrackerSettings.qml#L33-L64`, `src/app/qml_compat/TrackingSession.qml`).
- Mergin Maps: `app/qml/map/MMRecordingTools.qml`, `app/qml/dialogs/MMPositionTrackingDialog.qml`; issue aberta de média de posição, +8 (https://github.com/MerginMaps/mobile/issues/1709).
- Every Door: botão de trajeto (`lib/widgets/track_button.dart`).
- GNOME Maps: camadas GPX e KML (`src/gpxShapeLayer.js`, `src/kmlShapeLayer.js`).
- ODK Collect: intervalo e precisão de geotrace/geoshape (`strings.xml#L634-L646`).
- Locus e SW Maps [I]: gravação de trajeto e exportação em vários formatos.

### 2.7 Compartilhar posição, ponto ou link do mapa — 6 de 16 · no nosso: **falta**
- Organic Maps: item "Share My Location" no menu inferior do iOS (`iphone/Maps/UI/BottomMenu/Menu/BottomMenuPresenter.swift`, string em `strings.xml#L198`).
- Cartes: `navigator.share` quando existe, com URL que carrega o ponto clicado ou o lugar (`app/ShareButton.tsx#L17`, `#L31-L35`).
- OSM web: painel de compartilhar com link longo/curto, "incluir marcador" arrastável, embed em HTML, geo URI e imagem (`app/views/share_panes/show.html.erb#L1-L35`, `app/assets/javascripts/leaflet.share.js#L3-L93`).
- GNOME Maps: diálogo "enviar para" com resumo e link + botão copiar (`src/sendToDialog.js#L68-L72`, `#L165-L174`).
- GFW MapBuilder: `src/js/components/mapWidgets/shareWidget.tsx`; GFW principal: `components/modals/share/component.jsx`; Resource Watch: modal com links, redes sociais, link curto e copiar (`components/modal/share-modal/share-modal-component.js#L11-L60`).
- Ponto de atenção: QField tem issue aberta pedindo compartilhar por `geo:` URI (+4: https://github.com/opengisch/QField/issues/4808) — sinal de que é lacuna até em app maduro.

### 2.8 Coordenadas: ver, copiar e ir para — 6 de 16 · no nosso: **falta**
- OsmAnd: formatos de coordenada e busca de EPSG (`OsmAnd/res/values/strings.xml#L442-L447`).
- QField: localizador com entrada/colagem de coordenada e encaixe (`src/app/qml/QfCoordinateLocator.qml#L43-L87`).
- Mergin Maps: "GPS info" com fonte, status, longitude, latitude, X e Y (`app/qml/gps/MMGpsDataDrawer.qml#L27`, `#L69-L160`).
- GFW principal: busca por "Coordinates", "Decimal degrees" e "UTM coordinates" (`components/map-menu/components/sections/search/component.jsx#L29-L32`); GFW MapBuilder: formulário de coordenadas em graus decimais e DMS (`coordinatesForm.tsx`, `coordinatesDDSection.tsx`, `coordinatesDMSSection.tsx`).
- ODK Collect: resultado com latitude, longitude, altitude e precisão (`strings.xml#L588`).
- GNOME Maps: Plus Codes (`src/openlocationcode/openlocationcode.js`) e cópia do resumo com link (`src/sendToDialog.js#L68-L72`).

### 2.9 Legenda viva, ligada às camadas — 5 de 16 · no nosso: **parcial** (legenda no menu, mas lista fixa de 20 códigos em `docs/app.js#L375-L376`, igual para qualquer região)
- GFW principal: cada item de legenda tem barra de ferramentas com opacidade, visibilidade, informação, camadas, enquadrar e remover (`components/legend/components/legend-item-toolbar/`), tipos básico/proporcional/coroplético/gradiente e texto explicativo da camada (`layer-statement`).
- GFW MapBuilder: `src/js/components/legend/Legend.tsx`, `ManualLegend.tsx`, `generateLegendItems.tsx`.
- Every Door: `lib/widgets/legend.dart` e `lib/helpers/legend.dart#L9-L29` (item de legenda com cor ou ícone, "Outros" para o resto).
- QField: `src/app/qml_compat/Legend.qml`; Resource Watch: `css/components/ui/legend.scss` (base do componente de legenda que usam).
- MapBiomas user-toolkit: legenda gerada das mesmas cores do mapa (`core/v1/legend.js#L6-L69`) e arquivos de legenda QML/LYRX/SLD/CSV (`legend-colors/coverage/`).

### 2.10 Ficha do lugar / cartão de informação rico — 5 de 16 · no nosso: **parcial** (só as duas classes e a distância, `docs/app.js#L338-L350`)
- Headway: `PlaceCard.vue#L25-L75` — site, telefone, "aberto/fechado agora", tabela de horários com "mostrar mais", botão de copiar em cada campo, link para editar no OSM.
- Cartes: `app/OsmFeatureUI.tsx`, `FeatureImage.tsx` (fotos da Wikipédia), `OpeningHours.tsx`, `PlaceButtonsUI.tsx`.
- GNOME Maps: `src/placeView.js#L76-L102` (link da Wikipédia, horários) e `src/placeButtons.js` (favorito, rota, enviar).
- Organic Maps: página do lugar em folha inferior (`fragment_place_description.xml`, `bottom_sheet.xml`).
- Every Door: ficha de edição com campos tipados (`lib/screens/editor/sheet.dart`, `lib/fields/`) e histórico de versões com changeset (`lib/screens/editor/versions.dart#L43-L59`).

### 2.11 Buscar por categoria de POI / "o que tem perto" — 6 de 16 · no nosso: **falta**
- CoMaps: `README.md#L97`; Organic Maps: `fragment_search_categories.xml` e "Recently Used" (`strings.xml#L909`); OsmAnd: "Search around" (`OsmAnd/res/values/strings.xml#L426-L429`).
- Cartes: busca rápida de categorias com Fuse (tolerante a acento/erro de digitação) e `categories.yaml` (`app/QuickFeatureSearch.tsx#L25-L45`).
- Headway: página "perto de você" por tipo de lugar (`services/frontend/www-app/src/pages/NearbyPage.vue#L1-L16`, `PlaceKindLayer.ts`).
- GNOME Maps: `src/poiCategories.js`, `src/poiCategoryRow.js`.

### 2.12 Ir até um ponto: rumo, distância restante, rota ou stakeout — 10 de 16 · no nosso: **falta**
- Mergin Maps: painel de stakeout com distância restante, modo de proximidade abaixo de 1 m e "alvo alcançado" em 0,1 m (`app/qml/gps/MMStakeoutDrawer.qml#L27-L34`), altura animada (`#L60-L63`).
- QField: vista de informações de navegação (`src/app/qml_compat/NavigationInformationView.qml`) e localizador com rumo.
- Every Door: painel de navegação até um lugar buscado no Nominatim (`lib/screens/modes/navigate.dart#L11-L38`).
- GNOME Maps: botão de rota a partir do lugar (`src/placeButtons.js#L98-L128`).
- Roteamento completo (não só rumo): Organic Maps e CoMaps (`README.md#L99`), OsmAnd (`plan_route`), Headway (`README.md`: carro, bicicleta, a pé), Cartes (`app/itinerary/Itinerary.tsx`, `Timeline.tsx`), OSM web (`app/views/directions/show.html.erb#L25-L34`).
- SW Maps e Locus [I]: stakeout/guia por rumo.

### 2.13 Satélite, imagens aéreas e fotos de rua — 5 de 16 · no nosso: **falta**
- Cartes: `app/styles/satellite.ts`, `Panoramax.tsx`, `PanoramaxChooser.tsx`; Every Door: `lib/models/imagery/` (Bing, WMS, TMS, MBTiles, vetor) e `settings/imagery.dart`.
- Organic Maps: camada satélite (`strings.xml#L604`).
- GFW MapBuilder: grupo de imagens e modal de imagens recentes com nuvem, dia, mês e estilo (`ImageryLayersGroup.tsx`, `RecentImagery/RecentImageryModal.tsx`, `CloudSlider.tsx`, `MonthSelector.tsx`).
- ODK Collect: escolha de fonte de basemap (`strings.xml#L517-L519`).
- SW Maps e Avenza [I]: bases online/PDFs georreferenciados.

### 2.14 Tema escuro que segue o sistema/sensor (além do sol) — 4 de 16 · no nosso: **parcial** (já temos sol + manual, `docs/app.js#L126-L149`)
- OsmAnd: 4 modos — segue o app, sensor de luz, nascer/pôr do sol e sempre noite (`OsmAnd/res/values/strings.xml#L1286-L1289`).
- StreetComplete: Claro / Escuro / Padrão do sistema (`strings.xml#L579-L582`).
- Organic Maps: "Night style when navigating in the dark" (`strings.xml#L207`) e issue pedindo seguir o sistema, +62 (https://github.com/organicmaps/organicmaps/issues/749).
- GNOME Maps: `@media (prefers-color-scheme: dark)` (`data/style.css#L113`).

### 2.15 Onboarding e ajuda passo a passo dentro do app — 4 de 16 · no nosso: **parcial** (tela de abertura estática, boa, mas sem dicas contextuais)
- QField: guia com passos de informação e de ação, botões Anterior/Próximo/Concluir (`src/app/qml/QfGuide.qml#L17-L73`) e tela de boas-vindas com projetos recentes (`QfWelcomeScreen.qml#L18-L35`).
- StreetComplete: tutorial em 5 telas (`strings.xml#L195-L205`) e instruções com ilustração do pino que acompanham a rotação do mapa (`#L112-L114`).
- Mergin Maps: assistente de projeto (`app/qml/project/MMProjectWizardPage.qml`) e diálogo de novidades (`app/qml/dialogs/MMWelcomeToNewDesignDialog.qml`).
- ODK Collect: primeira abertura com "Configure with QR code", "Manually enter project details" e "Try a demo" (`strings/src/main/res/values/strings.xml#L1198-L1207`).

### 2.16 Relevo: curvas de nível, sombreamento e 3D — 5 de 16 · no nosso: **falta**
- OsmAnd: "Contour lines, hillshade, slope" (`OsmAnd/res/values/strings.xml#L2641`, `#L3367`); CoMaps: `README.md#L91` (curvas de nível, picos, trilhas).
- Organic Maps: camadas "3D Terrain" (`strings.xml#L750`) e "Outdoors" (`#L828`).
- Cartes: `app/styles/TerrainChooser.tsx`, `terrainLayers.ts`.
- QField: `src/3d/qml/QfMapCanvas3D.qml`, `QfTerrainMesh.qml`.
- MapLibre: exemplos de terreno 3D, contornos e hillshade (`test/examples/3d-terrain.html`, `add-contour-lines.html`, `add-a-hillshade-layer.html`, `sky-fog-terrain.html`).
- Locus [I]: mapas com dados de elevação.

### 2.17 Formulários de campo e exportação de dados — 5 de 16 · no nosso: **falta** (fora do escopo atual; listado por completude)
- ODK Collect: widgets geográficos e formulários XForms (Apache-2.0); KoboToolbox: configurações do mapa e widgets geo do Enketo (`jsapp/js/components/map/MapSettings.tsx#L80-L83`, `enketo-core/src/widget/geo/geopicker.js#L27-L44`).
- QField: `FeatureForm.qml`, `QfSketcher.qml`; Mergin Maps: `app/qml/form/` (editores, calendário, foto, QR) e filtros (`app/qml/filters/MMFiltersDrawer.qml`).
- Every Door: campos tipados e criação por lista de presets (`lib/fields/`, `lib/screens/editor/tags.dart`).
- SW Maps e Avenza [I]: atributos personalizados, fotos, áudio e exportação CSV/XLS/GPKG.

### 2.18 Idioma e tradução da interface — 12 de 16 · no nosso: **falta** (só pt-BR; para o público atual é aceitável)
- OSM web: 114 arquivos de idioma em `config/locales/`; StreetComplete: seletor de idioma (`strings.xml#L576-L577`); Mergin Maps: `app/i18n/` (dezenas de `.ts`); Headway: `services/frontend/www-app/src/i18n/index.ts` (en-US e es); GFW MapBuilder: `src/js/components/header/LanguageDropdown.tsx`.
- Organic Maps, CoMaps, OsmAnd, QField e ODK Collect têm traduções comunitárias; plugin do MapBiomas Alerta: PT/ES/EN.
- Até MapLibre precisa: os rótulos dos controles vêm em inglês por padrão (`src/ui/default_locale.ts`) e aceitam tradução pela opção `locale` — o nosso não passa `locale`, então o botão de atribuição fala inglês com leitor de tela.

### 2.19 Linha do tempo, comparação de anos e cortina — 4 de 16 · no nosso: **falta** (só 2025)
- MapBiomas user-toolkit: "view the maps year by year" (`README.md#L24`), Brasil Coleção 11 cobre 1985–2025 (`#L55`), `core/v1/layers.js`.
- GFW principal: linha do tempo com seletores de data (`components/map/components/legend/components/timeline/component.jsx#L27-L48`) e passos por ano (`components/legend/components/legend-item-timestep/`); GFW MapBuilder: faixas de data MODIS/VIIRS (`DateRangeModis.tsx`, `DateRangeVIIRS.tsx`).
- Resource Watch: cortina entre duas camadas (`components/map/plugins/compare/component.jsx#L13-L80`, `mapbox-compare.js`).
- Cartes: seletor de data em itinerários (`app/itinerary/DateSelector.tsx`).
- Biblioteca pronta: `maplibre/maplibre-gl-compare` (ISC).

### 2.20 Outros que valem nota (menos comuns ou já resolvidos no nosso)
- **Calibração da bússola com instrução**: Organic Maps ("figure-eight motion", `strings.xml#L277`); OsmAnd ("Compass calibration needed", `#L478`, e segurar o botão para mudar orientação, `#L1209`). O nosso avisa instabilidade, mas não ensina a calibrar.
- **Tela sempre acesa e trava de toque**: o nosso já usa `wakeLock` e o SW Maps [I] tem "keep display on"; QField tem trava de toque para evitar toques acidentais com o celular no bolso ou na mão (`src/app/qml/QfScreenLocker.qml`).
- **Atribuição por camada**: Every Door mostra a atribuição da imagem ativa no canto (`lib/widgets/attribution.dart#L9-L26`); Headway tem página de atribuições (`AttributionsPage.vue`); GFW tem modal de atribuições (`components/map/components/attributions/attributions-modal/component.jsx`). O nosso já tem compacta + fontes no rodapé.
- **Privacidade explícita na abertura**: Organic Maps e StreetComplete explicam o que sai do celular (`privacy_html` do StreetComplete); o nosso já diz que a posição não sai do aparelho.

---

## 3. Acabamento visual: o que dá a cara de "app profissional"

Isto é o que separa "página que funciona" de "app que a pessoa confia no mato". Exemplos concretos do que vi:

### 3.1 Tipografia com papéis, não tamanhos soltos
- **Headway** define papéis no CSS: título 1,375 rem/700, número 1,25 rem/700, cabeçalho 0,875 rem/600, corpo 0,875 rem, secundário 0,8125 rem cinza, legenda 0,75 rem (`services/frontend/www-app/src/css/app.scss#L41-L75`) e uma paleta curta em variáveis (`quasar.variables.scss#L17-L45`: azul, teal 50–700, âmbar 50–700, cinzas de fundo e rótulo).
- **Mergin Maps** tem uma escala inteira (h1–h3, t1–t5, p1–p7) com altura de linha fixa e cor por papel (`app/qml/components/MMText.qml#L15-L70`).
- **Nosso:** `estilo.css` usa system-ui 16 px/1.3 com títulos de 26, 19 e 15 px e textos 16/14/13/12,5. Funciona, mas não há uma escala nomeada; padronizar 4–5 papéis (título, número, corpo, secundário, legenda) com alturas de linha fixas deixaria mais "desenhado".

### 3.2 Ícones e componentes consistentes
- **Mergin Maps** tem biblioteca própria de componentes: `MMIcon.qml`, `MMBadge.qml`, `MMRoundButton.qml`, `MMSegmentControl.qml`, `MMToolbar.qml`, `MMNotification.qml`, `MMInfoBox.qml`, `MMShadow.qml` (https://github.com/MerginMaps/mobile/tree/master/app/qml/components).
- **QField**: `QfActionButton.qml`, `QfBadge.qml`, `QfToolButton` no painel, com tema único (`src/gui/qml/`, `src/app/qml/QfDashBoard.qml`).
- **Every Door**: estilo de desenho com contorno automático conforme a luminância (`lib/helpers/draw_style.dart#L10-L37`), ícones SVG em cache (`lib/helpers/cached_svg_source.dart`), emoji de tag (`lib/helpers/tags/tag_emoji.dart`).
- **MapLibre**: os controles já vêm com SVG e rótulos acessíveis traduzíveis (`src/ui/default_locale.ts`).
- **Nosso:** SVGs inline com traço 2,2 e cantos redondos (`index.html`, `estilo.css#L9`), consistentes entre si. O que destoa é o controle de atribuição do MapLibre (estilo e idioma padrão).

### 3.3 Folhas que sobem de baixo com encaixes e gesto
- **Cartes**: `ModalSheet.tsx#L8-L9` usa `react-modal-sheet` com pontos de encaixe `[-50, 0.5, 150, 100, 0]` e abertura inicial em `initialSnap = 3`; lembra tutoriais já vistos em `localStorage` (`#L14-L19`). Também tem `SideSheet.tsx`.
- **Every Door**: a ficha de edição é uma `BottomEditorPane` (`lib/screens/editor/sheet.dart#L31-L39`), com painel de status (`lib/widgets/status_pane.dart`) e painel de POIs (`lib/widgets/poi_pane.dart`).
- **Organic Maps**: todo o lugar abre em folha inferior com alça (`android/app/src/main/res/layout/bottom_sheet.xml`, `bottom_sheet_handle.xml`).
- **QField**: o painel é uma gaveta interativa, com largura limitada pela tela e árvore de camadas + tema no mesmo lugar (`QfDashBoard.qml#L44`, `#L81`, `#L102-L108`).
- **Mergin Maps**: stakeout anima a altura do painel com `Easing.InOutQuad` (`MMStakeoutDrawer.qml#L60-L63`).
- **Nosso:** `#folha` tem altura fixa de 78%, transição de 0,2 s e fecha no fundo (`estilo.css#L57-L60`, `app.js#L370-L374`); o cartão do ponto some sozinho em 12 s (`app.js#L349`). Adicionar arrastar para fechar e 2–3 encaixes (fechada / meia / inteira) aproxima do padrão de todos eles.

### 3.4 Controles que somem quando não estão em uso
- **Mergin Maps**: `MMHidingBox.qml` mostra o conteúdo, espera 3 s e some em 1 s com fade (`MMMapScaleBar.qml#L31-L32`); o overlay usa fundo em pílula com 80% de opacidade (`MMHidingBox.qml#L17-L28`).
- **Nosso:** o MapLibre já esconde o "mostrar atribuição" depois do load (`app.js#L159`), mas os botões do painel, norte e cartão ficam sempre visíveis; esconder o que é secundário durante a navegação deixa o mapa respirar (cuidado para não esconder o que a pessoa precisa tocar).

### 3.5 Cartões de lugar com ações claras
- **Headway**: `PlaceCard.vue` usa `PlaceField` com ícone + texto + botão de copiar; horário mostra "aberto/fechado" e expande para tabela (`OpeningHoursStatus.vue`, `OpeningHoursTable.vue`).
- **GNOME Maps**: o rodapé do lugar tem estrela de favorito, botão de rota e "enviar para" (`src/placeButtons.js`), e a vista do lugar tem link da Wikipédia e foto (`src/placeView.js#L59-L102`).
- **GFW**: cada item de legenda tem botões de opacidade, informação, camadas, enquadrar e remover, todos com dica flutuante (`components/legend/components/legend-item-toolbar/`).
- **Nosso:** o cartão do ponto tocado tem cor + nome + "30 m/10 m" + distância, que é bom e direto; falta transformá-lo em ponto de partida para ações (copiar coordenadas, salvar, compartilhar, ir até).

### 3.6 Cores, modo escuro e contraste
- **Headway** separa cores de rota ativa/inativa e fundos de campo de busca (`quasar.variables.scss#L17-L25`); **OsmAnd** oferece 4 formas de escolher dia/noite (`strings.xml#L1286-L1289`); **GNOME Maps** adapta botões circulares e cartões no escuro (`data/style.css#L108-L120`).
- **Nosso:** o `.noite` troca variáveis CSS, escurece os painéis e limita o brilho do MapBiomas (`app.js#L110-L112`, `estilo.css#L131-L139`). É um dos pontos mais fortes do nosso acabamento; só falta a opção "seguir o sistema".

### 3.7 Primeira abertura, estados vazios e tutoriais
- **StreetComplete**: tutorial curto com subtítulos e botões "Next"/"Let's go!" (`strings.xml#L195-L205`), e ilustrações contextuais que giram junto com o mapa (`#L112-L114`).
- **QField**: `QfGuide.qml` destaca elementos reais da tela e avança com ações; `QfWelcomeScreen.qml` mostra projetos recentes em vez de tela vazia.
- **Mergin Maps**: estados vazios com texto e link de ajuda (ex.: "There are currently no map themes… Learn more about how to setup themes", `MMMapThemeDrawer.qml#L24-L29`).
- **Every Door**: `lib/screens/loading.dart` e `lib/widgets/status_pane.dart` dão feedback de carregamento/download.
- **Nosso:** a abertura é boa (3 dicas + aviso do carro + botão desabilitado até carregar + erro após 25 s, `index.html#L63-L80`). O próximo passo é dica contextual no primeiro uso de cada função (primeiro toque no mapa, primeira vez sem sinal, primeira bússola instável).

### 3.8 Movimento e transições
- **GNOME Maps**: transição de 150 ms no botão de controle (`data/style.css#L178`).
- **Mergin Maps**: animação de altura do painel de stakeout (`MMStakeoutDrawer.qml#L60-L63`).
- **MapLibre**: exemplos oficiais de `flyTo`, voo lento e sequência de locais (`test/examples/fly-to-a-location.html`, `slowly-fly-to-a-location.html`, `jump-to-a-series-of-locations.html`).
- **Nosso:** a transição de câmera de 700 ms com ease-out (`app.js#L270-L278`) e a física da seta já são acima da média; dá para reaproveitar o mesmo padrão em abrir/fechar cartões e no botão "ir até".

---

## 4. Bibliotecas e componentes abertos para reaproveitar

Tudo aqui tem licença permissiva (MIT/ISC/BSD/Apache/OFL) compatível com uma página pública. **Código dos apps GPL/AGPL (OsmAnd, StreetComplete, Every Door, Cartes, QField, Mergin, OSM web, KoboToolbox) não pode ser copiado** para o nosso repositório sem abrir o nosso código na mesma licença — use como referência de padrão, não como fonte. Organic Maps é Apache-2.0, mas é C++ (não serve para o PWA). GFW, Resource Watch e MapBiomas são MIT, mas são React/EE e pesados; a ideia se aproveita, o código nem sempre.

| O que | Link | Licença | Estrelas | Para que serve no nosso |
|---|---|---|---|---|
| **MapLibre GL JS** (controles + `locale`) | https://github.com/maplibre/maplibre-gl-js (controles em `src/ui/control/`, rótulos em `src/ui/default_locale.ts`) | BSD-3-Clause | ~12,4 mil | Já usamos. Ativar `ScaleControl`, `FullscreenControl` se fizer sentido, e passar `locale` em pt-BR para os rótulos dos controles. Exemplos: medir distância, localizar usuário, trocar idioma. |
| **`@maplibre/maplibre-gl-geocoder`** | https://github.com/maplibre/maplibre-gl-geocoder | ISC | ~104 | Caixa de busca pronta (Nominatim/Photon ou fonte própria), com resultados, marcador e popup; pode ser usada fora do mapa (`addTo(seletor)`). Precisa de internet e respeitar a política de uso do serviço. |
| **`maplibre-gl-compare`** | https://github.com/maplibre/maplibre-gl-compare | ISC | ~58 | Cortina (swipe) entre dois mapas sincronizados — comparação de anos/coleções. Repositório pequeno e sem envios desde jan/2023; testar antes. |
| **`@watergis/maplibre-gl-terradraw`** | https://github.com/watergis/maplibre-gl-terradraw | MIT | ~170 | Controle de desenho/medição para MapLibre (linha, polígono, retângulo, círculo, mão livre, seleção), com área/distância via Turf. É o que o Cartes usa (`app/effects/useTerraDraw.ts`). |
| **Terra Draw** | https://github.com/JamesLMilner/terra-draw | MIT | ~1,2 mil | Núcleo do anterior, caso queiramos só o motor de desenho e interface própria. |
| **Turf.js** | https://github.com/Turfjs/turf | MIT | ~10,6 mil | Cálculo de distância, área, rumo, ponto ao longo da linha (para "faltam 230 m") e recortes. Já temos haversine própria em `app.js#L33-L41`; o Turf evita reinvenção em área de polígono. |
| **PMTiles JS + `@protomaps/basemaps` + `basemaps-assets`** | https://github.com/protomaps/PMTiles · https://github.com/protomaps/basemaps · https://github.com/protomaps/basemaps-assets | BSD-3 (código), CC0 (desenho), OFL (fontes) | ~3,3 mil / ~797 / ~96 | Já usamos. Dá para gerar novos sabores (`flavors.ts`: light, dark, white, grayscale, black) e usar os 5 exemplos oficiais de tema/idioma. |
| **Lucide / Tabler Icons / Material Symbols** | https://github.com/lucide-icons/lucide · https://github.com/tabler/tabler-icons · https://github.com/google/material-design-icons | ISC / MIT / Apache-2.0 | ~27 mil / ~23 mil / ~55 mil | Ícones prontos e consistentes para busca, régua, marcador, compartilhar, camadas — se resolvermos trocar os SVGs feitos à mão. |
| **flatbush** | https://github.com/mourner/flatbush | ISC | ~1,6 mil | Índice espacial rápido para achar a via mais próxima ou POIs sem varrer todas as feições a cada 1,5 s (hoje `app.js#L521-L538` usa `queryRenderedFeatures`). |
| **suncalc** | https://github.com/mourner/suncalc | BSD-2 | ~3,5 mil | Alternativa madura para o cálculo do sol, se quisermos fases da lua ou horários de crepúsculo. O nosso `alturaSol` já resolve o tema noturno. |
| **react-modal-sheet** | https://github.com/Temzasse/react-modal-sheet | MIT | ~1,2 mil | É o que o Cartes usa para a folha arrastável; para nós, que não temos React, vale como **referência de comportamento** (encaixes, fundo, arrastar) — replicar em CSS/JS é pequeno. |
| **`iD` (editor OSM)** | https://github.com/openstreetmap/iD | ISC | ~4 mil | Só se algum dia pensarmos em edição OSM; fora do escopo agora. |

**Não recomendo puxar agora:** `@vizzuality/layer-manager` e `vizzuality-components` (estão em Resource Watch, são React e antigos), `wri/gfw-components` (biblioteca React legada, 4 estrelas), `mapbox-gl-draw` (ISC, mas feito para Mapbox; o Terra Draw é mais moderno para MapLibre).

---

## 5. As 10 sugestões, por ordem de impacto para quem usa no campo

Critério: primeiro o que **resolve uma dor concreta no campo com pouco código**, depois o que depende de mais dados/espaço. Esforço: **B** = até um dia de trabalho, **M** = alguns dias, **A** = semanas ou dados novos.

### 1. Régua, escala e modo "Medir" (esforço: B–M)
- **O que:** `ScaleControl` sempre visível (`maxWidth: 120`, métrico, como no Headway) e um botão "Medir" na folha de opções: tocar no mapa adiciona vértices; mostra distância acumulada (m/km) e, ao fechar o polígono (primeiro e último ponto a menos de ~10 px, como no `QfMeasuringTool.qml#L13-L14`), área em m²/ha; botões desfazer/limpar/copiar.
- **Por quê:** medir talhão, distância até a porteira, largura de faixa, área desmatada — é a ferramenta que o produtor/pesquisador pede primeiro e hoje não existe. A escala também aumenta a confiança no mapa.
- **De onde vem:** QField, Mergin, Cartes, GFW MapBuilder, OsmAnd; biblioteca `@watergis/maplibre-gl-terradraw` (MIT) + Turf (MIT) ou cálculo próprio usando `distancia`/`rumoEntre` que já temos.
- **Como não fazer:** não esconder no menu de opções a ponto de ninguém achar; botão flutuante ou item de destaque.

### 2. Salvar pontos e "ir até" com rumo e distância restante (esforço: M)
- **O que:** no cartão do ponto tocado, "Salvar este ponto" com nome (e nota opcional). Lista "Meus pontos" na folha, com distância até cada um; ao escolher "Ir até", aparece o alvo no mapa, a distância restante e a seta do rumo (sem roteamento por ruas), com "cheguei" ao ficar a menos de ~10 m. Guardar em `localStorage` (como `prefs` e `ultimaPos`), funcionar offline e permitir exportar/compartilhar GPX/KML.
- **Por quê:** no campo a pessoa marca porteira, nascente, ponto de coleta, casa de conhecido e precisa voltar depois; hoje o pino some em 12 s (`app.js#L349`).
- **De onde vem:** stakeout do Mergin (`MMStakeoutDrawer.qml#L27-L34`: 1 m de proximidade, 0,1 m para "alvo alcançado"), QField (`QfBookmarkList.qml`, `NavigationInformationView.qml`), favoritos do Organic Maps e GNOME Maps, botão de trajeto do Every Door.
- **Dica:** a bússola e a física da seta que já temos servem quase prontas para a seta até o alvo.

### 3. Busca de lugar (com internet) + coordenadas (esforço: M)
- **O que:** campo de busca que consulta Photon/Nominatim quando há sinal (ou `@maplibre/maplibre-gl-geocoder`, ISC), lista com distância e toque que leva ao ponto; **sem sinal, avisar** "Busca precisa de internet — mostrando seus pontos salvos". Mostrar lat/lon do ponto tocado e da posição atual com botão de copiar, e "ir para coordenadas" (colar e centralizar).
- **Por quê:** achar uma fazenda/estrada pelo nome ou colar coordenada recebida no WhatsApp é uso diário; hoje só dá para tocar no mapa às cegas.
- **De onde vem:** Organic/CoMaps, Cartes, Headway, GNOME Maps, OSM web; coordenadas no Mergin (`MMGpsDataDrawer.qml`), QField (`QfCoordinateLocator.qml`) e GFW (`search/component.jsx#L29-L32`).
- **Cuidado:** privacidade — só enviar o texto digitado ao serviço online, nunca a posição do aparelho; cachear resultados da sessão.

### 4. Compartilhar posição e ponto (esforço: B)
- **O que:** "Compartilhar este ponto" no cartão do ponto tocado/salvo e "Compartilhar minha posição" no painel, usando `navigator.share` (Android/iOS) com texto + link `geo:`/OSM/Google Maps, e cópia para a área de transferência como alternativa (como o Cartes em `ShareButton.tsx#L17`, `#L31-L35`, e o geo URI do OSM web `share_panes/show.html.erb#L30-L32`). Incluir precisão do GPS e, se houver, o nome da via e a classe do MapBiomas.
- **Por quê:** pedir resgate, avisar onde está, mandar o ponto para o colega — hoje a pessoa tem que tirar print ou ditar número.
- **De onde vem:** Organic Maps ("Share My Location"), Cartes, OSM web, GFW, Resource Watch, GNOME Maps.

### 5. Legenda viva por camada e por área (esforço: M)
- **O que:** calcular no build quais classes existem em cada região (e a % de cada uma); mostrar "Classes nesta área" ordenada por presença, com a classe do ponto atual/pin destacada, e deixar a legenda a um toque (botão flutuante ou dentro do cartão). Oferecer a legenda completa com os códigos oficiais e um link para a legenda em QML/CSV do `user-toolkit` do MapBiomas.
- **Por quê:** a legenda de hoje é uma lista fixa de 20 códigos (`app.js#L375-L376`) igual para qualquer região; mostrar o que realmente existe reduz ruído e ajuda quem não conhece os nomes das classes.
- **De onde vem:** GFW (item de legenda com opacidade/visão/info), Every Door (`legend.dart`), QField (`Legend.qml`), MapBiomas (`core/v1/legend.js`).

### 6. Camadas e fundo com controle claro + satélite opcional (esforço: M)
- **O que:** reorganizar a folha em "Mapa": segmento "MapBiomas / Mapa comum", opacidade, tema; presets "Só MapBiomas" (sem rótulos/ruas), "Mapa + MapBiomas" (atual) e "Satélite + MapBiomas" (online, com atribuição, sem baixar para offline); opcionalmente camada de água/hidrografia e de estradas separada.
- **Por quê:** a base atual só tem ruas e nomes; para se orientar em área rural, imagem de satélite e um controle explícito do que está ligado pesam mais do que ruas.
- **De onde vem:** seletor de estilos do Cartes (`StyleChooser`, `satellite.ts`), fonts de imagem do Every Door, camada satélite do Organic Maps, basemaps do ODK; protótipos de tema/idioma do Protomaps (`theme_language.html`).
- **Cuidado:** satélite é pesado e tem licença própria (usar fonte com atribuição e não guardar em cache offline sem permissão); manter o offline atual (base + MapBiomas) intacto.

### 7. Comparar anos e coleções (esforço: A, começar simples)
- **O que:** fase 1 — "classe neste ponto em 2024 × 2025" no cartão (precisa dos blocos do ano anterior, pequenos); fase 2 — cortina/deslizador entre duas camadas usando `maplibre-gl-compare` (ISC) ou slider de opacidade entre dois rasters; fase 3 — linha do tempo com os anos disponíveis por região.
- **Por quê:** o MapBiomas é uma série histórica (1985–2025, `user-toolkit/README.md#L24`, `#L55`); ver "o que era antes e o que é agora" é o diferencial que nenhum concorrente de navegação tem.
- **De onde vem:** `user-toolkit` (ano a ano), GFW (linha do tempo), Resource Watch (cortina), `maplibre-gl-compare`.
- **Cuidado:** cada ano extra aumenta o download offline da região (hoje 20–25 MB); começar por comparação pontual no toque e por um ano anterior só para o recorte.

### 8. Acabamento e ajuda para quem não é técnico (esforço: B–M)
- **O que:** (a) passar `locale` pt-BR ao MapLibre para os controles falarem português (hoje o botão de atribuição está em inglês, `src/ui/default_locale.ts`); (b) `aria-live="polite"` no status ("Procurando posição", "GPS fraco", "Pronto: o mapa funciona sem sinal") e remover `user-scalable=no` do viewport (`index.html#L5`) para permitir ampliar texto; (c) respeitar `prefers-reduced-motion` nas transições; (d) folha arrastável com 2–3 encaixes e cartões com a mesma linguagem; (e) dicas contextuais na primeira vez de cada função (primeiro toque, primeira bússola instável, primeira vez offline), no estilo dos passos do `QfGuide.qml` e do tutorial do StreetComplete; (f) escala tipográfica nomeada (Headway/Mergin) e ícones de uma biblioteca só (Lucide/Tabler).
- **Por quê:** o público é leigo; cada texto em inglês, botão pequeno ou coisa que "some sem explicação" gera ligação pedindo ajuda.

### 9. Gerenciador de regiões offline (esforço: B–M)
- **O que:** na folha, seção "Mapas guardados": região atual com tamanho em MB, data da coleção, barra de progresso, botão "Apagar"; lista das outras regiões com tamanho estimado e "Baixar" (mantendo o automático para a região atual). Mostrar o espaço usado e pedir `storage.persist()` com explicação curta.
- **Por quê:** hoje o download é automático e invisível; quem vai para o campo quer ter certeza de que baixou, quanto ocupa e poder liberar espaço.
- **De onde vem:** Every Door (`downloader.dart` com grade e limite, `caches.dart` com tamanhos por cache), Organic Maps (download de mapas), StreetComplete ("Download data here"), GNOME Maps (`downloads.js`).

### 10. Gravar trajeto de campo e exportar (esforço: M)
- **O que:** transformar o `#registro` (hoje escondido e só de sensores) em "Gravar trajeto" visível: iniciar/parar, pontos e distância em tempo real, salvar no celular, exportar GPX/KML/GeoJSON e, junto com "Meus pontos", CSV. Opções simples: distância mínima entre pontos e precisão mínima (como `QfTrackerSettings.qml#L33-L64`).
- **Por quê:** pesquisa de campo, caminho percorrido, perímetro andado; é o pedido natural de quem já usa o modo de registro.
- **De onde vem:** Organic Maps/CoMaps/OsmAnd, QField, Mergin, Every Door (`track_button.dart`), GNOME Maps (GPX/KML).
- **Cuidado:** deixar claro que o arquivo tem a posição e não sai do celular sem a pessoa mandar.

### O que eu **não** copiaria agora
Roteamento turn-by-turn com voz, formulários XForms (ODK/Kobo), edição do OpenStreetMap, colaboração em tempo real e contas/login. São pesados, mudam a natureza do app (simples, privado, sem cadastro) e não atacam as dores atuais. Stakeout/rumo até um ponto (sugestão 2) entrega 80% do valor de navegação sem precisar de servidor de rotas.

### Resumo de impacto × esforço

| Ordem | Sugestão | Impacto no campo | Esforço |
|---|---|---|---|
| 1 | Régua, escala e medir | Alto | B–M |
| 2 | Salvar pontos + ir até | Alto | M |
| 3 | Busca + coordenadas | Alto | M |
| 4 | Compartilhar posição/ponto | Alto | B |
| 5 | Legenda viva | Médio-alto | M |
| 6 | Camadas + satélite opcional | Médio-alto | M |
| 7 | Comparar anos | Alto (longo prazo) | A |
| 8 | Acabamento e ajuda | Médio | B–M |
| 9 | Gerenciador offline | Médio | B–M |
| 10 | Gravar trajeto/exportar | Médio-alto | M |
