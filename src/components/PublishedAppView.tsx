import { useEffect, useState } from 'react';
import { Loader2, AlertCircle } from 'lucide-react';
import { fetchApp } from '@/lib/supabase';
import { initTelegram } from '@/lib/telegram';

export function PublishedAppView({ slug }: { slug: string }) {
  const [html, setHtml] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    initTelegram();
    let cancelled = false;
    (async () => {
      try {
        const htmlCode = await fetchApp(slug);
        if (cancelled) return;
        if (!htmlCode) {
          setError('Приложение не найдено');
          setLoading(false);
          return;
        }
        setHtml(htmlCode);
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
        <Loader2 size={28} className="text-sky-400 spin" />
        <p className="font-mono text-xs text-zinc-500">Загрузка приложения...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="fixed inset-0 bg-[#09090B] flex flex-col items-center justify-center gap-3 p-6 text-center">
        <AlertCircle size={32} className="text-rose-400" />
        <p className="text-sm text-rose-300 font-mono">{error}</p>
      </div>
    );
  }

  return (
    <iframe
      srcDoc={html ?? ''}
      title="app"
      className="fixed inset-0 border-0"
      style={{ width: '100vw', height: '100vh' }}
      sandbox="allow-scripts allow-same-origin allow-forms"
    />
  );
}
