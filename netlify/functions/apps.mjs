const SUPABASE_URL = 'https://supabase.co';
const SUPABASE_KEY = 'sb_publishable_PuYCqjk--W0PIVGSY86uug_t0mwqWiF';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Content-Type': 'application/json',
};

export default async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  try {
    if (req.method === 'POST') {
      const { slug, prompt, html_code, author_username } = await req.json();
      const res = await fetch(`${SUPABASE_URL}/rest/v1/syntax0_apps`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({ slug, prompt, html_code, author_username }),
      });

      if (!res.ok) {
        const txt = await res.text().catch(() => '');
        return new Response(JSON.stringify({ error: `Supabase ${res.status}: ${txt}` }), {
          status: res.status,
          headers: CORS_HEADERS,
        });
      }

      return new Response(JSON.stringify({ ok: true }), { status: 200, headers: CORS_HEADERS });
    }

    const url = new URL(req.url);
    const slug = url.searchParams.get('slug') || '';
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/syntax0_apps?slug=eq.${encodeURIComponent(slug)}&select=html_code`,
      {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
        },
      }
    );

    const rows = await res.json();
    const firstRow = Array.isArray(rows) ? rows.at(0) : null;
    const html = firstRow?.html_code || null;

    return new Response(JSON.stringify({ html }), { status: 200, headers: CORS_HEADERS });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message || 'Server error' }), {
      status: 500,
      headers: CORS_HEADERS,
    });
  }
};
