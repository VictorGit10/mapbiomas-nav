// Servidor local para testar docs/ com pedidos parciais (Range), como o GitHub Pages.
// Uso: node ferramentas/servidor.mjs [porta]
import { createServer } from 'node:http';
import { statSync, createReadStream } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('../docs/', import.meta.url));
const porta = +process.argv[2] || 8765;
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webmanifest': 'application/manifest+json', '.pbf': 'application/x-protobuf', '.pmtiles': 'application/octet-stream' };

createServer((req, res) => {
  let caminho = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (caminho.endsWith('/')) caminho += 'index.html';
  const arq = normalize(join(raiz, caminho));
  if (!arq.startsWith(normalize(raiz))) { res.writeHead(403).end(); return; }
  let st; try { st = statSync(arq); } catch { res.writeHead(404).end('não achei'); return; }
  const cab = { 'Content-Type': tipos[extname(arq)] || 'application/octet-stream', 'Accept-Ranges': 'bytes',
    'ETag': `"${st.size}-${st.mtimeMs}"`, 'Cache-Control': 'no-cache' };
  const faixa = req.headers.range?.match(/bytes=(\d+)-(\d*)/);
  if (faixa) {
    const ini = +faixa[1], fim = faixa[2] ? Math.min(+faixa[2], st.size - 1) : st.size - 1;
    res.writeHead(206, { ...cab, 'Content-Range': `bytes ${ini}-${fim}/${st.size}`, 'Content-Length': fim - ini + 1 });
    createReadStream(arq, { start: ini, end: fim }).pipe(res);
  } else {
    res.writeHead(200, { ...cab, 'Content-Length': st.size });
    createReadStream(arq).pipe(res);
  }
}).listen(porta, () => console.log(`servindo docs/ em http://localhost:${porta}`));
