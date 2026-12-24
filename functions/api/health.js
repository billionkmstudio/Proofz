// GET /api/health — tells the page whether the AI visual check is switched on,
// which Turnstile site key (if any) the page must use before calling /api/check,
// and whether the paid evidence pack is on sale (price in pence; test = Stripe test key).
import { payConfig } from '../_lib/pay.js';

export function onRequestGet({ env }) {
  const pay = payConfig(env);
  return Response.json(
    {
      ok: Boolean(env.GEMINI_API_KEY),
      provider: 'gemini',
      turnstile: env.TURNSTILE_SECRET && env.TURNSTILE_SITE_KEY ? env.TURNSTILE_SITE_KEY : null,
      pack: pay ? { pence: pay.pence, test: pay.test } : null,
    },
    { headers: { 'cache-control': 'no-store' } }
  );
}
