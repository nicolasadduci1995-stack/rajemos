# Rajemos — contexto del proyecto

PWA con **el mapa de las fiestas populares de Argentina**: elegís meses, se iluminan las provincias que tienen fiestas en esas fechas, tocás una provincia y aparecen las fiestas en su localidad, y cada fiesta tiene una ficha con costos, alojamiento, comida, actividades y cómo llegar. Como opción secundaria, "No sé a dónde ir" abre un cuestionario y Claude recomienda. La acompaña **Valijita**, una valija canchera (anteojos de sol, gorra, stickers) que se pone triste si hace mucho que no viajás.

- Rediseño del 26/11/2026: Nicolas no quería que fuera "preguntas → recomendaciones" como MyMood. Referencias de diseño: mapa ilustrado plano (íconos de paisaje, rutas, mar con barquitos) + mapa con límites de provincia claros y resaltado por color.

- Dueño: Nicolas (no es desarrollador de profesión; explicar los pasos de forma simple y pedir confirmación antes de cambios grandes)
- Idioma: español rioplatense (UI y comunicación)
- Proyecto hermano y referencia de stack: MyMood (github.com/nicolasadduci1995-stack/MyMood)
- Nombre elegido el 25/11/2026 entre varias opciones. "Escapada" se descartó por genérico (Despegar y Almundo usan "Escapadas"). Dominios libres al 25/11/2026: rajemos.app y rajemos.com.
- Etapa: MVP para probar. Después, update para publicar.

## Stack y estructura (igual que MyMood)

```
/
├── index.html            App completa (HTML + CSS + JS vanilla en un solo archivo)
├── api/claude.js         Proxy serverless (Node) hacia la API de Anthropic, con el SDK oficial
├── data/fiestas.json     Base de fiestas (45 fiestas, 18 provincias), con actividades
├── data/provincias.geojson  Límites oficiales de provincias (IGN vía datos.gob.ar), con Malvinas, sin Antártida
├── data/antartida.geojson   Sector antártico simplificado (recuadro del mapa)
├── data/lugares.json     Alojamientos y lugares para comer cerca de cada fiesta (OpenStreetMap)
├── scripts/build-mapa.mjs    Regenera los dos geojson desde la fuente oficial
├── scripts/build-lugares.mjs Regenera lugares.json (correr al agregar fiestas o cada tanto)
├── icons/                Ícono (icon.svg + PNG 32/180/192/512), Valijita canchera sobre paisaje
├── manifest.webmanifest  PWA instalable
├── sw.js                 Service worker: red primero, guardado si no hay señal; nunca guarda /api/
├── vercel.json           Builds + routes explícitos (cada carpeta nueva necesita su entrada)
├── dev-server.mjs        Servidor local que simula Vercel (npm run dev → http://localhost:3000)
└── package.json          Dependencia: @anthropic-ai/sdk
```

- IA: modelo `claude-haiku-5-5` con `effort: low` (tarea simple: ordenar candidatas y escribir el "por qué"). Fijado en el servidor; el cliente solo manda el texto del prompt.
- Proxy: el browser llama a `/api/claude` con `{ prompt }`; el servidor agrega `ANTHROPIC_API_KEY` (variable de entorno en Vercel). La key NUNCA va en el HTML ni en el repo. Acepta solo pedidos de `rajemos.vercel.app` y sus previews (y localhost fuera de producción), máximo 30 consultas por hora por IP.
- Mapa: SVG dibujado con `d3-geo` (cargado desde jsdelivr, proyección transversa de Mercator). Cada provincia se pinta con un degradado según su clima (`PAISAJE` y `AMB` en index.html), con íconos ilustrados (`ICONOS`) y rutas nacionales aproximadas (`RUTAS`).
- Fotos: Wikimedia Commons (licencia libre), se buscan en vivo por nombre de la fiesta.
- Datos del usuario: todo en `localStorage` (clave `rajemos.v1`): perfil, último viaje, sellos, meses elegidos, ajustes del cálculo (`calc`) y último cuestionario. Sin login todavía.

## Flujo

1. Primera vez: splash con Valijita → perfil (nombre opcional, ciudad de origen o GPS, transporte habitual, gustos, último viaje).
2. Pantalla principal = mapa. Arriba: chips de meses (multi-selección, "Todo el año"; por defecto mes actual + siguiente). Arriba a la derecha: Valijita con los días sin viajar (abre contador, pasaporte y "¡Volví de un viaje!").
3. Provincias con fiestas en esos meses: color vivo + borde + badge con la cantidad. Las demás quedan apagadas.
4. Tocar provincia: zoom, pines por localidad (color = en fecha, gris = otras fechas) y hoja inferior a media altura con la lista.
5. Ficha de fiesta (pantalla completa) con pestañas: Resumen (fotos, en corto, check-in), Cuánto sale (personas, noches, transporte y presupuesto editables), Dónde dormir (precio por noche + lugares reales + Booking/Airbnb), Qué comer, Qué hacer, Cómo llegar (auto, micro, avión con aeropuerto más cercano), Opiniones (placeholder hasta tener login).
6. "No sé a dónde ir": cuestionario de 6 pasos → motor local + Claude elige 5 con un "por qué" → lista; el mapa pasa a esos meses.

## Reglas del negocio

- **Ánimos** (pensados para viajar con amigos): reír, desenchufar, algo nuevo, comer y brindar, bailar, volver a las raíces, una historia para toda la vida.
- **Compañía:** amigos, pareja, familia, solo.
- **Costos** (`PRECIOS` en index.html, en pesos, revisar todos los meses):
  - transporte: auto (nafta dividida entre los que van, hasta 5 por auto), micro (por km) o avión (por km, con mínimo; si queda a menos de 450 km se calcula en micro);
  - alojamiento: camping, hostel o hotel (habitación doble compartida);
  - comida por día y entradas;
  - factor por región (Patagonia más cara, NOA y NEA más baratos);
  - la distancia por ruta es la línea recta × 1,25.
- **Transporte, varias opciones (27/11/2026):** en el perfil, en "Cuánto sale" y en el cuestionario se pueden elegir uno, varios o los tres (`transportes`, siempre una lista; los perfiles viejos con `transporte` se convierten solos). Si hay más de uno, la ficha compara el total por persona de cada uno; se toma el más barato como referencia para el semáforo y las recomendaciones.
- **Semáforo:** verde si alcanza para hostel u hotel, amarillo si alcanza solo en camping, rojo si no alcanza (y se muestra cuánto falta).
- **Valijita:** los días sin viajar definen su estado (emocionada si viajaste en los últimos 3 días, feliz hasta 30, normal hasta 90, aburrida hasta 180, triste después).
  - Ir a una fiesta da 30 días extra de alegría y suma un sello al pasaporte; un viaje común solo reinicia el contador.
  - Check-in por GPS: tenés que estar a menos de 25 km de la fiesta. También se puede marcar a mano.

## Datos de fiestas

- Las fechas son las habituales de cada fiesta. `confirmada: false` significa que la fecha exacta de la próxima edición hay que verificarla.
- Los campos `dondeComer` son orientativos y genéricos: no se inventan nombres de restaurantes.
- Fuente para crecer la base: relevamiento SInCA 2022 (Ministerio de Cultura), con 2.935 fiestas y festivales.

## Pendientes

- [x] Deploy en Vercel (proyecto `rajemos`) y cargar `ANTHROPIC_API_KEY` (25/11/2026)
- [x] Rediseño con mapa (26/11/2026, rama `rediseno-mapa`)
- [ ] Más adelante: sumar transporte público (colectivos interurbanos, trenes como el Tren Patagónico o Trenes Argentinos) como cuarta opción de transporte
- [ ] Fase 2: login (Google) y opiniones: puntaje, comentarios y fotos de usuarios (Supabase propuesto)
- [ ] Probar con 5-10 amigos
- [ ] Revisar y ajustar `PRECIOS` con valores reales del mes
- [ ] Verificar fechas 2027 de las fiestas de verano (enero y febrero)
- [ ] Valijita: rediseñada canchera el 26/11/2026; falta validar el diseño con Nicolas
- [ ] Fase 2: carga automática de fiestas (script con Claude + búsqueda web, con revisión humana)
- [ ] Fase 2: login y perfiles unidos para viajar en grupo
- [ ] Fase 2: más categorías de gustos, mapa con Leaflet, notificaciones de fiestas que se acercan
- [ ] Antes de publicar: dominio, marca en INPI, política de privacidad

## Cómo desplegar

1. Subir el proyecto a un repo de GitHub (por ejemplo `rajemos`) y conectarlo en Vercel. Cada commit a `main` redeploya solo.
2. En Vercel → Settings → Environment Variables: `ANTHROPIC_API_KEY`.
3. Si el dominio no es `rajemos.vercel.app`, actualizar `ALLOWED_ORIGINS` en `api/claude.js` (si no, el proxy responde 403).
4. Probar siempre desde la URL de Vercel o con `npm run dev`; abriendo `index.html` como archivo no funciona.

## Identidad visual

- Colores de paisaje: verde monte `#2F5D46`, ocre `#C98F2E`, terracota `#B4532A`, celeste `#7FB7CC`, arena `#F4EBDD` (fondo)
- Tipografías: Bricolage Grotesque (títulos) + DM Sans (cuerpo)
- Estilo claro, mobile-first (ancho máximo 430px)

## Reglas de trabajo

- Cambios chicos y probables. Antes de tocar algo grande, explicar qué se va a hacer.
- Nunca poner API keys en el código ni en el repo.
- Después de cada cambio, verificar la sintaxis del JS y probar el flujo completo (perfil → mapa → elegir meses → provincia → ficha con sus pestañas; y "No sé a dónde ir").
- El script de la app es `<script type="module">`: las funciones no son globales. Para probar desde la consola existe `window.rajemos` (abrirFicha, elegirProvincia, volverAlPais, datos).
- Los servidores públicos de OpenStreetMap (Overpass) fallan seguido: por eso los lugares se precalculan con `scripts/build-lugares.mjs` y no se consultan en vivo.
