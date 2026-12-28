"""Transforma os recortes do MapBiomas em PMTiles raster (PNG com paleta), do zoom 10 ao 14.

Cada pixel do bloco recebe a classe do pixel original mais próximo do seu centro (sem média).
Nos zooms menores, cada pixel recebe a classe mais frequente dos quatro de baixo.
A cor de cada classe é a da legenda oficial, então a página lê a classe pela cor.
Uso: python -I ferramentas/gera_blocos.py
"""
import io, json, math, os, sys
import numpy as np, rasterio
from PIL import Image
from pmtiles.tile import zxy_to_tileid, TileType, Compression
from pmtiles.writer import Writer

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from legenda import CLASSES

RAIZ = os.path.dirname(AQUI)
AREA = json.load(open(os.path.join(AQUI, 'area.json'), encoding='utf-8'))
ZMAX, ZMIN, T = 14, 10, 256
MAPAS = {
    'c11_30m': ('MapBiomas Coleção 11 (30 m), 2025', 'projects/mapbiomas-public/assets/brazil/lulc/collection11/mapbiomas_brazil_collection11_coverage_v3'),
    'c4_10m': ('MapBiomas 10 m Coleção 4 (beta), 2025', 'projects/mapbiomas-public/assets/brazil/lulc_10m/collection4/mapbiomas_10m_collection4_coverage_v1'),
}

# Cor de exibição: a oficial, menos a Área Urbanizada, cujo vermelho de alerta cansa a vista
# numa cidade inteira. A página lê a classe por esta cor (legenda.json, campo corMapa).
COR_MAPA = {24: '#d9a19a'}
cor_mapa = {cod: COR_MAPA.get(cod, cor) for cod, _, cor, _ in CLASSES}
assert len(set(cor_mapa.values())) == len(cor_mapa), 'cores de exibição repetidas'
paleta = [0] * 768
for cod, cor in cor_mapa.items():
    paleta[cod * 3:cod * 3 + 3] = [int(cor[i:i + 2], 16) for i in (1, 3, 5)]

def lon2x(lon, z): return (lon + 180) / 360 * 2 ** z
def lat2y(lat, z):
    r = math.radians(lat); return (1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * 2 ** z

def moda4(a, b, c, d):
    """Classe mais frequente de quatro vizinhos; empate fica com o primeiro."""
    ca = (a == b).astype(np.uint8) + (a == c) + (a == d)
    cb = (b == c).astype(np.uint8) + (b == d)
    cc = (c == d)
    r = np.where(ca >= 1, a, np.where(cb >= 1, b, np.where(cc, c, a)))
    # Sem dado (0) só fica se os quatro forem 0.
    return np.where(r == 0, np.maximum(np.maximum(a, b), np.maximum(c, d)), r)

def png(bloco):
    im = Image.fromarray(bloco, 'P'); im.putpalette(paleta)
    buf = io.BytesIO(); im.save(buf, 'PNG', optimize=True, transparency=0); return buf.getvalue()

for nome, (titulo, asset) in MAPAS.items():
    with rasterio.open(os.path.join(RAIZ, 'bruto', nome + '.tif')) as src:
        A = src.read(1); tr = src.transform
    x0, x1 = int(lon2x(AREA['oeste'], ZMAX)), int(lon2x(AREA['leste'], ZMAX))
    y0, y1 = int(lat2y(AREA['norte'], ZMAX)), int(lat2y(AREA['sul'], ZMAX))
    # Alinha a grade aos blocos do zoom mínimo, para os zooms menores saírem certos.
    k = 2 ** (ZMAX - ZMIN)
    x0, y0 = x0 // k * k, y0 // k * k
    x1, y1 = (x1 // k + 1) * k - 1, (y1 // k + 1) * k - 1
    W, H = (x1 - x0 + 1) * T, (y1 - y0 + 1) * T
    # Centro de cada pixel de saída em lon/lat, e o pixel original que o contém.
    n = 2 ** ZMAX * T
    lon = (x0 * T + np.arange(W) + 0.5) / n * 360 - 180
    yy = (y0 * T + np.arange(H) + 0.5) / n
    lat = np.degrees(np.arctan(np.sinh(math.pi * (1 - 2 * yy))))
    col = np.floor((lon - tr.c) / tr.a).astype(np.int64)
    lin = np.floor((lat - tr.f) / tr.e).astype(np.int64)
    okc = (col >= 0) & (col < A.shape[1]); okl = (lin >= 0) & (lin < A.shape[0])
    M = A[np.clip(lin, 0, A.shape[0] - 1)][:, np.clip(col, 0, A.shape[1] - 1)]
    M[~okl, :] = 0; M[:, ~okc] = 0

    blocos = {}
    z, ox, oy = ZMAX, x0, y0
    while True:
        for ty in range(M.shape[0] // T):
            for tx in range(M.shape[1] // T):
                b = M[ty * T:(ty + 1) * T, tx * T:(tx + 1) * T]
                if b.any():
                    blocos[zxy_to_tileid(z, ox + tx, oy + ty)] = png(np.ascontiguousarray(b))
        if z == ZMIN: break
        M = moda4(M[0::2, 0::2], M[0::2, 1::2], M[1::2, 0::2], M[1::2, 1::2])
        z, ox, oy = z - 1, ox // 2, oy // 2

    saida = os.path.join(RAIZ, 'docs', 'dados', nome + '.pmtiles')
    with open(saida, 'wb') as f:
        w = Writer(f)
        for tid in sorted(blocos): w.write_tile(tid, blocos[tid])
        e7 = lambda v: int(v * 1e7)
        w.finalize({'tile_type': TileType.PNG, 'tile_compression': Compression.NONE,
                    'min_lon_e7': e7(AREA['oeste']), 'min_lat_e7': e7(AREA['sul']),
                    'max_lon_e7': e7(AREA['leste']), 'max_lat_e7': e7(AREA['norte']),
                    'center_zoom': 12, 'center_lon_e7': e7((AREA['oeste'] + AREA['leste']) / 2),
                    'center_lat_e7': e7((AREA['sul'] + AREA['norte']) / 2)},
                   {'name': titulo, 'attribution': 'MapBiomas, CC-BY 4.0', 'asset': asset,
                    'banda': 'classification_' + str(AREA['ano']), 'area': AREA['nome']})
    print(nome, len(blocos), 'blocos,', os.path.getsize(saida) // 1024, 'KB')

json.dump([{'codigo': c, 'nome': n, 'cor': cor, 'corMapa': cor_mapa[c], 'grupo': g} for c, n, cor, g in CLASSES],
          open(os.path.join(RAIZ, 'docs', 'dados', 'legenda.json'), 'w', encoding='utf-8'),
          ensure_ascii=False, indent=1)
