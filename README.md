# Rajemos 🧳

Fiestas populares de Argentina recomendadas según tu ánimo, tu bolsillo y con quién vas. Te acompaña Valijita, que se pone triste si hace mucho que no viajás.

## Probar en tu compu

```
npm install
npm run dev
```

Abrí http://localhost:3000. Si querés que funcione la IA en local, creá un archivo `.env.local` con `ANTHROPIC_API_KEY=tu-key`. Sin la key igual funciona: usa la recomendación local.

## Publicar en Vercel

1. Subí esta carpeta a un repo de GitHub.
2. En Vercel: Add New → Project → elegí el repo (nombre del proyecto: `rajemos`).
3. Settings → Environment Variables → `ANTHROPIC_API_KEY`.

Más detalles en `CLAUDE.md`.
