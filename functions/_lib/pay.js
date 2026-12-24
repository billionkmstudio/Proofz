// Shared helpers for the paid evidence pack (Stripe REST API, no SDK).
// Files under functions/_lib export no onRequest handler, so they are not public routes.

export const APP = 'proofz-evidence-pack';
export const SHA = /^[0-9a-f]{64}$/;
export const SESSION = /^cs_(test|live)_[A-Za-z0-9]{10,200}$/;

export const json = (body, status = 200) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

// Accepts a full secret key (sk_) or, better, a restricted key (rk_).
export function payConfig(env) {
  const key = String(env.STRIPE_SECRET_KEY || '').trim();
  const m = key.match(/^(sk|rk)_(test|live)_/);
  if (!m) return null;
  const pence = Math.round(Number(env.PACK_PRICE_PENCE) || 199);
  // Stripe's minimum card charge in GBP is 30p; the upper bound catches typing mistakes.
  if (pence < 30 || pence > 5000) return null;
  return { key, test: m[2] === 'test', pence };
}

export function sameSite(request) {
  try {
    const origin = request.headers.get('Origin');
    return Boolean(origin) && new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

export function limiter(perMinute) {
  const hits = new Map();
  return (ip) => {
    const now = Date.now();
    const list = (hits.get(ip) || []).filter((t) => now - t < 60_000);
    list.push(now);
    hits.set(ip, list);
    if (hits.size > 5000) hits.clear();
    return list.length > perMinute;
  };
}

export async function stripe(key, path, params) {
  const r = await fetch('https://api.stripe.com/v1/' + path, {
    method: params ? 'POST' : 'GET',
    headers: { authorization: 'Bearer ' + key, ...(params ? { 'content-type': 'application/x-www-form-urlencoded' } : {}) },
    body: params ? new URLSearchParams(params).toString() : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) console.log('stripe error', r.status, data?.error?.type || '', data?.error?.code || '', String(data?.error?.message || '').slice(0, 200));
  return { ok: r.ok, status: r.status, data };
}

// Daily counter for /api/stats. A counting problem must never block a sale.
export async function count(env, event) {
  if (!env.PROOFZ_KV) return;
  try {
    const key = `fd:${event}:real:${new Date().toISOString().slice(0, 10)}`;
    const n = Number(await env.PROOFZ_KV.get(key)) || 0;
    await env.PROOFZ_KV.put(key, String(n + 1), { expirationTtl: 400 * 86400 });
  } catch (e) {
    console.log('count failed', String(e).slice(0, 100));
  }
}
