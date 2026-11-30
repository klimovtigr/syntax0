import { useState } from 'react';
import { X, Zap, Gift, Check, ExternalLink } from 'lucide-react';
import {
  TOPUP_GENERATIONS,
  TOPUP_STARS,
  TOPUP_RUB,
  PROMO_CODE,
  PROMO_BONUS,
  addCredits,
} from '@/lib/credits';

interface TopUpModalProps {
  open: boolean;
  onClose: () => void;
  onPurchased: () => void;
}

export function TopUpModal({ open, onClose, onPurchased }: TopUpModalProps) {
  const [promo, setPromo] = useState('');
  const [applied, setApplied] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handlePromo = () => {
    if (promo.trim().toUpperCase() === PROMO_CODE) {
      addCredits(PROMO_BONUS);
      setApplied(true);
      setError('');
      onPurchased();
      setTimeout(() => {
        onClose();
        setApplied(false);
        setPromo('');
      }, 1800);
    } else {
      setError('Неверный промокод');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="glass-strong w-full max-w-md rounded-2xl p-6 fade-in-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <Zap size={18} className="text-sky-400" fill="#38BDF8" />
            <h2 className="text-base font-semibold text-white">Пополнить генерации</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 transition-colors text-zinc-400 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        {/* Pricing card */}
        <div className="rounded-xl border border-sky-400/20 bg-sky-400/[0.04] p-4 mb-5">
          <div className="flex items-baseline gap-2 mb-1">
            <span className="text-2xl font-bold text-white">{TOPUP_GENERATIONS}</span>
            <span className="text-sm text-zinc-400">генераций</span>
          </div>
          <div className="flex items-center gap-3 font-mono text-sm">
            <span className="text-sky-300">{TOPUP_STARS} ⭐</span>
            <span className="text-zinc-600">/</span>
            <span className="text-zinc-300">{TOPUP_RUB} ₽</span>
          </div>
          <a
            href="https://t.me"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-sky-400 text-black font-semibold text-sm hover:bg-sky-300 transition-colors"
          >
            Оплатить через Telegram
            <ExternalLink size={14} />
          </a>
        </div>

        {/* Promo code */}
        <div className="border-t border-white/[0.08] pt-4">
          <label className="flex items-center gap-1.5 text-xs text-zinc-400 mb-2">
            <Gift size={13} className="text-sky-400" />
            Промокод
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={promo}
              onChange={(e) => {
                setPromo(e.target.value);
                setError('');
              }}
              onKeyDown={(e) => e.key === 'Enter' && handlePromo()}
              placeholder="Введите код"
              disabled={applied}
              className="flex-1 px-3 py-2 rounded-lg bg-black/40 border border-white/[0.08] font-mono text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-sky-400/50 transition-colors"
            />
            <button
              onClick={handlePromo}
              disabled={applied || !promo.trim()}
              className="px-4 py-2 rounded-lg border border-white/[0.08] bg-white/[0.03] hover:border-sky-400/40 hover:bg-sky-400/10 text-sm font-medium text-sky-300 disabled:opacity-50 transition-all"
            >
              {applied ? (
                <span className="flex items-center gap-1">
                  <Check size={14} /> +{PROMO_BONUS}
                </span>
              ) : (
                'Активировать'
              )}
            </button>
          </div>
          {error && <p className="mt-2 text-xs text-rose-400">{error}</p>}
          {applied && (
            <p className="mt-2 text-xs text-sky-300">
              Промокод активирован! +{PROMO_BONUS} генераций добавлено.
            </p>
          )}
          <p className="mt-2 text-[11px] text-zinc-600 font-mono">
            Подсказка: попробуйте код {PROMO_CODE}
          </p>
        </div>
      </div>
    </div>
  );
}
