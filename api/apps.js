const SUPABASE_URL = 'https://supabase.co';
const SUPABASE_KEY = 'sb_publishable_PuYCqjk--W0PIVGSY86uug_t0mwqWiF';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    if (req.method === 'POST') {
      const { slug, prompt, html_code, author_username } = req.body || {};
      const resp = await fetch(`${SUPABASE_URL}/rest/v1/syntax0_apps`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({ slug, prompt, html_code, author_username }),
      });

      if (!resp.ok) {
        const txt = await resp.text().catch(() => '');
        return res.status(resp.status).json({ error: `Supabase ${resp.status}: ${txt}` });
      }
      return res.status(200).json({ ok: true });
    }

    const slug = String(req.query?.slug || '');
    const resp = await fetch(
      `${SUPABASE_URL}/rest/v1/syntax0_apps?slug=eq.${encodeURIComponent(slug)}&select=html_code`,
      {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
        },
      }
    );

    const rows = await resp.json();
    const first = Array.isArray(rows) ? rows.at(0) : null;
    return res.status(200).json({ html: first?.html_code || null });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Server error' });
  }
}
