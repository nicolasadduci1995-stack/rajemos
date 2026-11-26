# Rajemos — contexto del proyecto

PWA que recomienda fiestas populares de Argentina según el ánimo, con quién vas, cuándo, cuánto tiempo, el presupuesto y la distancia. La acompaña **Valijita**, una valija que se pone triste si hace mucho que no viajás.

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
├── data/fiestas.json     Base de fiestas (45 fiestas, 18 provincias)
├── icons/                Ícono (icon.svg + PNG 32/180/192/512), Valijita feliz sobre paisaje
├── manifest.webmanifest  PWA instalable
├── sw.js                 Service worker: red primero, guardado si no hay señal; nunca guarda /api/
├── vercel.json           Builds + routes explícitos (cada carpeta nueva necesita su entrada)
├── dev-server.mjs        Servidor local que simula Vercel (npm run dev → http://localhost:3000)
└── package.json          Dependencia: @anthropic-ai/sdk
```

- IA: modelo `claude-haiku-5-5` con `effort: low` (tarea simple: ordenar candidatas y escribir el "por qué"). Fijado en el servidor; el cliente solo manda el texto del prompt.
- Proxy: el browser llama a `/api/claude` con `{ prompt }`; el servidor agrega `ANTHROPIC_API_KEY` (variable de entorno en Vercel). La key NUNCA va en el HTML ni en el repo. Acepta solo pedidos de `rajemos.vercel.app` y sus previews (y localhost fuera de producción), máximo 30 consultas por hora por IP.
- Datos del usuario: todo en `localStorage` (clave `rajemos.v1`): perfil, último viaje, sellos, último cuestionario. Sin login en el MVP.

## Flujo

1. Splash con Valijita → perfil (nombre opcional, ciudad de origen o GPS, transporte habitual, gustos, último viaje).
2. Home: Valijita con el contador de días sin viajar, "Planear una escapada", "¡Volví de un viaje!" y el pasaporte de sellos.
3. Cuestionario de 6 pasos: ánimo → con quién (y cuántos) → cuándo → duración → presupuesto (por persona o del grupo) → transporte (precargado del perfil).
4. Motor local (sin IA): filtra por mes, calcula distancia, horas y costo por persona y arma un puntaje.
5. Claude ordena las 10 mejores y elige 5 con un "por qué" en la voz de Valijita. Si Claude falla, hay respaldo local con texto armado.
6. Resultados con semáforo de presupuesto y filtro "Me alcanza". Detalle con desglose de costos, qué comer, links (Booking, Airbnb, Google Maps) y check-in.

## Reglas del negocio

- **Ánimos** (pensados para viajar con amigos): reír, desenchufar, algo nuevo, comer y brindar, bailar, volver a las raíces, una historia para toda la vida.
- **Compañía:** amigos, pareja, familia, solo.
- **Costos** (`PRECIOS` en index.html, en pesos, revisar todos los meses):
  - transporte: auto (nafta dividida entre los que van, hasta 5 por auto), micro (por km) o avión (por km, con mínimo; si queda a menos de 450 km se calcula en micro);
  - alojamiento: camping, hostel o hotel (habitación doble compartida);
  - comida por día y entradas;
  - factor por región (Patagonia más cara, NOA y NEA más baratos);
  - la distancia por ruta es la línea recta × 1,25.
- **Semáforo:** verde si alcanza para hostel u hotel, amarillo si alcanza solo en camping, rojo si no alcanza (y se muestra cuánto falta).
- **Valijita:** los días sin viajar definen su estado (emocionada si viajaste en los últimos 3 días, feliz hasta 30, normal hasta 90, aburrida hasta 180, triste después).
  - Ir a una fiesta da 30 días extra de alegría y suma un sello al pasaporte; un viaje común solo reinicia el contador.
  - Check-in por GPS: tenés que estar a menos de 25 km de la fiesta. También se puede marcar a mano.

## Datos de fiestas

- Las fechas son las habituales de cada fiesta. `confirmada: false` significa que la fecha exacta de la próxima edición hay que verificarla.
- Los campos `dondeComer` son orientativos y genéricos: no se inventan nombres de restaurantes.
- Fuente para crecer la base: relevamiento SInCA 2022 (Ministerio de Cultura), con 2.935 fiestas y festivales.

## Pendientes

- [ ] Deploy en Vercel (proyecto `rajemos`) y cargar `ANTHROPIC_API_KEY`
- [ ] Probar con 5-10 amigos
- [ ] Revisar y ajustar `PRECIOS` con valores reales del mes
- [ ] Verificar fechas 2027 de las fiestas de verano (enero y febrero)
- [ ] Definir el diseño final de Valijita (hoy es un placeholder SVG)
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
- Después de cada cambio, verificar la sintaxis del JS y probar el flujo completo (perfil → cuestionario → resultados → detalle).
