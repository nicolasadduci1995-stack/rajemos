// Proxy hacia la API de Anthropic. La key vive en ANTHROPIC_API_KEY (variable de entorno en Vercel).
// El servidor fija modelo y tamaño de respuesta: el cliente solo manda el texto del prompt.
import Anthropic from '@anthropic-ai/sdk';

const MODEL = 'claude-haiku-5-5';
const MAX_TOKENS = 1500;
const MAX_PROMPT_CHARS = 9000;

// Solo se aceptan pedidos desde la app (producción y previews de Vercel de este proyecto).
// Si cambia el dominio, hay que actualizar esta lista (si no, el proxy responde 403).
const ALLOWED_ORIGINS = [
  /^https:\/\/rajemos\.vercel\.app$/,
  /^https:\/\/rajemos-[a-z0-9-]+\.vercel\.app$/,
];
// En desarrollo local (fuera de Vercel producción) también se acepta localhost
if (process.env.VERCEL_ENV !== 'production') {
  ALLOWED_ORIGINS.push(/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/);
}

// Límite por IP (en memoria: se reinicia si Vercel reinicia la función)
const RATE_LIMIT = 30;                 // consultas
const RATE_WINDOW_MS = 60 * 60 * 1000; // por hora
const hits = new Map();

function isRateLimited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter(t => now - t < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (!v.some(t => now - t < RATE_WINDOW_MS)) hits.delete(k);
  }
  return false;
}

function getIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd) return fwd.split(',')[0].trim();
  return req.headers['x-real-ip'] || req.socket?.remoteAddress || 'unknown';
}

let client = null;

export default async function handler(req, res) {
  const origin = req.headers.origin;
  const originOk = typeof origin === 'string' && ALLOWED_ORIGINS.some(r => r.test(origin));

  if (originOk) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }

  if (req.method === 'OPTIONS') return res.status(originOk ? 200 : 403).end();
  if (req.method !== 'POST') return res.status(405).json({ error: { message: 'Method not allowed' } });
  if (!originOk) return res.status(403).json({ error: { message: 'Origen no permitido.' } });

  if (isRateLimited(getIp(req))) {
    return res.status(429).json({ error: { message: 'Hiciste muchas consultas seguidas. Esperá un rato y probá de nuevo.' } });
  }

  // Tomar solo el texto del prompt; se ignora cualquier modelo o max_tokens que mande el cliente
  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = null; }
  }
  const prompt = body?.prompt;
  if (typeof prompt !== 'string' || !prompt.trim()) {
    return res.status(400).json({ error: { message: 'Pedido inválido.' } });
  }
  if (prompt.length > MAX_PROMPT_CHARS) {
    return res.status(413).json({ error: { message: 'El pedido es demasiado largo.' } });
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    return res.status(500).json({ error: { message: 'ANTHROPIC_API_KEY no configurada en Vercel. Andá a Settings → Environment Variables.' } });
  }

  try {
    client ??= new Anthropic();
    const message = await client.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      // Tarea simple (ordenar y escribir 1-2 líneas): poco razonamiento = más rápido y barato
      output_config: { effort: 'low' },
      messages: [{ role: 'user', content: prompt }],
    });

    if (message.stop_reason === 'refusal') {
      return res.status(422).json({ error: { message: 'Claude no pudo responder este pedido.' } });
    }

    const text = message.content
      .filter(b => b.type === 'text')
      .map(b => b.text)
      .join('');

    return res.status(200).json({ text, stopReason: message.stop_reason });
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) {
      return res.status(429).json({ error: { message: 'Claude está saturado. Probá de nuevo en un ratito.' } });
    }
    if (error instanceof Anthropic.APIError) {
      return res.status(error.status || 500).json({ error: { message: error.message || 'Error de la API de Anthropic' } });
    }
    return res.status(500).json({ error: { message: `Proxy error: ${error.message}` } });
  }
}
