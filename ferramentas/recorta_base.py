"""Recorta o mapa de base do Protomaps (OpenStreetMap) para a área, lendo só os blocos necessários.

Uso: python -I ferramentas/recorta_base.py <região> [AAAAMMDD] [zoom máximo]
Grava docs/dados/<região>/base.pmtiles. Os blocos vêm comprimidos como estão no arquivo original.
"""
import json, math, os, sys, threading, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pmtiles.reader import Reader
from pmtiles.tile import zxy_to_tileid, TileType, Compression
from pmtiles.writer import Writer

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
sys.path.insert(0, AQUI)
from regiao import regiao
AREA = regiao()
DATA = sys.argv[2] if len(sys.argv) > 2 else '20261227'
ZMAX = int(sys.argv[3]) if len(sys.argv) > 3 else 15
URL = f'https://build.protomaps.com/{DATA}.pmtiles'

local = threading.local()
def get_bytes(offset, length):
    req = urllib.request.Request(URL, headers={'Range': f'bytes={offset}-{offset + length - 1}',
                                               'User-Agent': 'mapbiomas-nav-recorte'})
    for tentativa in range(4):
        try:
            with urllib.request.urlopen(req, timeout=60) as r: return r.read()
        except Exception:
            if tentativa == 3: raise

leitor = Reader(get_bytes)
cab = leitor.header()
assert cab['tile_type'] == TileType.MVT, cab['tile_type']

def lon2x(lon, z): return int((lon + 180) / 360 * 2 ** z)
def lat2y(lat, z):
    r = math.radians(lat); return int((1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * 2 ** z)

pedidos = [(z, x, y) for z in range(0, ZMAX + 1)
           for x in range(lon2x(AREA['oeste'], z), lon2x(AREA['leste'], z) + 1)
           for y in range(lat2y(AREA['norte'], z), lat2y(AREA['sul'], z) + 1)]
print(len(pedidos), 'blocos a ler de', URL)

def pega(zxy):
    return zxy, leitor.get(*zxy)

blocos = {}
with ThreadPoolExecutor(12) as ex:
    for i, ((z, x, y), dados) in enumerate(ex.map(pega, pedidos)):
        if dados: blocos[zxy_to_tileid(z, x, y)] = dados
        if i % 500 == 0: print(i, 'de', len(pedidos))

meta = leitor.metadata()
saida = os.path.join(AREA['dados'], 'base.pmtiles')
with open(saida, 'wb') as f:
    w = Writer(f)
    for tid in sorted(blocos): w.write_tile(tid, blocos[tid])
    e7 = lambda v: int(v * 1e7)
    w.finalize({'tile_type': TileType.MVT, 'tile_compression': cab['tile_compression'],
                'min_lon_e7': e7(AREA['oeste']), 'min_lat_e7': e7(AREA['sul']),
                'max_lon_e7': e7(AREA['leste']), 'max_lat_e7': e7(AREA['norte']),
                'center_zoom': 12, 'center_lon_e7': e7((AREA['oeste'] + AREA['leste']) / 2),
                'center_lat_e7': e7((AREA['sul'] + AREA['norte']) / 2)},
               meta | {'recorte': AREA['nome'], 'origem': URL})
print(len(blocos), 'blocos,', os.path.getsize(saida) // 1024, 'KB')
