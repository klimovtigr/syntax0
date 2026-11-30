import { useState, useRef, useEffect, useCallback } from 'react';
import {
  Eye,
  Code2,
  Globe,
  Download,
  ArrowUp,
  Copy,
  Check,
  Loader2,
  Terminal,
  Smartphone,
  Monitor,
  RefreshCw,
  Sparkles,
  ChevronDown,
  ChevronRight,
  Clock,
  FileCode,
  Trash2,
  QrCode,
  Share2,
  ExternalLink,
  Bot,
} from 'lucide-react';
import { copyToClipboard, downloadHtml } from '@/lib/clipboard';
import type { SavedProject } from '@/lib/projects';

export type Tab = 'preview' | 'code' | 'deploy';
type DeviceMode = 'mobile' | 'wide';

interface WorkspaceProps {
  html: string;
  isGenerating: boolean;
  buildLog: string[];
  buildTime: number;
  prompt: string;
  onPromptChange: (v: string) => void;
  onSubmit: () => void;
  onEnhance: () => void;
  isEnhancing: boolean;
  hasResult: boolean;
  deployUrl: string | null;
  error: string;
  projects: SavedProject[];
  onOpenProject: (p: SavedProject) => void;
  onDeleteProject: (id: string) => void;
}

export function Workspace({
  html,
  isGenerating,
  buildLog,
  buildTime,
  prompt,
  onPromptChange,
  onSubmit,
  onEnhance,
  isEnhancing,
  hasResult,
  deployUrl,
  error,
  projects,
  onOpenProject,
  onDeleteProject,
}: WorkspaceProps) {
  const [tab, setTab] = useState<Tab>('preview');
  const [copied, setCopied] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);
  const [device, setDevice] = useState<DeviceMode>('mobile');
  const [reloadKey, setReloadKey] = useState(0);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (taRef.current) {
      taRef.current.style.height = 'auto';
      taRef.current.style.height = Math.min(taRef.current.scrollHeight, 160) + 'px';
    }
  }, [prompt]);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [buildLog]);

  const handleCopyCode = () => {
    copyToClipboard(html).then((ok) => {
      if (ok) {
        setCodeCopied(true);
        setTimeout(() => setCodeCopied(false), 2000);
      }
    });
  };

  const handleDownload = () => {
    if (html) downloadHtml('syntax0-app.html', html);
  };

  const handleReload = () => setReloadKey((k) => k + 1);

  const handleDeployCopy = useCallback(() => {
    if (deployUrl) {
      copyToClipboard(deployUrl).then((ok) => {
        if (ok) {
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }
      });
    }
  }, [deployUrl]);

  const tabs: { id: Tab; label: string; icon: typeof Eye }[] = [
    { id: 'preview', label: 'Preview', icon: Eye },
    { id: 'code', label: 'Code', icon: Code2 },
    { id: 'deploy', label: 'Deploy', icon: Globe },
  ];

  return (
    <div className="flex flex-col h-full">
      {/* Tab bar */}
      <div className="flex items-center gap-1 px-4 py-2 border-b border-white/[0.08]">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium transition-all ${
                active
                  ? 'bg-white/[0.06] text-white border border-white/[0.08]'
                  : 'text-zinc-500 hover:text-zinc-300 border border-transparent'
              }`}
            >
              <Icon size={14} />
              {t.label === 'Code' ? <span className="font-mono">&lt;/&gt;</span> : t.label}
            </button>
          );
        })}

        <div className="flex-1" />

        <button
          onClick={handleDownload}
          disabled={!html}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium text-zinc-300 border border-white/[0.08] hover:bg-white/[0.04] disabled:opacity-40 transition-all"
        >
          <Download size={13} />
          <span className="hidden sm:inline">Download .html</span>
        </button>
      </div>

      {/* Main content */}
      <div className="flex-1 overflow-hidden relative">
        {tab === 'preview' && (
          <PreviewPane
            html={html}
            isGenerating={isGenerating}
            buildLog={buildLog}
            buildTime={buildTime}
            hasResult={hasResult}
            error={error}
            logRef={logRef}
            device={device}
            onDeviceChange={setDevice}
            onReload={handleReload}
            reloadKey={reloadKey}
            projects={projects}
            onOpenProject={onOpenProject}
            onDeleteProject={onDeleteProject}
          />
        )}
        {tab === 'code' && <CodePane html={html} copied={codeCopied} onCopy={handleCopyCode} />}
        {tab === 'deploy' && <DeployPane deployUrl={deployUrl} copied={copied} onCopy={handleDeployCopy} />}
      </div>

      {/* Floating prompt bar */}
      <PromptBar
        prompt={prompt}
        onPromptChange={onPromptChange}
        onSubmit={onSubmit}
        onEnhance={onEnhance}
        isGenerating={isGenerating}
        isEnhancing={isEnhancing}
        taRef={taRef}
      />
    </div>
  );
}

function PreviewPane({
  html,
  isGenerating,
  buildLog,
  buildTime,
  hasResult,
  error,
  logRef,
  device,
  onDeviceChange,
  onReload,
  reloadKey,
  projects,
  onOpenProject,
  onDeleteProject,
}: {
  html: string;
  isGenerating: boolean;
  buildLog: string[];
  buildTime: number;
  hasResult: boolean;
  error: string;
  logRef: React.RefObject<HTMLDivElement>;
  device: DeviceMode;
  onDeviceChange: (d: DeviceMode) => void;
  onReload: () => void;
  reloadKey: number;
  projects: SavedProject[];
  onOpenProject: (p: SavedProject) => void;
  onDeleteProject: (id: string) => void;
}) {
  const showToolbar = hasResult && !isGenerating && !error;
  const isWide = device === 'wide';

  return (
    <div className="h-full flex flex-col">
      {/* Preview toolbar */}
      {showToolbar && (
        <div className="flex items-center gap-1.5 px-4 py-1.5 border-b border-white/[0.06]">
          {/* Device switcher */}
          <div className="flex items-center rounded-lg border border-white/[0.08] overflow-hidden">
            <button
              onClick={() => onDeviceChange('mobile')}
              className={`flex items-center gap-1 px-2 py-1 text-[11px] font-medium transition-colors ${
                !isWide ? 'bg-sky-400/10 text-sky-300' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <Smartphone size={12} /> 375px
            </button>
            <button
              onClick={() => onDeviceChange('wide')}
              className={`flex items-center gap-1 px-2 py-1 text-[11px] font-medium transition-colors ${
                isWide ? 'bg-sky-400/10 text-sky-300' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <Monitor size={12} /> Wide
            </button>
          </div>

          <div className="flex-1" />

          {/* Reload */}
          <button
            onClick={onReload}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-white/[0.08] text-[11px] font-medium text-zinc-400 hover:text-sky-300 hover:border-sky-400/30 transition-all"
            title="Перезагрузить sandbox"
          >
            <RefreshCw size={12} />
          </button>
        </div>
      )}

      {/* Viewport */}
      <div className="flex-1 overflow-auto flex items-start justify-center p-4">
        {isGenerating ? (
          <div className="relative w-full max-w-[375px] mx-auto" style={{ height: 'min(720px, 80vh)' }}>
            <PhoneFrame>
              <BuildLog log={buildLog} logRef={logRef} buildTime={buildTime} />
            </PhoneFrame>
          </div>
        ) : error ? (
          <div className="w-full max-w-[375px] mx-auto" style={{ height: 'min(720px, 80vh)' }}>
            <PhoneFrame>
              <div className="h-full flex flex-col items-center justify-center p-6 text-center gap-3">
                <div className="w-12 h-12 rounded-full border border-rose-500/30 bg-rose-500/10 flex items-center justify-center">
                  <Terminal size={20} className="text-rose-400" />
                </div>
                <p className="text-sm text-rose-300 font-mono">{error}</p>
              </div>
            </PhoneFrame>
          </div>
        ) : hasResult && html ? (
          <div
            className={isWide ? 'w-full h-full' : 'mx-auto'}
            style={!isWide ? { width: '375px', height: 'min(720px, 80vh)' } : undefined}
          >
            <PhoneFrame wide={isWide} noFrame={isWide}>
              <iframe
                key={reloadKey}
                srcDoc={html}
                title="preview"
                className="w-full h-full border-0 bg-white"
                sandbox="allow-scripts allow-same-origin allow-forms"
              />
            </PhoneFrame>
          </div>
        ) : (
          <EmptyState
            projects={projects}
            onOpenProject={onOpenProject}
            onDeleteProject={onDeleteProject}
          />
        )}
      </div>
    </div>
  );
}

function PhoneFrame({
  children,
  wide,
  noFrame,
}: {
  children: React.ReactNode;
  wide?: boolean;
  noFrame?: boolean;
}) {
  if (noFrame) {
    return <div className="w-full h-full overflow-hidden rounded-xl border border-white/[0.08]">{children}</div>;
  }
  return (
    <div
      className={`relative rounded-[2rem] border border-white/[0.1] bg-black overflow-hidden shrink-0 ${
        wide ? 'w-full' : ''
      }`}
      style={wide ? { height: '100%' } : { height: '100%' }}
    >
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-28 h-6 bg-black rounded-b-2xl z-10 flex items-center justify-center">
        <div className="w-12 h-1 bg-white/20 rounded-full" />
      </div>
      <div className="absolute inset-0 pt-6">{children}</div>
    </div>
  );
}

function BuildLog({
  log,
  logRef,
  buildTime,
}: {
  log: string[];
  logRef: React.RefObject<HTMLDivElement>;
  buildTime: number;
}) {
  return (
    <div className="h-full bg-[#0a0a0c] flex flex-col scan-line relative overflow-hidden">
      <div className="px-4 py-3 border-b border-white/[0.06] flex items-center gap-2">
        <Loader2 size={13} className="text-sky-400 spin" />
        <span className="font-mono text-[11px] text-sky-400">building...</span>
        <span className="ml-auto font-mono text-[11px] text-zinc-600 tabular-nums">
          {buildTime.toFixed(1)}s
        </span>
      </div>
      <div ref={logRef} className="flex-1 overflow-y-auto px-4 py-3">
        {log.map((line, i) => (
          <div key={i} className="terminal-line fade-in-up">
            <span className="text-emerald-500">$</span>{' '}
            <span className="text-zinc-300">{line}</span>
          </div>
        ))}
        <div className="terminal-line">
          <span className="text-sky-400">█</span>
          <span className="cursor-blink text-sky-400">█</span>
        </div>
      </div>
    </div>
  );
}

function EmptyState({
  projects,
  onOpenProject,
  onDeleteProject,
}: {
  projects: SavedProject[];
  onOpenProject: (p: SavedProject) => void;
  onDeleteProject: (id: string) => void;
}) {
  const [showHistory, setShowHistory] = useState(false);

  return (
    <div className="w-full max-w-lg mx-auto py-8 flex flex-col items-center gap-6">
      {/* Hero badge */}
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="flex items-baseline gap-0.5 select-none">
          <span className="text-3xl font-bold tracking-tight text-white">Syntax</span>
          <span className="text-3xl font-bold text-glow" style={{ color: '#38BDF8' }}>
            0
          </span>
        </div>
        <p className="text-sm text-zinc-500 max-w-sm leading-relaxed">
          AI-генератор production-ready Telegram Mini Apps. Опишите идею — получите
          готовое приложение с чистой архитектурой и реальной логикой.
        </p>
      </div>

      {/* Projects history */}
      {projects.length > 0 && (
        <div className="w-full">
          <button
            onClick={() => setShowHistory((v) => !v)}
            className="flex items-center gap-2 w-full px-3 py-2 rounded-lg border border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.04] transition-colors text-sm text-zinc-300"
          >
            {showHistory ? (
              <ChevronDown size={15} className="text-zinc-500" />
            ) : (
              <ChevronRight size={15} className="text-zinc-500" />
            )}
            <span className="font-medium">Мои проекты</span>
            <span className="font-mono text-[11px] text-zinc-600">{projects.length}</span>
          </button>

          {showHistory && (
            <div className="mt-2 space-y-1 fade-in-up max-h-[240px] overflow-y-auto">
              {projects.map((p) => (
                <div
                  key={p.id}
                  className="group flex items-center gap-2 px-3 py-2 rounded-lg border border-white/[0.06] bg-white/[0.02] hover:border-sky-400/20 hover:bg-sky-400/[0.04] transition-all"
                >
                  <button
                    onClick={() => onOpenProject(p)}
                    className="flex-1 text-left min-w-0"
                  >
                    <p className="text-[13px] text-zinc-200 truncate">{p.title}</p>
                    <p className="text-[10px] text-zinc-600 font-mono mt-0.5">
                      {new Date(p.createdAt).toLocaleDateString('ru-RU', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </button>
                  <button
                    onClick={() => onDeleteProject(p.id)}
                    className="p-1.5 rounded-md text-zinc-600 hover:text-rose-400 hover:bg-rose-500/10 opacity-0 group-hover:opacity-100 transition-all shrink-0"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function CodePane({
  html,
  copied,
  onCopy,
}: {
  html: string;
  copied: boolean;
  onCopy: () => void;
}) {
  if (!html) {
    return (
      <div className="h-full flex items-center justify-center text-zinc-600 text-sm font-mono">
        Нет кода. Сгенерируйте приложение.
      </div>
    );
  }
  const lineCount = html.split('\n').length;
  const sizeKb = (new Blob([html]).size / 1024).toFixed(1);
  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between px-4 py-2 border-b border-white/[0.06]">
        <div className="flex items-center gap-3">
          <span className="font-mono text-[11px] text-zinc-500">app.html</span>
          <span className="flex items-center gap-1 font-mono text-[10px] text-zinc-600">
            <FileCode size={11} /> {lineCount} lines
          </span>
          <span className="flex items-center gap-1 font-mono text-[10px] text-zinc-600">
            {sizeKb} KB
          </span>
        </div>
        <button
          onClick={onCopy}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-white/[0.08] hover:border-sky-400/40 hover:bg-sky-400/10 text-[11px] font-mono text-zinc-300 transition-all"
        >
          {copied ? (
            <>
              <Check size={12} className="text-sky-400" /> Скопировано
            </>
          ) : (
            <>
              <Copy size={12} /> Copy
            </>
          )}
        </button>
      </div>
      <div className="flex-1 overflow-auto px-4 py-3">
        <pre className="font-mono text-[12px] leading-relaxed text-zinc-300 whitespace-pre-wrap break-words">
          {html}
        </pre>
      </div>
    </div>
  );
}

function DeployPane({
  deployUrl,
  copied,
  onCopy,
}: {
  deployUrl: string | null;
  copied: boolean;
  onCopy: () => void;
}) {
  if (!deployUrl) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-4 p-6 text-center">
        <div className="w-14 h-14 rounded-xl border border-white/[0.08] bg-white/[0.02] flex items-center justify-center">
          <Globe size={24} className="text-zinc-600" />
        </div>
        <div className="space-y-1">
          <p className="text-sm text-zinc-300 font-medium">Деплой</p>
          <p className="text-xs text-zinc-500 max-w-[280px]">
            Нажмите «Publish» в шапке, чтобы опубликовать приложение в облако и получить ссылку.
          </p>
        </div>
      </div>
    );
  }

  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(deployUrl)}&bgcolor=09090b&color=38bdf8`;

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="max-w-md mx-auto space-y-6">
        {/* Success header */}
        <div className="flex flex-col items-center gap-2">
          <div className="w-12 h-12 rounded-xl border border-emerald-400/20 bg-emerald-400/5 flex items-center justify-center">
            <Check size={22} className="text-emerald-400" />
          </div>
          <p className="text-sm font-semibold text-white">Приложение опубликовано</p>
        </div>

        {/* URL with copy */}
        <div className="rounded-xl border border-white/[0.08] bg-black/40 p-3 flex items-center gap-2">
          <code className="flex-1 text-sm text-sky-300 font-mono truncate">{deployUrl}</code>
          <button
            onClick={onCopy}
            className="p-2 rounded-lg hover:bg-white/10 transition-colors text-zinc-400 hover:text-sky-400 shrink-0"
          >
            {copied ? <Check size={16} className="text-sky-400" /> : <Copy size={16} />}
          </button>
        </div>

        {/* QR code */}
        <div className="flex flex-col items-center gap-2">
          <div className="rounded-xl border border-white/[0.08] bg-black/40 p-3">
            <img src={qrUrl} alt="QR code" width={180} height={180} className="rounded-lg" />
          </div>
          <p className="text-[11px] text-zinc-600 font-mono">Наведите камеру телефона</p>
        </div>

        {/* Actions */}
        <div className="space-y-2">
          <a
            href={deployUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-sky-400 text-black font-semibold text-sm hover:bg-sky-300 transition-colors"
          >
            <ExternalLink size={15} /> Открыть приложение
          </a>
          <button
            onClick={() => {
              const tg = window.Telegram?.WebApp;
              if (tg?.openTelegramLink) {
                tg.openTelegramLink(
                  `https://t.me/share/url?url=${encodeURIComponent(deployUrl)}&text=${encodeURIComponent('Моё Mini App из Syntax0')}`,
                );
              } else {
                window.open(
                  `https://t.me/share/url?url=${encodeURIComponent(deployUrl)}&text=${encodeURIComponent('Моё Mini App из Syntax0')}`,
                  '_blank',
                );
              }
            }}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-white/[0.08] bg-white/[0.03] hover:border-sky-400/30 text-sm font-medium text-zinc-200 transition-all"
          >
            <Share2 size={15} /> Поделиться в Telegram
          </button>
        </div>

        {/* BotFather guide */}
        <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Bot size={15} className="text-sky-400" />
            <p className="text-[13px] font-semibold text-white">Подключение к боту</p>
          </div>
          <div className="space-y-2.5">
            <GuideStep n={1}>
              Откройте <span className="text-sky-300 font-mono">@BotFather</span> в Telegram и
              отправьте команду <span className="font-mono text-zinc-300">/newbot</span> (или
              выберите существующего через <span className="font-mono text-zinc-300">/mybots</span>).
            </GuideStep>
            <GuideStep n={2}>
              Перейдите в <span className="font-mono text-zinc-300">Bot Settings → Menu Button →
              Configure menu button</span> и вставьте опубликованный URL.
            </GuideStep>
            <GuideStep n={3}>
              Для Web App кнопок используйте{' '}
              <span className="font-mono text-zinc-300">/newapp</span> в BotFather или
              <span className="font-mono text-zinc-300"> web_app</span> параметр в
              <span className="font-mono text-zinc-300"> inlineKeyboard</span>.
            </GuideStep>
          </div>
        </div>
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

function PromptBar({
  prompt,
  onPromptChange,
  onSubmit,
  onEnhance,
  isGenerating,
  isEnhancing,
  taRef,
}: {
  prompt: string;
  onPromptChange: (v: string) => void;
  onSubmit: () => void;
  onEnhance: () => void;
  isGenerating: boolean;
  isEnhancing: boolean;
  taRef: React.RefObject<HTMLTextAreaElement>;
}) {
  return (
    <div className="px-4 pb-4 pt-2">
      {/* Prompt input */}
      <div className="glass-strong rounded-2xl p-2 flex items-end gap-2 focus-within:border-sky-400/30 transition-colors">
        {/* Enhance button */}
        <button
          onClick={onEnhance}
          disabled={isGenerating || isEnhancing || !prompt.trim()}
          className="flex items-center justify-center w-9 h-9 rounded-xl border border-white/[0.08] text-zinc-400 hover:text-sky-300 hover:border-sky-400/30 disabled:opacity-30 transition-all shrink-0"
          title="Улучшить ТЗ"
        >
          {isEnhancing ? (
            <Loader2 size={15} className="spin" />
          ) : (
            <Sparkles size={15} />
          )}
        </button>

        <textarea
          ref={taRef}
          value={prompt}
          onChange={(e) => onPromptChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              onSubmit();
            }
          }}
          placeholder="Опишите мини-приложение..."
          rows={1}
          className="auto-expand flex-1 bg-transparent px-2 py-2 text-sm text-white placeholder:text-zinc-600 focus:outline-none resize-none max-h-[160px]"
        />
        <button
          onClick={onSubmit}
          disabled={isGenerating || !prompt.trim()}
          className="flex items-center justify-center w-9 h-9 rounded-xl bg-sky-400 text-black hover:bg-sky-300 disabled:opacity-30 disabled:cursor-not-allowed transition-all shrink-0"
        >
          {isGenerating ? (
            <Loader2 size={16} className="spin" />
          ) : (
            <ArrowUp size={18} strokeWidth={2.5} />
          )}
        </button>
      </div>
      {/* Enhance hint */}
      {prompt.trim() && !isGenerating && (
        <p className="mt-1.5 px-2 text-[10px] text-zinc-600 font-mono flex items-center gap-1">
          <Clock size={10} /> Enter — генерировать · ✨ — улучшить ТЗ
        </p>
      )}
    </div>
  );
}
