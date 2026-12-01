// POST /api/check — sends a resized photo to Google Gemini and returns a JSON verdict.
// Cloudflare Pages Function. Settings → Variables and Secrets:
//   GEMINI_API_KEY  (secret, required)
//   GEMINI_MODEL    (optional, default below)
//   DAILY_LIMIT     (optional, default 300 checks per day, needs the PROOFZ_KV binding)
// Optional KV binding: PROOFZ_KV (daily cap across all visitors).

const DEFAULT_MODEL = 'gemini-flash-lite-latest';
const PER_MINUTE = 5;            // per visitor IP, best effort (per Cloudflare isolate)
const MAX_B64 = 2_000_000;       // ~1.5 MB JPEG
const hits = new Map();

const PROMPT = {
  en: 'Write every text value in British English.',
  zh: '所有文字欄位用繁體中文。',
};
const BASE =
  'You are a photo forensics assistant helping small UK shops review "damaged item" photos that customers submit with refund requests. ' +
  'Judge only from the image itself; do not assume. Reply with one JSON object and nothing else: ' +
  '{"ai_score":integer 0-100 for how likely the image is AI-generated or AI/photo-edited,' +
  '"verdict":"one-sentence summary","signs":["specific observations, at most 5"],' +
  '"damage":"whether the damage is physically plausible: would the pieces fit back into the original object, and are the breaks, shadows, light sources and reflections consistent",' +
  '"ask":"extra evidence to request from the customer",' +
  '"source":"one of photo, ai, render (3D render), stock (stock photo) or screenshot",' +
  '"watermark":"any visible stock or website watermark text (e.g. dreamstime, shutterstock, Adobe Stock), or empty"}. ' +
  'Keep the keys and the source value in English. ';

const json = (body, status = 200) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

const str = (v, n) => String(v ?? '').slice(0, n);

function clean(o) {
  const src = String(o.source || '').toLowerCase();
  return {
    ai_score: Math.max(0, Math.min(100, Math.round(Number(o.ai_score) || 0))),
    verdict: str(o.verdict, 400),
    signs: Array.isArray(o.signs) ? o.signs.slice(0, 5).map((s) => str(s, 300)) : [],
    damage: str(o.damage, 600),
    ask: str(o.ask, 400),
    source: ['photo', 'ai', 'render', 'stock', 'screenshot'].includes(src) ? src : '',
    watermark: str(o.watermark, 40),
  };
}

function tooMany(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > PER_MINUTE;
}

export async function onRequestPost({ request, env }) {
  if (!env.GEMINI_API_KEY) return json({ error: 'not_configured' }, 503);

  // Same-site use only: refuse calls made from other websites.
  const origin = request.headers.get('Origin');
  if (origin && new URL(origin).host !== new URL(request.url).host) return json({ error: 'origin' }, 403);

  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  if (tooMany(ip)) return json({ error: 'rate_limited' }, 429);

  if (env.PROOFZ_KV) {
    const key = 'day:' + new Date().toISOString().slice(0, 10);
    const used = Number(await env.PROOFZ_KV.get(key)) || 0;
    if (used >= (Number(env.DAILY_LIMIT) || 300)) return json({ error: 'rate_limited' }, 429);
    await env.PROOFZ_KV.put(key, String(used + 1), { expirationTtl: 172800 });
  }

  let body;
  try { body = await request.json(); } catch { return json({ error: 'bad_json' }, 400); }
  const image = String(body.image || '');
  if (!image || image.length > MAX_B64 || !/^[A-Za-z0-9+/=]+$/.test(image)) return json({ error: 'bad_image' }, 400);
  const lang = body.lang === 'zh' ? 'zh' : 'en';
  const model = env.GEMINI_MODEL || DEFAULT_MODEL;

  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [
        { text: BASE + PROMPT[lang] + ' If unsure, say so; do not inflate the score.' },
        { inline_data: { mime_type: 'image/jpeg', data: image } },
      ] }],
      generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
    }),
  });

  if (r.status === 429) return json({ error: 'rate_limited' }, 429);
  if (!r.ok) {
    console.log('gemini error', r.status, (await r.text()).slice(0, 500));
    return json({ error: 'upstream', status: r.status }, 502);
  }
  const data = await r.json();
  const text = (data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
  let out;
  try { out = JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] || ''); } catch { return json({ error: 'parse' }, 502); }
  return json({ provider: 'gemini', model, result: clean(out) });
}
