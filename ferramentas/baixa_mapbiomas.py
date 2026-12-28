"""Baixa do Earth Engine o recorte de 2025 dos dois mapas do MapBiomas, na grade original.

Uso: python -I ferramentas/baixa_mapbiomas.py  (precisa de `earthengine authenticate` e da
variável GEE_PROJECT). Grava bruto/c11_30m.tif e bruto/c4_10m.tif (fora do git).
"""
import os, io, json, urllib.request, zipfile
import numpy as np, rasterio
from rasterio.merge import merge
import ee

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
AREA = json.load(open(os.path.join(RAIZ, 'ferramentas', 'area.json'), encoding='utf-8'))
B = 'projects/mapbiomas-public/assets/brazil/'
MAPAS = {
    'c11_30m': B + 'lulc/collection11/mapbiomas_brazil_collection11_coverage_v3',
    'c4_10m': B + 'lulc_10m/collection4/mapbiomas_10m_collection4_coverage_v1',
}

ee.Initialize(project=os.environ.get('GEE_PROJECT'))
os.makedirs(os.path.join(RAIZ, 'bruto'), exist_ok=True)
o, s, l, n = AREA['oeste'], AREA['sul'], AREA['leste'], AREA['norte']

for nome, asset in MAPAS.items():
    img = ee.Image(asset).select('classification_' + str(AREA['ano'])).toUint8()
    proj = img.projection().getInfo()
    passo = proj['transform'][0]
    # Pedaços de até ~2500 px de lado, bem abaixo do limite de download do Earth Engine.
    lado = 2500 * passo
    partes = []
    x = o
    while x < l:
        y = s
        while y < n:
            reg = ee.Geometry.Rectangle([x, y, min(x + lado, l), min(y + lado, n)], None, False)
            url = img.getDownloadURL({'region': reg, 'crs': proj['crs'], 'crs_transform': proj['transform'],
                                      'format': 'GEO_TIFF'})
            dados = urllib.request.urlopen(url, timeout=600).read()
            if dados[:2] == b'PK':
                z = zipfile.ZipFile(io.BytesIO(dados)); dados = z.read(z.namelist()[0])
            caminho = os.path.join(RAIZ, 'bruto', f'{nome}_{len(partes)}.tif')
            open(caminho, 'wb').write(dados)
            partes.append(caminho)
            print(nome, 'parte', len(partes), len(dados) // 1024, 'KB')
            y += lado
        x += lado
    fontes = [rasterio.open(p) for p in partes]
    arr, transf = merge(fontes, nodata=0)
    perfil = fontes[0].profile | {'height': arr.shape[1], 'width': arr.shape[2], 'transform': transf,
                                  'compress': 'deflate', 'nodata': 0}
    for f in fontes: f.close()
    with rasterio.open(os.path.join(RAIZ, 'bruto', nome + '.tif'), 'w', **perfil) as d:
        d.write(arr)
    for p in partes: os.remove(p)
    print(nome, arr.shape, 'classes:', sorted(int(v) for v in np.unique(arr)))
