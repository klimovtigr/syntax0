import { useState } from 'react';
import { X, Globe, Copy, Check, Share2, Loader2, Bot, ExternalLink } from 'lucide-react';
import { copyToClipboard } from '@/lib/clipboard';
import { shareOnTelegram } from '@/lib/telegram';

interface PublishModalProps {
  open: boolean;
  onClose: () => void;
  url: string;
  slug: string;
  isPublishing: boolean;
  error: string;
}

export function PublishModal({ open, onClose, url, slug, isPublishing, error }: PublishModalProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleCopy = () => {
    copyToClipboard(url).then((ok) => {
      if (ok) {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    });
  };

  const qrUrl = url
    ? `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(url)}&bgcolor=09090b&color=38bdf8`
    : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="glass-strong w-full max-w-md rounded-2xl p-6 fade-in-up my-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <Globe size={18} className="text-sky-400" />
            <h2 className="text-base font-semibold text-white">
              {isPublishing ? 'Публикация...' : 'Опубликовано'}
            </h2>
          </div>
          {!isPublishing && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 transition-colors text-zinc-400 hover:text-white"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {isPublishing ? (
          <div className="flex flex-col items-center justify-center py-10 gap-3">
            <Loader2 size={32} className="text-sky-400 spin" />
            <p className="text-sm text-zinc-400 font-mono">Загружаем в облако...</p>
          </div>
        ) : error ? (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4">
            <p className="text-sm text-rose-300">{error}</p>
          </div>
        ) : (
          <div className="space-y-5">
            {/* URL */}
            <div>
              <p className="text-xs text-zinc-500 mb-2 font-mono">Live URL</p>
              <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-black/40 p-3">
                <code className="flex-1 text-sm text-sky-300 font-mono truncate">{url}</code>
                <button
                  onClick={handleCopy}
                  className="p-2 rounded-lg hover:bg-white/10 transition-colors text-zinc-400 hover:text-sky-400 shrink-0"
                  title="Копировать"
                >
                  {copied ? <Check size={16} className="text-sky-400" /> : <Copy size={16} />}
                </button>
              </div>
            </div>

            {/* QR code */}
            <div className="flex flex-col items-center gap-2">
              <div className="rounded-xl border border-white/[0.08] bg-black/40 p-2.5">
                <img src={qrUrl} alt="QR code" width={140} height={140} className="rounded-lg" />
              </div>
              <p className="text-[11px] text-zinc-600 font-mono">Наведите камеру телефона</p>
            </div>

            {/* Actions */}
            <button
              onClick={() => shareOnTelegram(url, 'Моё Mini App из Syntax0')}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-sky-400 text-black font-semibold text-sm hover:bg-sky-300 transition-colors"
            >
              <Share2 size={15} /> Поделиться в Telegram
            </button>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-white/[0.08] bg-white/[0.03] hover:border-sky-400/30 text-sm font-medium text-zinc-200 transition-all"
            >
              <ExternalLink size={15} /> Открыть приложение
            </a>

            {/* BotFather guide */}
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Bot size={15} className="text-sky-400" />
                <p className="text-[13px] font-semibold text-white">Подключение к боту</p>
              </div>
              <div className="space-y-2.5">
                <GuideStep n={1}>
                  Откройте <span className="text-sky-300 font-mono">@BotFather</span> и отправьте{' '}
                  <span className="font-mono text-zinc-300">/newbot</span>.
                </GuideStep>
                <GuideStep n={2}>
                  <span className="font-mono text-zinc-300">Bot Settings → Menu Button →
                  Configure menu button</span>, вставьте URL.
                </GuideStep>
                <GuideStep n={3}>
                  Для Web App кнопок используйте{' '}
                  <span className="font-mono text-zinc-300">/newapp</span> или параметр{' '}
                  <span className="font-mono text-zinc-300">web_app</span> в inlineKeyboard.
                </GuideStep>
              </div>
            </div>

            <p className="text-center text-[11px] text-zinc-600 font-mono">slug: {slug}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function GuideStep({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <div className="flex gap-2.5">
      <span className="flex items-center justify-center w-5 h-5 rounded-full bg-sky-400/10 border border-sky-400/30 text-[10px] font-mono font-bold text-sky-300 shrink-0 mt-0.5">
        {n}
      </span>
      <p className="text-[12px] leading-relaxed text-zinc-400">{children}</p>
    </div>
  );
}
