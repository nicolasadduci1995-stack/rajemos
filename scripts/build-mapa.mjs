// Arma los archivos del mapa a partir de los límites oficiales de provincias (IGN, vía datos.gob.ar).
// Uso: node scripts/build-mapa.mjs
// Genera:
//   data/provincias.geojson  provincias continentales + Tierra del Fuego e Islas Malvinas (sin Antártida)
//   data/antartida.geojson   sector antártico argentino simplificado (para el recuadro)
import fs from 'node:fs';

const FUENTE = 'https://infra.datos.gob.ar/georef/provincias.geojson';
const res = await fetch(FUENTE);
if (!res.ok) throw new Error(`No pude bajar ${FUENTE}: ${res.status}`);
const geo = await res.json();

const redondear = n => Math.round(n * 1000) / 1000;

// Área aproximada de un anillo (en grados², alcanza para descartar islotes)
function area(anillo) {
  let a = 0;
  for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
    a += (anillo[j][0] + anillo[i][0]) * (anillo[j][1] - anillo[i][1]);
  }
  return Math.abs(a / 2);
}

// Simplificación Douglas-Peucker
function simplificar(puntos, tol) {
  if (puntos.length < 4) return puntos;
  const dist = (p, a, b) => {
    const [x, y] = p, [x1, y1] = a, [x2, y2] = b;
    const dx = x2 - x1, dy = y2 - y1;
    if (!dx && !dy) return Math.hypot(x - x1, y - y1);
    const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy));
  };
  const marcar = new Uint8Array(puntos.length);
  marcar[0] = marcar[puntos.length - 1] = 1;
  const pila = [[0, puntos.length - 1]];
  while (pila.length) {
    const [i, j] = pila.pop();
    let max = 0, idx = -1;
    for (let k = i + 1; k < j; k++) {
      const d = dist(puntos[k], puntos[i], puntos[j]);
      if (d > max) { max = d; idx = k; }
    }
    if (max > tol) { marcar[idx] = 1; pila.push([i, idx], [idx, j]); }
  }
  return puntos.filter((_, k) => marcar[k]);
}

const limpiarAnillo = (r, tol) => simplificar(r, tol).map(([x, y]) => [redondear(x), redondear(y)]);

const provincias = [];
let antartida = [];

for (const f of geo.features) {
  const g = f.geometry;
  const polis = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  let elegidos = polis;
  const esTDF = f.properties.iso_id === 'AR-V';
  if (esTDF) {
    // Antártida: todo lo que está al sur de -60
    antartida = polis.filter(p => Math.max(...p[0].map(c => c[1])) < -60);
    // Isla Grande, Isla de los Estados y Malvinas (excluye Georgias y Sandwich del Sur, que quedan muy al este)
    elegidos = polis.filter(p => {
      const lats = p[0].map(c => c[1]), lngs = p[0].map(c => c[0]);
      return Math.max(...lats) >= -60 && Math.min(...lngs) > -75 && Math.max(...lngs) < -57;
    });
  }
  // Descartar islotes muy chicos (salvo CABA, que es chica de verdad)
  const minArea = f.properties.iso_id === 'AR-C' ? 0 : 0.004;
  const tol = f.properties.iso_id === 'AR-C' ? 0.002 : 0.012;
  const coords = elegidos
    .filter(p => area(p[0]) >= minArea)
    .map(p => p.map(r => limpiarAnillo(r, tol)).filter(r => r.length >= 4));
  provincias.push({
    type: 'Feature',
    properties: {
      id: f.properties.iso_id,
      nombre: esTDF ? 'Tierra del Fuego' : f.properties.nombre === 'Ciudad Autónoma de Buenos Aires' ? 'CABA' : f.properties.nombre,
      nombreCompleto: f.properties.nombre_completo,
    },
    geometry: { type: 'MultiPolygon', coordinates: coords },
  });
}

// Antártida: quedarse con los polígonos grandes y simplificar fuerte
const antartidaCoords = antartida
  .filter(p => area(p[0]) > 0.5)
  .map(p => [limpiarAnillo(p[0], 0.25)])
  .filter(p => p[0].length >= 4);

fs.writeFileSync('data/provincias.geojson', JSON.stringify({ type: 'FeatureCollection', fuente: 'IGN vía datos.gob.ar', features: provincias }));
fs.writeFileSync('data/antartida.geojson', JSON.stringify({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: { nombre: 'Antártida Argentina' }, geometry: { type: 'MultiPolygon', coordinates: antartidaCoords } }] }));

const kb = f => (fs.statSync(f).size / 1024).toFixed(0) + ' KB';
console.log('provincias.geojson', kb('data/provincias.geojson'), '| antartida.geojson', kb('data/antartida.geojson'));
