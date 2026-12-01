import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Sparkles, Send, Play, Globe, Code2, X, Copy, Check,
  ExternalLink, Rocket, Zap, User, Ticket, Star
} from 'lucide-react';
import { generateHtml, enhancePrompt } from './lib/openrouter';
import { generateSlug, publishApp } from './lib/supabase';
import { PublishedAppView } from './components/PublishedAppView';

interface Version {
  id: number;
  prompt: string;
  html: string;
}

interface ChatItem {
  role: 'user' | 'assistant';
  text: string;
  versionId?: number;
}

function getTgUser() {
  try {
    const tg = (window as unknown as { Telegram?: { WebApp?: { initDataUnsafe?: { user?: { username?: string; first_name?: string; id?: number } }; ready?: () => void; expand?: () => void } } }).Telegram?.WebApp;
    tg?.ready?.();
    tg?.expand?.();
    const u = tg?.initDataUnsafe?.user;
    if (u?.username) return `@${u.username}`;
    if (u?.first_name) return u.first_name;
  } catch {
    // ignore
  }
  return '@user_demo';
}

export function App() {
  const params = new URLSearchParams(window.location.search);
  const appSlug = params.get('app');
  if (appSlug) return <PublishedAppView slug={appSlug} />;

  const [tgUser, setTgUser] = useState('@user_demo');
  const [credits, setCredits] = useState<number>(() => {
    const saved = localStorage.getItem('s0_credits');
    return saved !== null ? Number(saved) : 2;
  });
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

  useEffect(() => {
    setTgUser(getTgUser());
  }, []);

  useEffect(() => {
    localStorage.setItem('s0_credits', String(credits));
  }, [credits]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleEnhance = async () => {
    if (!prompt.trim() || enhancing || loading) return;
    setEnhancing(true);
    try {
      const better = await enhancePrompt(prompt.trim());
      setPrompt(better);
    } catch {
      // keep original
    } finally {
      setEnhancing(false);
    }
  };

  const handleSend = useCallback(async () => {
    const text = prompt.trim();
    if (!text || loading) return;
    if (credits <= 0) {
      setPayOpen(true);
      return;
    }

    setPrompt('');
    setError('');
    setMessages((prev) => [...prev, { role: 'user', text }]);
    setLoading(true);

    try {
      const html = await generateHtml({
        prompt: text,
        previousHtml: activeVersion?.html,
      });
      const nextId = versions.length + 1;
      const newVer: Version = { id: nextId, prompt: text, html };
      setVersions((prev) => [...prev, newVer]);
      setActiveId(nextId);
      setCredits((c) => Math.max(0, c - 1));
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: `Версия v${nextId} готова`, versionId: nextId },
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка генерации');
    } finally {
      setLoading(false);
    }
  }, [prompt, loading, credits, activeVersion, versions.length]);

  const handlePublish = async (htmlToPublish?: string) => {
    const code = htmlToPublish || activeVersion?.html;
    if (!code || publishing) return;
    setPublishing(true);
    setError('');
    try {
      const slug = generateSlug();
      await publishApp(slug, activeVersion?.prompt || 'Syntax0 App', code, tgUser);
      const url = `${window.location.origin}/?app=${slug}`;
      setPublishedUrl(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка публикации');
    } finally {
      setPublishing(false);
    }
  };

  const handleApplyPromo = () => {
    const code = promo.trim().toUpperCase();
    if (!code) return;
    if (localStorage.getItem(`s0_promo_${code}`)) {
      setPromoMsg('Этот промокод уже активирован');
      return;
    }
    if (code === 'SYNTAX0PRO') {
      localStorage.setItem(`s0_promo_${code}`, '1');
      setCredits((c) => c + 20);
      setPromo('');
      setPromoMsg('+20 генераций начислено!');
    } else {
      setPromoMsg('Неверный промокод');
    }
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
          <button
            onClick={() => setPreviewMode(false)}
            className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 text-xs font-medium text-zinc-200 flex items-center gap-1.5"
          >
            <X size={14} />
            <span>Закрыть</span>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setCodeOpen(true)}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/10 text-xs text-zinc-300 flex items-center gap-1"
            >
              <Code2 size={14} />
              <span>Код</span>
            </button>
            <button
              onClick={() => handlePublish(activeVersion.html)}
              disabled={publishing}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/10 text-xs text-zinc-200 flex items-center gap-1"
            >
              <Globe size={14} />
              <span>{publishing ? '...' : 'Опубликовать'}</span>
            </button>
            <button
              onClick={() => handlePublish(activeVersion.html)}
              disabled={publishing}
              className="px-3 py-1.5 rounded-lg bg-sky-500 text-zinc-950 text-xs font-bold flex items-center gap-1"
            >
              <Rocket size={14} />
              <span>Deploy</span>
            </button>
          </div>
        </div>

        <iframe
          srcDoc={activeVersion.html}
          title="preview"
          className="flex-1 w-full border-0"
          sandbox="allow-scripts allow-same-origin allow-forms"
        />

        {codeOpen && (
          <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
            <div className="w-full max-w-2xl max-h-[80vh] rounded-2xl bg-zinc-950 border border-white/10 flex flex-col">
              <div className="p-3 border-b border-white/10 flex items-center justify-between">
                <span className="text-xs font-mono text-zinc-400">HTML код (v{activeVersion.id})</span>
                <div className="flex gap-2">
                  <button
                    onClick={() => copyText(activeVersion.html)}
                    className="px-2.5 py-1 rounded-lg bg-sky-500 text-zinc-950 text-xs font-bold"
                  >
                    {copied ? 'Скопировано' : 'Копировать'}
                  </button>
                  <button onClick={() => setCodeOpen(false)} className="p-1 text-zinc-400">
                    <X size={16} />
                  </button>
                </div>
              </div>
              <pre className="p-3 text-xs font-mono text-zinc-300 overflow-auto">{activeVersion.html}</pre>
            </div>
          </div>
        )}

        {publishedUrl && (
          <LinkBox
            url={publishedUrl}
            copied={copied}
            onCopy={() => copyText(publishedUrl)}
            onClose={() => setPublishedUrl('')}
          />
        )}
      </div>
    );
  }

  return (
    <div className="h-[100dvh] bg-[#09090B] text-zinc-100 flex flex-col overflow-hidden">
      <header className="shrink-0 h-13 px-4 border-b border-white/10 bg-zinc-950/90 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-sky-500/20 border border-sky-400/40 flex items-center justify-center font-bold text-xs text-sky-400">
            S0
          </div>
          <span className="font-bold text-sm tracking-tight">Syntax0</span>
          {versions.length > 0 && (
            <div className="flex items-center gap-1 ml-1">
              {versions.map((v) => (
                <button
                  key={v.id}
                  onClick={() => setActiveId(v.id)}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono ${
                    v.id === activeId
                      ? 'bg-sky-500 text-zinc-950 font-bold'
                      : 'bg-zinc-900 text-zinc-400 border border-white/10'
                  }`}
                >
                  v{v.id}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="px-2.5 py-1 rounded-full bg-zinc-900 border border-white/10 text-[11px] font-mono text-zinc-300 flex items-center gap-1">
            <User size={12} className="text-sky-400" />
            <span>{tgUser}</span>
          </div>
          <button
            onClick={() => {
              setPromoMsg('');
              setPayOpen(true);
            }}
className="px-2.5 py-1 rounded-full bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-xs font-mono text-zinc-200 flex items-center gap-1"
title="Пополнить генерации"
>

{credits}


{messages.length === 0 && (


Что соберём сегодня?
Опиши идею — создам Mini App с версиями и публикацией по ссылке.
)}
{messages.map((m, idx) => (
<div key={idx} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
{m.role === 'user' ? (

{m.text}

) : (


Сборка v{m.versionId}
Готово к запуску


<button
onClick={() => {
if (m.versionId) setActiveId(m.versionId);
setPreviewMode(true);
}}
className="flex-1 py-2 rounded-xl bg-sky-500 text-zinc-950 font-bold text-xs flex items-center justify-center gap-1.5"
>

Открыть превью

<button
onClick={() => {
const ver = versions.find((v) => v.id === m.versionId);
handlePublish(ver?.html);
}}
disabled={publishing}
className="flex-1 py-2 rounded-xl bg-zinc-800 border border-white/10 text-zinc-100 font-semibold text-xs flex items-center justify-center gap-1.5"
>

{publishing ? '...' : 'Опубликовать'}



)}

))}
{loading && (


Генерирую интерфейс...

)}
{error && (

{error}

)}
<textarea
rows={1}
value={prompt}
onChange={(e) => setPrompt(e.target.value)}
onKeyDown={(e) => {
if (e.key === 'Enter' && !e.shiftKey) {
e.preventDefault();
handleSend();
}
}}
placeholder={
activeVersion
? Что доработать в v${activeVersion.id}?
: 'Опиши идею Mini App...'
}
className="flex-1 bg-transparent resize-none text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none px-2 py-1.5 max-h-28"
/>
<button
onClick={handleEnhance}
disabled={!prompt.trim() || enhancing || loading}
title="Улучшить ТЗ"
className="p-2 rounded-xl bg-zinc-800 text-sky-400 disabled:opacity-40"
>


<button
onClick={handleSend}
disabled={!prompt.trim() || loading}
className="p-2 rounded-xl bg-sky-500 text-zinc-950 font-bold disabled:opacity-40"
>



{payOpen && (





Баланс: {credits} генераций

<button onClick={() => setPayOpen(false)} className="text-zinc-400">


Пакет 15 генераций

 150 Stars / 290 ₽



Пакет 50 генераций

 450 Stars / 790 ₽


<input
value={promo}
onChange={(e) => setPromo(e.target.value)}
placeholder="Введите код..."
className="flex-1 px-3 py-2 rounded-xl bg-zinc-900 border border-white/10 text-xs font-mono text-zinc-100 focus:outline-none"
/>

ОК


{promoMsg && {promoMsg}}



)}
{publishedUrl && (
<LinkBox
url={publishedUrl}
copied={copied}
onCopy={() => copyText(publishedUrl)}
onClose={() => setPublishedUrl('')}
/>
)}

);
}
function LinkBox({ url, copied, onCopy, onClose }: { url: string; copied: boolean; onCopy: () => void; onClose: () => void }) {
return (



Ссылка готова



{url}



{copied ?  : }
{copied ? 'Скопировано' : 'Копировать'}



Открыть




);
}
export default App;
