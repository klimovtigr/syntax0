export function generateSlug(): string {
  return 's0-' + Math.random().toString(36).substring(2, 7);
}

export async function publishApp(
  slug: string,
  prompt: string,
  htmlCode: string,
  authorUsername: string
): Promise<void> {
  const res = await fetch('/.netlify/functions/apps', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      slug,
      prompt,
      html_code: htmlCode,
      author_username: authorUsername,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Ошибка публикации (${res.status})`);
  }
}

export async function fetchApp(slug: string): Promise<string | null> {
  const res = await fetch(`/.netlify/functions/apps?slug=${encodeURIComponent(slug)}`);
  if (!res.ok) return null;
  const data = await res.json().catch(() => ({}));
  return data?.html || null;
}

export const getPublishedApp = fetchApp;
