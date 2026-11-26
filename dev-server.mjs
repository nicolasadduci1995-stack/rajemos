// Servidor local para probar Rajemos en tu compu (simula Vercel).
// Uso: npm install  →  npm run dev  →  abrir http://localhost:3000
// Para que funcione la IA en local, creá un archivo .env.local con: ANTHROPIC_API_KEY=tu-key
// (.env.local está en .gitignore: nunca se sube a GitHub)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const PUERTO = Number(process.env.PORT) || 3000;

// Cargar .env.local si existe
const envFile = path.join(RAIZ, '.env.local');
if (fs.existsSync(envFile)) {
  for (const linea of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.geojson': 'application/geo+json; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.css': 'text/css',
};

const { default: claude } = await import('./api/claude.js');

function adaptarRes(res) {
  res.status = code => { res.statusCode = code; return res; };
  res.json = obj => { res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify(obj)); return res; };
  return res;
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname === '/api/claude') {
    let cuerpo = '';
    for await (const parte of req) cuerpo += parte;
    req.body = cuerpo;
    return claude(req, adaptarRes(res));
  }
  let archivo = path.normalize(path.join(RAIZ, decodeURIComponent(url.pathname)));
  if (!archivo.startsWith(RAIZ)) { res.statusCode = 403; return res.end(); }
  if (!fs.existsSync(archivo) || fs.statSync(archivo).isDirectory()) archivo = path.join(RAIZ, 'index.html');
  res.setHeader('Content-Type', TIPOS[path.extname(archivo)] || 'application/octet-stream');
  fs.createReadStream(archivo).pipe(res);
}).listen(PUERTO, () => console.log(`Rajemos corriendo en http://localhost:${PUERTO}`));
