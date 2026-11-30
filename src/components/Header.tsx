import { useState } from 'react';
import { Plus, Zap, Upload, Check, Copy } from 'lucide-react';
import { copyToClipboard } from '@/lib/clipboard';

interface HeaderProps {
  username: string;
  credits: number;
  onTopUp: () => void;
  onPublish: () => void;
  versions: string[];
  activeVersion: number;
  onSelectVersion: (i: number) => void;
  canPublish: boolean;
}

export function Header({
  username,
  credits,
  onTopUp,
  onPublish,
  versions,
  activeVersion,
  onSelectVersion,
  canPublish,
}: HeaderProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyUser = () => {
    copyToClipboard(username).then((ok) => {
      if (ok) {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }
    });
  };

  return (
    <header className="glass-strong sticky top-0 z-40 border-b border-white/[0.08]">
      <div className="flex items-center gap-3 px-4 py-3 md:px-6">
        {/* Logo */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-baseline gap-0.5 select-none">
            <span className="text-lg font-bold tracking-tight text-white">Syntax</span>
            <span
              className="text-lg font-bold text-glow"
              style={{ color: '#38BDF8' }}
            >
              0
            </span>
          </div>
        </div>

        {/* Version pills */}
        {versions.length > 0 && (
          <div className="hidden sm:flex items-center gap-1 font-mono text-[11px]">
            {versions.map((v, i) => (
              <button
                key={i}
                onClick={() => onSelectVersion(i)}
                className={`px-2 py-1 rounded-md border transition-all ${
                  i === activeVersion
                    ? 'border-sky-400/50 text-sky-300 bg-sky-400/10'
                    : 'border-white/[0.08] text-zinc-500 hover:text-zinc-300 hover:border-white/20'
                }`}
              >
                {v}
              </button>
            ))}
          </div>
        )}

        <div className="flex-1" />

        {/* User pill */}
        <button
          onClick={handleCopyUser}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06] transition-colors font-mono text-[11px] text-zinc-300"
          title="Копировать username"
        >
          {copied ? (
            <Check size={13} className="text-sky-400" />
          ) : (
            <Copy size={13} className="text-zinc-500" />
          )}
          <span className="hidden md:inline">{username}</span>
          <span className="md:hidden">{username.replace('@', '')}</span>
        </button>

        {/* Credits */}
        <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] font-mono text-[11px]">
          <Zap size={13} className="text-sky-400" fill="#38BDF8" />
          <span className={credits > 0 ? 'text-zinc-200' : 'text-rose-400'}>
            {credits} free
          </span>
          <button
            onClick={onTopUp}
            className="ml-0.5 flex items-center justify-center w-5 h-5 rounded-md border border-white/[0.08] hover:border-sky-400/40 hover:bg-sky-400/10 transition-colors text-sky-400"
            title="Пополнить генерации"
          >
            <Plus size={12} />
          </button>
        </div>

        {/* Publish button */}
        <button
          onClick={onPublish}
          disabled={!canPublish}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-black font-semibold text-[12px] hover:bg-zinc-200 disabled:opacity-40 disabled:cursor-not-allowed transition-all shrink-0"
        >
          <Upload size={13} />
          <span className="hidden sm:inline">Publish</span>
        </button>
      </div>
    </header>
  );
}
