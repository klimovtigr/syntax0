import { useEffect, useState } from 'react';

export function PublishedAppView({ slug }: { slug: string }) {
  const [html, setHtml] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    try {
      const tg = (window as unknown as { Telegram?: { WebApp?: { ready?: () => void; expand?: () => void } } }).Telegram?.WebApp;
      tg?.ready?.();
      tg?.expand?.();
    } catch {
      // ignore outside telegram
    }

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/apps?slug=${encodeURIComponent(slug)}`);
        if (!res.ok) {
          throw new Error(`Ошибка сервера (${res.status})`);
        }
        const data = await res.json();
        if (cancelled) return;

        if (!data?.html) {
          setError('Приложение не найдено');
          setLoading(false);
          return;
        }

        setHtml(String(data.html));
        setLoading(false);
      } catch (e) {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : 'Ошибка загрузки');
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="fixed inset-0 bg-[#09090B] flex flex-col items-center justify-center gap-3">
        <div className="w-7 h-7 border-2 border-sky-400 border-t-transparent rounded-full animate-spin" />
        <p className="font-mono text-xs text-zinc-500">Загрузка приложения...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="fixed inset-0 bg-[#09090B] flex flex-col items-center justify-center gap-3 p-6 text-center">
        <div className="w-10 h-10 rounded-full bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400 font-bold">
          !
        </div>
        <p className="text-sm text-rose-300 font-mono">{error}</p>
      </div>
    );
  }

  return (
    <iframe
      srcDoc={html ?? ''}
      title="app"
      className="fixed inset-0 border-0 w-screen h-screen"
      sandbox="allow-scripts allow-same-origin allow-forms"
    />
  );
}
