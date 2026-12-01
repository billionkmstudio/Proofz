// GET /api/health — tells the page whether the AI visual check is switched on.
export function onRequestGet({ env }) {
  return Response.json(
    { ok: Boolean(env.GEMINI_API_KEY), provider: 'gemini' },
    { headers: { 'cache-control': 'no-store' } }
  );
}
