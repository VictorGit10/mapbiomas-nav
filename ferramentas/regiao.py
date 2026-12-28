"""Região a processar: `python -I ferramentas/<script>.py <id>`, com o id de docs/dados/regioes.json.

Cada região tem os seus mapas em docs/dados/<id>/ e o recorte bruto em bruto/<id>/ (fora do git).
"""
import json, os, sys

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
ANO = 2025
_todas = json.load(open(os.path.join(RAIZ, 'docs', 'dados', 'regioes.json'), encoding='utf-8'))

def regiao():
    ids = [r['id'] for r in _todas]
    if len(sys.argv) < 2 or sys.argv[1] not in ids:
        sys.exit(f'Diga a região: {" | ".join(ids)}')
    r = next(r for r in _todas if r['id'] == sys.argv[1]) | {'ano': ANO}
    r['bruto'] = os.path.join(RAIZ, 'bruto', r['id'])
    r['dados'] = os.path.join(RAIZ, 'docs', 'dados', r['id'])
    os.makedirs(r['bruto'], exist_ok=True); os.makedirs(r['dados'], exist_ok=True)
    return r
