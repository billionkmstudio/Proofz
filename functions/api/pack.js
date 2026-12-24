// POST /api/pack — checks with Stripe that a session is paid, then returns the pack wording.
// Body: { session: 'cs_…', sha: SHA-256 of the photo on screen }
// A payment unlocks one photo: the fingerprint must match the one recorded at checkout.
import { APP, SHA, SESSION, json, payConfig, sameSite, limiter, stripe, count } from '../_lib/pay.js';
import { WORDING } from '../_lib/wording.js';

const tooMany = limiter(20);

export async function onRequestPost({ request, env, waitUntil }) {
  const cfg = payConfig(env);
  if (!cfg) return json({ error: 'not_configured' }, 503);
  if (!sameSite(request)) return json({ error: 'origin' }, 403);
  if (tooMany(request.headers.get('CF-Connecting-IP') || 'unknown')) return json({ error: 'rate_limited' }, 429);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'bad_json' }, 400); }
  const session = String(body?.session || '');
  const sha = String(body?.sha || '');
  if (!SESSION.test(session) || !SHA.test(sha)) return json({ error: 'bad_request' }, 400);

  const r = await stripe(cfg.key, `checkout/sessions/${session}?expand[]=payment_intent.latest_charge`);
  if (r.status === 404) return json({ error: 'not_found' }, 404);
  if (!r.ok) return json({ error: 'upstream' }, 502);

  const s = r.data;
  if (s.metadata?.app !== APP) return json({ error: 'not_found' }, 404);
  if (s.payment_status !== 'paid') return json({ error: 'unpaid' }, 402);
  const charge = s.payment_intent?.latest_charge;
  if (charge?.refunded) return json({ error: 'refunded' }, 403);
  if (s.metadata.sha256 !== sha) return json({ error: 'other_photo' }, 409);

  // Count each live sale once, however often the pack is reopened.
  if (s.livemode && env.PROOFZ_KV) {
    const job = (async () => {
      try {
        const key = 'sale:' + s.metadata.ref;
        if (await env.PROOFZ_KV.get(key)) return;
        await env.PROOFZ_KV.put(key, '1', { expirationTtl: 400 * 86400 });
        await count(env, 'paid');
      } catch (e) { console.log('sale count failed', String(e).slice(0, 100)); }
    })();
    if (typeof waitUntil === 'function') waitUntil(job); else await job;
  }

  return json({
    ok: true,
    ref: s.metadata.ref,
    paid_at: new Date((charge?.created || s.created) * 1000).toISOString(),
    test: !s.livemode,
    wording: WORDING,
  });
}
