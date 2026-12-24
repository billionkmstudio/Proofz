// POST /api/checkout — starts a Stripe Checkout payment for one evidence pack.
// Body: { sha: SHA-256 of the photo, lang: 'en' | 'zh', consent: true }
// Only the fingerprint is sent. The photo and case details stay in the browser.
//
// Settings → Variables and Secrets:
//   STRIPE_SECRET_KEY  (secret) restricted key, Checkout Sessions: Write, PaymentIntents + Charges: Read
//   PACK_PRICE_PENCE   (optional, default 199 = £1.99)
import { APP, SHA, json, payConfig, sameSite, limiter, stripe, count } from '../_lib/pay.js';

const tooMany = limiter(6);

function newRef() {
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I/L
  const b = crypto.getRandomValues(new Uint8Array(8));
  const s = [...b].map((v) => abc[v % abc.length]).join('');
  return `PZ-${s.slice(0, 4)}-${s.slice(4)}`;
}

export async function onRequestPost({ request, env, waitUntil }) {
  const cfg = payConfig(env);
  if (!cfg) return json({ error: 'not_configured' }, 503);
  if (!sameSite(request)) return json({ error: 'origin' }, 403);
  if (tooMany(request.headers.get('CF-Connecting-IP') || 'unknown')) return json({ error: 'rate_limited' }, 429);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'bad_json' }, 400); }
  const sha = String(body?.sha || '');
  if (!SHA.test(sha)) return json({ error: 'bad_sha' }, 400);
  if (body.consent !== true) return json({ error: 'consent' }, 400);

  const site = new URL(request.url).origin;
  const ref = newRef();
  const r = await stripe(cfg.key, 'checkout/sessions', {
    mode: 'payment',
    'payment_method_types[0]': 'card', // includes Apple Pay and Google Pay; always settles at once
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'gbp',
    'line_items[0][price_data][unit_amount]': String(cfg.pence),
    'line_items[0][price_data][product_data][name]': 'Proofz evidence pack',
    'line_items[0][price_data][product_data][description]': `One photo. Reference ${ref}`,
    client_reference_id: ref,
    'metadata[app]': APP,
    'metadata[sha256]': sha,
    'metadata[ref]': ref,
    'metadata[consent]': 'immediate-access-2026-12-24',
    'payment_intent_data[description]': `Proofz evidence pack ${ref}`,
    locale: body.lang === 'zh' ? 'zh-HK' : 'en-GB',
    success_url: `${site}/?pack={CHECKOUT_SESSION_ID}`,
    cancel_url: `${site}/?pack=cancelled`,
  });
  if (!r.ok || !r.data.url || !r.data.id) return json({ error: 'upstream' }, 502);
  if (!cfg.test) {
    const job = count(env, 'checkout');
    if (typeof waitUntil === 'function') waitUntil(job); else await job;
  }
  return json({ url: r.data.url, session: r.data.id });
}
