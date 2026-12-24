// GET /api/stats?token=... — offer and sales counts for the site owner. Stripe is the record for money.
// Set a long random secret STATS_TOKEN in Cloudflare (Variables and Secrets). Without it this page is off.
// Shows counts only; waitlist emails stay in the KV dashboard (keys starting with "wl:").

const json = (body, status = 200) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

function same(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export async function onRequestGet({ request, env }) {
  const token = new URL(request.url).searchParams.get('token') || '';
  if (!env.STATS_TOKEN || !same(token, env.STATS_TOKEN)) return json({ error: 'not_found' }, 404);
  if (!env.PROOFZ_KV) return json({ error: 'no_kv' }, 503);

  const days = [];
  for (let i = 0; i < 30; i++) days.push(new Date(Date.now() - i * 86400000).toISOString().slice(0, 10));
  const kinds = ['view', 'click', 'signup', 'checkout', 'paid'];
  const tags = ['real', 'demo'];
  const keys = days.flatMap((d) => kinds.flatMap((k) => tags.map((t) => `fd:${k}:${t}:${d}`)));
  const vals = await Promise.all(keys.map((k) => env.PROOFZ_KV.get(k)));
  const get = (k) => Number(vals[keys.indexOf(k)]) || 0;

  const daily = days.map((d) => {
    const row = { day: d };
    for (const k of kinds) for (const t of tags) row[`${k}_${t}`] = get(`fd:${k}:${t}:${d}`);
    return row;
  }).filter((r) => Object.values(r).some((v) => typeof v === 'number' && v > 0));

  const sum = (k, t) => days.reduce((n, d) => n + get(`fd:${k}:${t}:${d}`), 0);
  const total = {};
  for (const k of kinds) for (const t of tags) total[`${k}_${t}`] = sum(k, t);
  const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 + '%' : '—');

  let waitlist = 0, cursor;
  do {
    const page = await env.PROOFZ_KV.list({ prefix: 'wl:', cursor });
    waitlist += page.keys.length;
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);

  return json({
    last_30_days: total,
    click_rate_real_photos: pct(total.click_real, total.view_real),
    signup_rate_of_clicks_real: pct(total.signup_real, total.click_real),
    checkout_rate_of_clicks_real: pct(total.checkout_real, total.click_real),
    paid_rate_of_checkouts: pct(total.paid_real, total.checkout_real),
    paid_rate_real_photos: pct(total.paid_real, total.view_real),
    waitlist_emails_total: waitlist,
    daily,
  });
}
