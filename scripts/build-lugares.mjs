// Baja de OpenStreetMap los alojamientos (15 km) y lugares para comer (4 km) cerca de cada fiesta
// y los guarda en data/lugares.json. Así la app no depende de que los servidores públicos respondan.
// Uso: node scripts/build-lugares.mjs              (todas; correrlo cada tanto)
//      node scripts/build-lugares.mjs --faltantes  (solo las fiestas que todavía no tienen datos)
// Datos © colaboradores de OpenStreetMap (licencia ODbL).
import fs from 'node:fs';

const SERVIDORES = [
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];
const ORDEN_DORMIR = { camp_site: 0, hostel: 1, guest_house: 2, chalet: 3, apartment: 4, motel: 5, hotel: 6 };
const COCINA_TIPICA = ['regional', 'argentinian', 'barbecue', 'empanadas', 'asado'];
const espera = ms => new Promise(r => setTimeout(r, ms));

function distKm(a, b) {
  const R = 6371, rad = x => x * Math.PI / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

async function consultar(q) {
  for (const url of SERVIDORES) {
    try {
      const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 40000);
      const r = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'rajemos-app/0.2' }, signal: ctrl.signal });
      clearTimeout(t);
      if (!r.ok) throw new Error(r.status);
      return await r.json();
    } catch (e) { console.warn(`  ${new URL(url).host} falló (${e.message}), pruebo otro...`); }
  }
  throw new Error('Ningún servidor de OpenStreetMap respondió');
}

const { fiestas } = JSON.parse(fs.readFileSync('data/fiestas.json', 'utf8'));
const salida = { actualizado: new Date().toISOString().slice(0, 10), fuente: '© colaboradores de OpenStreetMap (ODbL)', lugares: {} };
const previo = fs.existsSync('data/lugares.json') ? JSON.parse(fs.readFileSync('data/lugares.json', 'utf8')).lugares : {};

// Varias fiestas comparten localidad: consultar una vez por coordenada
const porCoord = new Map();
for (const f of fiestas) {
  const k = `${f.lat},${f.lng}`;
  if (!porCoord.has(k)) porCoord.set(k, []);
  porCoord.get(k).push(f);
}

// Con --faltantes solo consulta las fiestas que todavía no tienen datos
const soloFaltantes = process.argv.includes('--faltantes');

for (const [, grupo] of porCoord) {
  const f = grupo[0];
  if (soloFaltantes && grupo.every(x => previo[x.id])) { for (const x of grupo) salida.lugares[x.id] = previo[x.id]; continue; }
  console.log(`${f.localidad} (${grupo.map(x => x.id).join(', ')})`);
  const q = `[out:json][timeout:30];(nwr(around:15000,${f.lat},${f.lng})["tourism"~"^(camp_site|hostel|hotel|guest_house|motel|chalet|apartment)$"]["name"];nwr(around:4000,${f.lat},${f.lng})["amenity"~"^(restaurant|fast_food|cafe)$"]["name"];);out center tags 150;`;
  let res;
  try { res = await consultar(q); }
  catch (e) { console.warn('  sin datos nuevos:', e.message); for (const x of grupo) if (previo[x.id]) salida.lugares[x.id] = previo[x.id]; continue; }
  const items = res.elements.map(e => {
    const t = e.tags || {}, lat = e.lat ?? e.center?.lat, lng = e.lon ?? e.center?.lon;
    const web = t.website || t['contact:website'] || null;
    return {
      n: t.name, t: t.tourism || t.amenity, lat: +lat?.toFixed(5), lng: +lng?.toFixed(5),
      d: +distKm(f, { lat, lng }).toFixed(2),
      ...(web && /^https?:\/\//.test(web) ? { w: web } : {}),
      ...(t.cuisine ? { c: t.cuisine.split(';')[0] } : {}),
    };
  }).filter(x => x.n && x.lat);
  const dormir = items.filter(x => x.t in ORDEN_DORMIR).sort((a, b) => (ORDEN_DORMIR[a.t] - ORDEN_DORMIR[b.t]) || a.d - b.d).slice(0, 15);
  const comer = items.filter(x => !(x.t in ORDEN_DORMIR))
    .sort((a, b) => (COCINA_TIPICA.includes(b.c) - COCINA_TIPICA.includes(a.c)) || (b.t === 'restaurant') - (a.t === 'restaurant') || a.d - b.d).slice(0, 12);
  for (const x of grupo) salida.lugares[x.id] = { dormir, comer };
  console.log(`  ${dormir.length} para dormir, ${comer.length} para comer`);
  await espera(1500);
}

fs.writeFileSync('data/lugares.json', JSON.stringify(salida));
console.log('Listo: data/lugares.json', (fs.statSync('data/lugares.json').size / 1024).toFixed(0), 'KB');
