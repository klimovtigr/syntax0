const SUPABASE_URL = 'https://iezhxgqbfsgkcphnqxel.supabase.co';
const SUPABASE_KEY = 'sb_publishable_PuYCqjk--W0PIVGSY86uug_t0mwqWiF';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    if (req.method === 'POST') {
      const { slug, prompt, html_code, author_username } = req.body || {};
      if (!slug || !html_code) {
        return res.status(400).json({ error: 'Missing slug or html_code' });
      }

      const resp = await fetch(`${SUPABASE_URL}/rest/v1/syntax0_apps`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({
          slug,
          prompt: prompt || '',
          html_code,
          author_username: author_username || 'user',
        }),
      });

      if (!resp.ok) {
        const errText = await resp.text();
        return res.status(500).json({ error: `Supabase POST ${resp.status}: ${errText}` });
      }

      return res.status(200).json({ ok: true, slug });
    }

    if (req.method === 'GET') {
      const slug = req.query?.slug;
      if (!slug) return res.status(400).json({ error: 'Missing slug' });

      const resp = await fetch(
        `${SUPABASE_URL}/rest/v1/syntax0_apps?slug=eq.${encodeURIComponent(String(slug))}&select=html_code&limit=1`,
        {
          headers: {
            apikey: SUPABASE_KEY,
            Authorization: `Bearer ${SUPABASE_KEY}`,
          },
        }
      );

      if (!resp.ok) {
        const errText = await resp.text();
        return res.status(500).json({ error: `Supabase GET ${resp.status}: ${errText}` });
      }

      const rows = await resp.json();
      const html = Array.isArray(rows) && rows[0]?.html_code ? rows[0].html_code : null;
      return res.status(200).json({ html });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Server error' });
  }
}
