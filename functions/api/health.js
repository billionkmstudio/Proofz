// GET /api/health — tells the page whether the AI visual check is switched on,
// and which Turnstile site key (if any) the page must use before calling /api/check.
export function onRequestGet({ env }) {
  return Response.json(
    {
      ok: Boolean(env.GEMINI_API_KEY),
      provider: 'gemini',
      turnstile: env.TURNSTILE_SECRET && env.TURNSTILE_SITE_KEY ? env.TURNSTILE_SITE_KEY : null,
    },
    { headers: { 'cache-control': 'no-store' } }
  );
}
