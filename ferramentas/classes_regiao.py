"""Conta quanto de cada classe há em cada região, nos dois mapas, para a legenda do menu.

Lê os blocos do zoom 14 dos PMTiles (o índice da paleta de cada pixel é o código da classe)
e conta só os pixels dentro dos limites da região. Grava docs/dados/<região>/classes.json:
{"30": [[código, fração], ...], "10": [...]}, da classe mais comum para a menos comum.
Uso: python -I ferramentas/classes_regiao.py <região>
"""
import io, json, math, os, sys
import numpy as np
from PIL import Image
from pmtiles.reader import Reader, MmapSource, all_tiles

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
ID = sys.argv[1]
AREA = next(r for r in json.load(open(os.path.join(RAIZ, 'docs/dados/regioes.json'))) if r['id'] == ID)
PASTA = os.path.join(RAIZ, 'docs/dados', ID)
Z, T = 14, 256

def lonlat(x, y):
    """Centro de cada pixel de um bloco (x, y) do zoom Z, em graus."""
    n = 2 ** Z * T
    lon = (x * T + np.arange(T) + 0.5) / n * 360 - 180
    yy = (y * T + np.arange(T) + 0.5) / n
    lat = np.degrees(np.arctan(np.sinh(math.pi * (1 - 2 * yy))))
    return lon, lat

saida = {}
for mapa, arq in (('30', 'c11_30m.pmtiles'), ('10', 'c4_10m.pmtiles')):
    conta = np.zeros(256, np.int64)
    with open(os.path.join(PASTA, arq), 'rb') as f:
        fonte = MmapSource(f)
        for (z, x, y), dado in all_tiles(fonte):
            if z != Z: continue
            im = Image.open(io.BytesIO(dado))
            assert im.mode == 'P', im.mode
            a = np.asarray(im)
            lon, lat = lonlat(x, y)
            dentro = ((lat > AREA['sul']) & (lat < AREA['norte']))[:, None] & ((lon > AREA['oeste']) & (lon < AREA['leste']))[None, :]
            conta += np.bincount(a[dentro].ravel(), minlength=256)
    conta[0] = 0
    total = conta.sum()
    saida[mapa] = [[int(c), round(int(conta[c]) / total, 4)] for c in np.argsort(-conta) if conta[c] / total >= 0.0005]
    print(mapa, 'm:', ', '.join(f'{c}={p:.1%}' for c, p in saida[mapa][:8]), '…')

with open(os.path.join(PASTA, 'classes.json'), 'w') as f:
    json.dump(saida, f, separators=(',', ':'))
