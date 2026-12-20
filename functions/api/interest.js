// POST /api/interest — fake-door test for the paid "dispute evidence pack".
// Counts who sees the offer, who clicks it, and stores waitlist emails.
// Needs the PROOFZ_KV binding. Without it the page still works and nothing is recorded.
//
// Body: { event: 'view' | 'click' | 'signup', demo: boolean, lang: 'en' | 'zh', email?: string }
// KV keys:
//   fd:<event>:<YYYY-MM-DD>   daily counter (kept 400 days)
//   wl:<email>                waitlist entry {ts, lang, demo} (kept until you delete it)

const PER_MINUTE = 20;
const hits = new Map();
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;

const json = (body, status = 200) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

function tooMany(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > PER_MINUTE;
}

async function bump(kv, key) {
  const n = Number(await kv.get(key)) || 0;
  await kv.put(key, String(n + 1), { expirationTtl: 400 * 86400 });
}

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get('Origin');
  let sameSite = false;
  try { sameSite = Boolean(origin) && new URL(origin).host === new URL(request.url).host; } catch {}
  if (!sameSite) return json({ error: 'origin' }, 403);

  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  if (tooMany(ip)) return json({ error: 'rate_limited' }, 429);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'bad_json' }, 400); }
  const event = ['view', 'click', 'signup'].includes(body.event) ? body.event : null;
  if (!event) return json({ error: 'bad_event' }, 400);
  if (!env.PROOFZ_KV) return json({ ok: true, stored: false });

  const day = new Date().toISOString().slice(0, 10);
  const demo = body.demo === true;
  // Count demo and real photos separately, so the demo image does not inflate the numbers.
  const tag = demo ? 'demo' : 'real';

  if (event === 'signup') {
    const email = String(body.email || '').trim().toLowerCase();
    if (!EMAIL.test(email) || email.length > 254) return json({ error: 'bad_email' }, 400);
    const key = 'wl:' + email;
    const exists = await env.PROOFZ_KV.get(key);
    if (!exists) {
      await env.PROOFZ_KV.put(key, JSON.stringify({ ts: new Date().toISOString(), lang: body.lang === 'zh' ? 'zh' : 'en', demo }));
      await bump(env.PROOFZ_KV, `fd:signup:${tag}:${day}`);
    }
    return json({ ok: true });
  }

  await bump(env.PROOFZ_KV, `fd:${event}:${tag}:${day}`);
  return json({ ok: true });
}
