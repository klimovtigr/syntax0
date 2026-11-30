const SUPABASE_URL = 'https://supabase.co';
const SUPABASE_KEY = 'sb_publishable_PuYCqjk--W0PIVGSY86uug_t0mwqWiF';

export function generateSlug(): string {
  return 's0-' + Math.random().toString(36).substring(2, 7);
}

export async function publishApp(
  slug: string,
  prompt: string,
  htmlCode: string,
  authorUsername: string
): Promise<void> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/syntax0_apps`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify({
      slug,
      prompt,
      html_code: htmlCode,
      author_username: authorUsername,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Ошибка сохранения (${res.status}): ${errText}`);
  }
}

export async function fetchApp(slug: string): Promise<string | null> {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/syntax0_apps?slug=eq.${encodeURIComponent(slug)}&select=html_code`,
    {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
      },
    }
  );

  if (!res.ok) return null;
  const rows = await res.json();
  return Array.isArray(rows) && rows[0]?.html_code ? rows[0].html_code : null;
}

export const getPublishedApp = fetchApp;
