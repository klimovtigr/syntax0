export interface PublishedApp {
  id: string;
  slug: string;
  prompt: string;
  html_code: string;
  author_username: string;
  created_at: string;
}

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

export function generateSlug(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let s = '';
  for (let i = 0; i < 8; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

export async function publishApp(
  slug: string,
  prompt: string,
  htmlCode: string,
  authorUsername: string,
): Promise<PublishedApp> {
  const resp = await fetch(`${SUPABASE_URL}/rest/v1/published_apps`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
    body: JSON.stringify({
      slug,
      prompt,
      html_code: htmlCode,
      author_username: authorUsername,
    }),
  });

  if (!resp.ok) {
    const txt = await resp.text().catch(() => '');
    throw new Error(`Publish failed (${resp.status}): ${txt.slice(0, 200)}`);
  }

  const data = await resp.json();
  return Array.isArray(data) ? data[0] : data;
}

export async function fetchApp(slug: string): Promise<PublishedApp | null> {
  const resp = await fetch(
    `${SUPABASE_URL}/rest/v1/published_apps?slug=eq.${encodeURIComponent(slug)}&limit=1`,
    {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
    },
  );

  if (!resp.ok) return null;
  const data = await resp.json();
  return Array.isArray(data) && data.length > 0 ? data[0] : null;
}
