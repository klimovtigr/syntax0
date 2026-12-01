import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Sparkles, Send, Play, Globe, Code2, X, Copy, Check,
  ExternalLink, Rocket, Zap, User, Ticket, Star, Plus, FolderOpen
} from 'lucide-react';
import { generateHtml, enhancePrompt } from './lib/openrouter';
import { generateSlug, publishApp } from './lib/supabase';
import { PublishedAppView } from './components/PublishedAppView';

interface Version { id: number; prompt: string; html: string; }
interface ChatItem { role: 'user' | 'assistant'; text: string; versionId?: number; }
interface Project { id: string; title: string; updatedAt: string; messages: ChatItem[]; versions: Version[]; }

function getTgUser() {
  try {
    const tg = (window as unknown as {
      Telegram?: {
        WebApp?: {
          initDataUnsafe?: { user?: { username?: string; first_name?: string } };
          ready?: () => void;
          expand?: () => void;
        };
      };
    }).Telegram?.WebApp;
    tg?.ready?.();
    tg?.expand?.();
    const u = tg?.initDataUnsafe?.user;
    if (u?.username) return `@${u.username}`;
    if (u?.first_name) return u.first_name;
  } catch { /* ignore */ }
  return '@user_demo';
}

export function App() {
  const slug = new URLSearchParams(window.location.search).get('app');
  if (slug) return <PublishedAppView slug={slug} />;

  const [tgUser, setTgUser] = useState('@user_demo');
  const [credits, setCredits] = useState<number>(() => {
    const saved = localStorage.getItem('s0_credits');
    return saved !== null ? Number(saved) : 2;
  });

  const [projects, setProjects] = useState<Project[]>(() => {
    try { return JSON.parse(localStorage.getItem('s0_projects') || '[]'); } catch { return []; }
  });
  const [projectId, setProjectId] = useState<string>(() => 'p-' + Date.now());
  const [projectsOpen, setProjectsOpen] = useState(false);

  const [payOpen, setPayOpen] = useState(false);
  const [promo, setPromo] = useState('');
  const [promoMsg, setPromoMsg] = useState('');
  const [prompt, setPrompt] = useState('');
  const [messages, setMessages] = useState<ChatItem[]>([]);
  const [versions, setVersions] = useState<Version[]>([]);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [enhancing, setEnhancing] = useState(false);
  const [error, setError] = useState('');
  const [previewMode, setPreviewMode] = useState(false);
  const [codeOpen, setCodeOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishedUrl, setPublishedUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const activeVersion = versions.find((v) => v.id === activeId) || null;

  useEffect(() => { setTgUser(getTgUser()); }, []);
  useEffect(() => { localStorage.setItem('s0_credits', String(credits)); }, [credits]);
  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, loading]);

  useEffect(() => {
    if (versions.length === 0 && messages.length === 0) return;
    setProjects((prev) => {
      const title = (versions[0]?.prompt || messages[0]?.text || 'Новый проект').slice(0, 36);
      const updated: Project = {
        id: projectId,
        title,
        updatedAt: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
        messages,
        versions,
      };
      const exists = prev.some((p) => p.id === projectId);
      const next = exists ? prev.map((p) => (p.id === projectId ? updated : p)) : [updated, ...prev];
      try { localStorage.setItem('s0_projects', JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }, [projectId, messages, versions]);

  const startNewProject = () => {
    if (loading) return;
    setProjectId('p-' + Date.now());
    setMessages([]);
    setVersions([]);
    setActiveId(null);
    setPrompt('');
    setError('');
    setPreviewMode(false);
    setProjectsOpen(false);
  };

  const openProject = (p: Project) => {
    if (loading) return;
    setProjectId(p.id);
    setMessages(p.messages);
    setVersions(p.versions);
    setActiveId(p.versions.at(-1)?.id || null);
    setError('');
    setPreviewMode(false);
    setProjectsOpen(false);
  };
  const handleEnhance = async () => {
    if (!prompt.trim() || enhancing || loading) return;
    setEnhancing(true);
    try { setPrompt(await enhancePrompt(prompt.trim())); } catch { /* keep */ } finally { setEnhancing(false); }
  };

  const handleSend = useCallback(async () => {
    const text = prompt.trim();
    if (!text || loading) return;
    if (credits <= 0) { setPayOpen(true); return; }
    setPrompt('');
    setError('');
    setMessages((prev) => [...prev, { role: 'user', text }]);
    setLoading(true);
    try {
      const html = await generateHtml({ prompt: text, previousHtml: activeVersion?.html });
      const nextId = versions.length + 1;
      setVersions((prev) => [...prev, { id: nextId, prompt: text, html }]);
      setActiveId(nextId);
      setCredits((c) => Math.max(0, c - 1));
      setMessages((prev) => [...prev, { role: 'assistant', text: `Версия v${nextId} готова`, versionId: nextId }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка генерации');
    } finally { setLoading(false); }
  }, [prompt, loading, credits, activeVersion, versions.length]);

  const handlePublish = async (htmlToPublish?: string) => {
    const code = htmlToPublish || activeVersion?.html;
    if (!code || publishing) return;
    setPublishing(true);
    setError('');
    try {
      const slug = generateSlug();
      await publishApp(slug, activeVersion?.prompt || 'Syntax0 App', code, tgUser);
      setPublishedUrl(`${window.location.origin}/?app=${slug}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка публикации');
    } finally { setPublishing(false); }
  };

  const handleApplyPromo = () => {
    const code = promo.trim().toUpperCase();
    if (!code) return;
    if (localStorage.getItem(`s0_promo_${code}`)) { setPromoMsg('Этот промокод уже активирован'); return; }
    if (code === 'SYNTAX0PRO') {
      localStorage.setItem(`s0_promo_${code}`, '1');
      setCredits((c) => c + 20);
      setPromo('');
      setPromoMsg('+20 генераций начислено!');
    } else { setPromoMsg('Неверный промокод'); }
  };

  const copyText = (val: string) => {
    navigator.clipboard.writeText(val);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (previewMode && activeVersion) {
    return (
      <div className="fixed inset-0 z-50 bg-[#09090B] flex flex-col">
        <div className="shrink-0 h-12 px-3 bg-zinc-950 border-b border-white/10 flex items-center justify-between gap-2">
          <button onClick={() => setPreviewMode(false)} className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 text-xs font-medium text-zinc-200 flex items-center gap-1.5">
            <X size={14} /><span>Закрыть</span>
          </button>
          <div className="flex items-center gap-1.5">
            <button onClick={() => setCodeOpen(true)} className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/10 text-xs text-zinc-300 flex items-center gap-1">
              <Code2 size={14} /><span>Код</span>
            </button>
            <button onClick={() => handlePublish(activeVersion.html)} disabled={publishing} className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/10 text-xs text-zinc-200 flex items-center gap-1">
              <Globe size={14} /><span>{publishing ? '...' : 'Опубликовать'}</span>
            </button>
            <button onClick={() => handlePublish(activeVersion.html)} disabled={publishing} className="px-3 py-1.5 rounded-lg bg-sky-500 text-zinc-950 text-xs font-bold flex items-center gap-1">
              <Rocket size={14} /><span>Deploy</span>
            </button>
          </div>
        </div>
        <iframe srcDoc={activeVersion.html} title="preview" className="flex-1 w-full border-0" sandbox="allow-scripts allow-same-origin allow-forms" />
        {codeOpen && (
          <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
            <div className="w-full max-w-2xl max-h-[80vh] rounded-2xl bg-zinc-950 border border-white/10 flex flex-col">
              <div className="p-3 border-b border-white/10 flex items-center justify-between">
                <span className="text-xs font-mono text-zinc-400">HTML код (v{activeVersion.id})</span>
                <div className="flex gap-2">
                  <button onClick={() => copyText(activeVersion.html)} className="px-2.5 py-1 rounded-lg bg-sky-500 text-zinc-950 text-xs font-bold">{copied ? 'Скопировано' : 'Копировать'}</button>
                  <button onClick={() => setCodeOpen(false)} className="p-1 text-zinc-400"><X size={16} /></button>
                </div>
              </div>
              <pre className="p-3 text-xs font-mono text-zinc-300 overflow-auto">{activeVersion.html}</pre>
            </div>
          </div>
        )}
        {publishedUrl && <LinkBox url={publishedUrl} copied={copied} onCopy={() => copyText(publishedUrl)} onClose={() => setPublishedUrl('')} />}
      </div>
    );
  }

  return (
    <div className="h-[100dvh] bg-[#09090B] text-zinc-100 flex flex-col overflow-hidden">
      <header className="shrink-0 h-13 px-3 border-b border-white/10 bg-zinc-950/90 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <div className="w-7 h-7 shrink-0 rounded-lg bg-sky-500/20 border border-sky-400/40 flex items-center justify-center font-bold text-xs text-sky-400">S0</div>
          <button onClick={startNewProject} className="shrink-0 px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-xs font-semibold text-sky-400 flex items-center gap-1">
            <Plus size={13} /><span>Новый проект</span>
          </button>
          {projects.length > 0 && (
            <button onClick={() => setProjectsOpen(true)} className="shrink-0 px-2 py-1 rounded-lg bg-zinc-900 border border-white/10 text-xs text-zinc-300 flex items-center gap-1">
              <FolderOpen size={13} /><span className="font-mono">{projects.length}</span>
            </button>
          )}
          {versions.length > 0 && (
            <div className="flex items-center gap-1 ml-1">
              {versions.map((v) => (
                <button key={v.id} onClick={() => setActiveId(v.id)} className={`px-2 py-0.5 rounded text-[11px] font-mono ${v.id === activeId ? 'bg-sky-500 text-zinc-950 font-bold' : 'bg-zinc-900 text-zinc-400 border border-white/10'}`}>
                  v{v.id}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="shrink-0 flex items-center gap-1.5">
          <div className="hidden sm:flex px-2.5 py-1 rounded-full bg-zinc-900 border border-white/10 text-[11px] font-mono text-zinc-300 items-center gap-1">
            <User size={12} className="text-sky-400" /><span>{tgUser}</span>
          </div>
          <button onClick={() => { setPromoMsg(''); setPayOpen(true); }} className="px-2.5 py-1 rounded-full bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-xs font-mono text-zinc-200 flex items-center gap-1">
            <Zap size={13} className="text-sky-400" /><span>{credits}</span>
          </button>
        </div>
      </header>
      <main className="flex-1 min-h-0 overflow-y-auto px-4 py-4">
        <div className="max-w-xl mx-auto space-y-3">
          {messages.length === 0 && (
            <div className="pt-16 text-center space-y-2">
              <Sparkles className="mx-auto text-sky-400" size={28} />
              <h1 className="text-lg font-bold">Новый проект</h1>
              <p className="text-xs text-zinc-400">Опиши идею — создам Mini App с версиями и публикацией по ссылке.</p>
            </div>
          )}
          {messages.map((m, idx) => (
            <div key={idx} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
              {m.role === 'user' ? (
                <div className="max-w-[85%] px-3.5 py-2.5 rounded-2xl bg-sky-500/15 border border-sky-400/30 text-sm text-zinc-100">{m.text}</div>
              ) : (
                <div className="w-full max-w-sm rounded-2xl bg-zinc-900/90 border border-white/10 p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono text-sky-400">Сборка v{m.versionId}</span>
                    <span className="text-[11px] text-zinc-500">Готово к запуску</span>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => { if (m.versionId) setActiveId(m.versionId); setPreviewMode(true); }} className="flex-1 py-2 rounded-xl bg-sky-500 text-zinc-950 font-bold text-xs flex items-center justify-center gap-1.5">
                      <Play size={14} /><span>Открыть превью</span>
                    </button>
                    <button onClick={() => handlePublish(versions.find((v) => v.id === m.versionId)?.html)} disabled={publishing} className="flex-1 py-2 rounded-xl bg-zinc-800 border border-white/10 text-zinc-100 font-semibold text-xs flex items-center justify-center gap-1.5">
                      <Globe size={14} /><span>{publishing ? '...' : 'Опубликовать'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-xs font-mono text-sky-400 py-2">
              <div className="w-4 h-4 border-2 border-sky-400 border-t-transparent rounded-full animate-spin" />
              <span>Генерирую интерфейс...</span>
            </div>
          )}
          {error && <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 font-mono">{error}</div>}
          <div ref={chatEndRef} />
        </div>
      </main>

      <footer className="shrink-0 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] border-t border-white/10 bg-zinc-950">
        <div className="max-w-xl mx-auto flex items-end gap-2 bg-zinc-900 border border-white/10 rounded-2xl p-2">
          <textarea
            rows={1} value={prompt} onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
            placeholder={activeVersion ? `Что доработать в v${activeVersion.id}?` : 'Опиши идею Mini App...'}
            className="flex-1 bg-transparent resize-none text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none px-2 py-1.5 max-h-28"
          />
          <button onClick={handleEnhance} disabled={!prompt.trim() || enhancing || loading} className="p-2 rounded-xl bg-zinc-800 text-sky-400 disabled:opacity-40"><Sparkles size={16} /></button>
          <button onClick={handleSend} disabled={!prompt.trim() || loading} className="p-2 rounded-xl bg-sky-500 text-zinc-950 font-bold disabled:opacity-40"><Send size={16} /></button>
        </div>
      </footer>

      {projectsOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-zinc-950 border border-white/10 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm">Мои проекты ({projects.length})</span>
              <button onClick={() => setProjectsOpen(false)} className="text-zinc-400"><X size={16} /></button>
            </div>
            <div className="max-h-72 overflow-y-auto space-y-2">
              {projects.map((p) => (
                <button key={p.id} onClick={() => openProject(p)} className={`w-full p-3 rounded-xl border text-left flex items-center justify-between text-xs ${p.id === projectId ? 'bg-sky-500/15 border-sky-400/40' : 'bg-zinc-900 border-white/10 hover:bg-zinc-800'}`}>
                  <span className="font-medium text-zinc-100 truncate pr-2">{p.title}</span>
                  <span className="font-mono text-[11px] text-zinc-400 shrink-0">v{p.versions.length} • {p.updatedAt}</span>
                </button>
              ))}
            </div>
            <button onClick={startNewProject} className="w-full py-2.5 rounded-xl bg-sky-500 text-zinc-950 text-xs font-bold flex items-center justify-center gap-1.5">
              <Plus size={14} /><span>Создать новый проект</span>
            </button>
          </div>
        </div>
      )}

      {payOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-zinc-950 border border-white/10 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-sm"><Zap size={16} className="text-sky-400" /><span>Баланс: {credits} генераций</span></div>
              <button onClick={() => setPayOpen(false)} className="text-zinc-400"><X size={16} /></button>
            </div>
            <div className="space-y-2">
              <a href="https://t.me" target="_blank" rel="noopener noreferrer" className="w-full p-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 flex items-center justify-between text-xs">
                <span className="font-semibold text-zinc-100">Пакет 15 генераций</span>
                <span className="px-2.5 py-1 rounded-lg bg-sky-500/20 text-sky-400 font-mono font-bold flex items-center gap-1"><Star size={12} /> 150 Stars / 290 ₽</span>
              </a>
              <a href="https://t.me" target="_blank" rel="noopener noreferrer" className="w-full p-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-sky-500/30 flex items-center justify-between text-xs">
                <span className="font-semibold text-zinc-100">Пакет 50 генераций</span>
                <span className="px-2.5 py-1 rounded-lg bg-sky-500 text-zinc-950 font-mono font-bold flex items-center gap-1"><Star size={12} /> 450 Stars / 790 ₽</span>
              </a>
            </div>
            <div className="space-y-2">
              <label className="text-xs text-zinc-400 flex items-center gap-1.5"><Ticket size={13} className="text-sky-400" /><span>Активировать промокод</span></label>
              <div className="flex gap-2">
                <input value={promo} onChange={(e) => setPromo(e.target.value)} placeholder="Введите код..." className="flex-1 px-3 py-2 rounded-xl bg-zinc-900 border border-white/10 text-xs font-mono text-zinc-100 focus:outline-none" />
                <button onClick={handleApplyPromo} className="px-3 py-2 rounded-xl bg-sky-500 text-zinc-950 text-xs font-bold">ОК</button>
              </div>
              {promoMsg && <p className="text-[11px] font-mono text-sky-400">{promoMsg}</p>}
            </div>
          </div>
        </div>
      )}

      {publishedUrl && <LinkBox url={publishedUrl} copied={copied} onCopy={() => copyText(publishedUrl)} onClose={() => setPublishedUrl('')} />}
    </div>
  );
}

function LinkBox({ url, copied, onCopy, onClose }: { url: string; copied: boolean; onCopy: () => void; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-zinc-950 border border-white/10 p-5 space-y-3">
        <div className="flex justify-between font-bold text-sm text-emerald-400"><span>Ссылка готова</span><button onClick={onClose}><X size={16} /></button></div>
        <div className="p-3 rounded-xl bg-zinc-900 border border-white/10 font-mono text-xs text-sky-400 break-all select-text">{url}</div>
        <div className="flex gap-2">
          <button onClick={onCopy} className="flex-1 py-2 rounded-xl bg-zinc-900 border border-white/10 text-xs font-semibold flex items-center justify-center gap-1">{copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}<span>{copied ? 'Скопировано' : 'Копировать'}</span></button>
          <a href={url} target="_blank" rel="noopener noreferrer" className="flex-1 py-2 rounded-xl bg-sky-500 text-zinc-950 text-xs font-bold flex items-center justify-center gap-1"><ExternalLink size={14} /><span>Открыть</span></a>
        </div>
      </div>
    </div>
  );
}

export default App;
