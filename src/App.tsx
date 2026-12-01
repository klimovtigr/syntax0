import { useState, useEffect, useRef, useCallback } from 'react';
import { Sparkles, Send, Eye, Globe, Code2, Rocket, X, Copy, Check, Wand2, Plus, Zap, ExternalLink, AlertCircle, Loader2, Layers } from 'lucide-react';
import { generateHtml, enhancePrompt } from './lib/openrouter';
import { generateSlug, publishApp } from './lib/supabase';
import { PublishedAppView } from './components/PublishedAppView';

interface Ver { id: string; num: number; prompt: string; html: string; time: string; url?: string; }
interface Msg { id: string; role: 'user' | 'assistant' | 'error'; text: string; verId?: string; }
const PROMOS: Record<string, number> = { SYNTAX0PRO: 20, WELCOME10: 10, LAUNCH5: 5 };

export function App() {
  const slug = new URLSearchParams(window.location.search).get('app');
  return slug ? <PublishedAppView slug={slug} /> : <Builder />;
}

function Builder() {
  const [vers, setVers] = useState<Ver[]>(() => JSON.parse(localStorage.getItem('s0_v') || '[]'));
  const [msgs, setMsgs] = useState<Msg[]>(() => JSON.parse(localStorage.getItem('s0_m') || '[]'));
  const [actId, setActId] = useState<string | null>(() => vers.at(-1)?.id || null);
  const [credits, setCredits] = useState<number>(() => Number(localStorage.getItem('s0_c') ?? 5));
  const [used, setUsed] = useState<string[]>(() => JSON.parse(localStorage.getItem('s0_p') || '[]'));
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [enhancing, setEnhancing] = useState(false);
  const [preview, setPreview] = useState(false);
  const [codeModal, setCodeModal] = useState(false);
  const [promoModal, setPromoModal] = useState(false);
  const [promoCode, setPromoCode] = useState('');
  const [promoMsg, setPromoMsg] = useState('');
  const [pubId, setPubId] = useState<string | null>(null);
  const [linkModal, setLinkModal] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [vh, setVh] = useState('100dvh');
  const endRef = useRef<HTMLDivElement | null>(null);

  const cur = vers.find((v) => v.id === actId) || vers.at(-1) || null;

  useEffect(() => {
    const sync = () => setVh(window.visualViewport ? `${window.visualViewport.height}px` : '100dvh');
    sync();
    window.visualViewport?.addEventListener('resize', sync);
    return () => window.visualViewport?.removeEventListener('resize', sync);
  }, []);

  useEffect(() => {
    localStorage.setItem('s0_v', JSON.stringify(vers));
    localStorage.setItem('s0_m', JSON.stringify(msgs));
    localStorage.setItem('s0_c', String(credits));
    localStorage.setItem('s0_p', JSON.stringify(used));
  }, [vers, msgs, credits, used]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, loading]);

  const onSend = useCallback(async (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = prompt.trim();
    if (!text || loading) return;
    if (credits <= 0) { setPromoModal(true); return; }
    setPrompt('');
    setMsgs((p) => [...p, { id: 'u' + Date.now(), role: 'user', text }]);
    setLoading(true);
    try {
      const html = await generateHtml({ prompt: text, previousHtml: cur?.html });
      const num = vers.length + 1;
      const v: Ver = { id: 'v' + Date.now(), num, prompt: text, html, time: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) };
      setVers((p) => [...p, v]);
      setActId(v.id);
      setCredits((c) => Math.max(0, c - 1));
      setMsgs((p) => [...p, { id: 'a' + Date.now(), role: 'assistant', verId: v.id, text: `Версия v${num} готова.` }]);
    } catch (err) {
      setMsgs((p) => [...p, { id: 'e' + Date.now(), role: 'error', text: err instanceof Error ? err.message : 'Ошибка' }]);
    } finally { setLoading(false); }
  }, [prompt, loading, credits, cur, vers.length]);

  const onPublish = async (v: Ver | null) => {
    if (!v || pubId) return;
    if (v.url) { setLinkModal(v.url); return; }
    setPubId(v.id);
    try {
      const slug = generateSlug();
      await publishApp(slug, v.prompt, v.html, 'syntax0_user');
      const url = `${window.location.origin}/?app=${slug}`;
      setVers((p) => p.map((x) => (x.id === v.id ? { ...x, url } : x)));
      setLinkModal(url);
    } catch (err) {
      setMsgs((p) => [...p, { id: 'pe' + Date.now(), role: 'error', text: err instanceof Error ? err.message : 'Ошибка публикации' }]);
    } finally { setPubId(null); }
  };

  const copy = (t: string) => { navigator.clipboard.writeText(t); setCopied(true); setTimeout(() => setCopied(false), 1500); };
  if (preview && cur) {
    return (
      <div className="fixed inset-0 z-50 bg-[#09090B] flex flex-col">
        <div className="shrink-0 h-14 px-3 bg-zinc-950 border-b border-white/10 flex items-center justify-between gap-2">
          <button onClick={() => setPreview(false)} className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-zinc-900 border border-white/10 text-xs"><X size={14} /><span>Закрыть</span></button>
          <div className="flex items-center gap-1.5">
            <button onClick={() => setCodeModal(true)} className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-zinc-900 border border-white/10 text-xs"><Code2 size={14} className="text-sky-400" /><span>Код</span></button>
            <button onClick={() => onPublish(cur)} className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-zinc-900 border border-white/10 text-xs"><Globe size={14} className="text-emerald-400" /><span>Опубликовать</span></button>
            <button onClick={() => onPublish(cur)} className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-sky-500 text-zinc-950 text-xs font-bold"><Rocket size={14} /><span>Deploy</span></button>
          </div>
        </div>
        <iframe srcDoc={cur.html} title="preview" className="flex-1 w-full border-0" sandbox="allow-scripts allow-same-origin allow-forms" />
        {codeModal && (
          <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
            <div className="w-full max-w-2xl max-h-[85vh] rounded-2xl bg-zinc-950 border border-white/10 flex flex-col">
              <div className="px-4 py-3 border-b border-white/10 flex justify-between"><span className="font-mono text-xs">v{cur.num}</span><div className="flex gap-2"><button onClick={() => copy(cur.html)} className="px-3 py-1 rounded-lg bg-zinc-900 text-xs">{copied ? 'Скопировано' : 'Копировать'}</button><button onClick={() => setCodeModal(false)}><X size={16} /></button></div></div>
              <pre className="flex-1 overflow-auto p-4 text-[11px] font-mono text-zinc-300 select-text">{cur.html}</pre>
            </div>
          </div>
        )}
        {linkModal && <LinkBox url={linkModal} copied={copied} onCopy={() => copy(linkModal)} onClose={() => setLinkModal(null)} />}
      </div>
    );
  }

  return (
    <div style={{ height: vh }} className="w-full bg-[#09090B] text-zinc-100 flex flex-col overflow-hidden">
      <header className="shrink-0 h-14 px-4 border-b border-white/10 bg-zinc-950 flex items-center justify-between">
        <div className="flex items-center gap-2 font-bold text-sm"><span className="w-7 h-7 rounded-lg bg-sky-500 text-zinc-950 flex items-center justify-center font-black">S0</span><span>Syntax0</span></div>
        <div className="flex items-center gap-2">
          {vers.length > 0 && <button onClick={() => { setVers([]); setMsgs([]); setActId(null); }} className="px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-white/10 text-xs flex items-center gap-1"><Plus size={14} /><span>Новый</span></button>}
          <button onClick={() => { setPromoMsg(''); setPromoModal(true); }} className="px-3 py-1.5 rounded-xl bg-zinc-900 border border-white/10 text-xs flex items-center gap-1"><Zap size={13} className="text-amber-400 fill-amber-400" /><span className="font-mono">{credits}</span></button>
        </div>
      </header>
      {vers.length > 0 && (
        <div className="shrink-0 px-4 py-2 bg-zinc-950/70 border-b border-white/5 flex items-center justify-between gap-2 overflow-x-auto">
          <div className="flex items-center gap-1.5"><Layers size={13} className="text-zinc-500" />{vers.map((v) => <button key={v.id} onClick={() => setActId(v.id)} className={`px-2.5 py-1 rounded-lg font-mono text-xs ${cur?.id === v.id ? 'bg-sky-500 text-zinc-950 font-bold' : 'bg-zinc-900 text-zinc-400'}`}>v{v.num}</button>)}</div>
          {cur && <button onClick={() => setPreview(true)} className="px-2.5 py-1 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-400 text-xs flex items-center gap-1"><Eye size={13} /><span>Превью v{cur.num}</span></button>}
        </div>
      )}
      <main className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-3">
        {msgs.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto"><Sparkles size={24} className="text-sky-400 mb-2" /><h1 className="text-lg font-bold mb-1">Что соберём сегодня?</h1><p className="text-xs text-zinc-400">Опиши идею — создам Mini App с версиями и публикацией по ссылке.</p></div>
        ) : (
          <div className="max-w-2xl mx-auto space-y-3">
            {msgs.map((m) => {
              const v = m.verId ? vers.find((x) => x.id === m.verId) || null : null;
              if (m.role === 'user') return <div key={m.id} className="flex justify-end"><div className="max-w-[85%] rounded-2xl px-4 py-2 bg-sky-500 text-zinc-950 text-sm font-medium">{m.text}</div></div>;
              if (m.role === 'error') return <div key={m.id} className="rounded-2xl p-3 bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex gap-2"><AlertCircle size={15} /><span>{m.text}</span></div>;
              return (
                <div key={m.id} className="rounded-2xl p-4 bg-zinc-900 border border-white/10 space-y-3">
                  <div className="flex justify-between text-xs"><span className="text-emerald-400 font-semibold">{v ? `Готово • v${v.num}` : 'Syntax0'}</span><span className="text-zinc-500 font-mono">{v?.time}</span></div>
                  <p className="text-xs text-zinc-300">{m.text}</p>
                  {v && <div className="flex gap-2"><button onClick={() => { setActId(v.id); setPreview(true); }} className="flex-1 py-2.5 px-3 rounded-xl bg-sky-500 text-zinc-950 text-xs font-bold flex items-center justify-center gap-1.5"><Eye size={14} /><span>Открыть превью</span></button><button onClick={() => onPublish(v)} disabled={pubId === v.id} className="flex-1 py-2.5 px-3 rounded-xl bg-zinc-800 border border-white/10 text-xs font-semibold flex items-center justify-center gap-1.5"><Globe size={14} className="text-emerald-400" /><span>{v.url ? 'Ссылка' : 'Опубликовать'}</span></button></div>}
                </div>
              );
            })}
            {loading && <div className="rounded-2xl p-4 bg-zinc-900 border border-sky-500/30 flex items-center gap-3 text-xs"><Loader2 size={16} className="animate-spin text-sky-400" /><span>Генерирую...</span></div>}
            <div ref={endRef} />
          </div>
        )}
      </main>
      <footer className="shrink-0 px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-zinc-950 border-t border-white/10">
        <form onSubmit={onSend} className="max-w-2xl mx-auto flex items-end gap-2 bg-zinc-900 border border-white/10 rounded-2xl p-2">
          <textarea rows={1} value={prompt} onChange={(e) => setPrompt(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); onSend(); } }} placeholder={vers.length ? `Правки для v${vers.length}...` : 'Опиши приложение...'} className="flex-1 bg-transparent text-sm text-zinc-100 placeholder-zinc-500 resize-none outline-none px-2 py-1.5 max-h-28" />
          <button type="button" onClick={async () => { if (!prompt.trim() || enhancing) return; setEnhancing(true); try { setPrompt(await enhancePrompt(prompt.trim())); } finally { setEnhancing(false); } }} className="p-2 rounded-xl bg-zinc-800 text-zinc-300"><Wand2 size={16} /></button>
          <button type="submit" disabled={!prompt.trim() || loading} className="p-2 rounded-xl bg-sky-500 text-zinc-950 disabled:opacity-40"><Send size={16} /></button>
        </form>
      </footer>
      {promoModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-zinc-950 border border-white/10 p-5 space-y-3">
            <div className="flex justify-between font-bold text-sm"><span>Генераций: {credits}</span><button onClick={() => setPromoModal(false)}><X size={16} /></button></div>
            <div className="flex gap-2">
              <input value={promoCode} onChange={(e) => setPromoCode(e.target.value)} placeholder="Введи промокод..." className="flex-1 px-3 py-2 rounded-xl bg-zinc-900 border border-white/10 text-xs font-mono uppercase outline-none" />
              <button onClick={() => { const c = promoCode.trim().toUpperCase(); if (!c || used.includes(c) || !PROMOS[c]) { setPromoMsg('Неверный код'); return; } setCredits((n) => n + PROMOS[c]); setUsed((p) => [...p, c]); setPromoMsg(`+${PROMOS[c]} генераций!`); setPromoCode(''); }} className="px-4 py-2 rounded-xl bg-sky-500 text-zinc-950 text-xs font-bold">OK</button>
            </div>
            {promoMsg && <p className="text-xs text-sky-400">{promoMsg}</p>}
          </div>
        </div>
      )}
      {linkModal && <LinkBox url={linkModal} copied={copied} onCopy={() => copy(linkModal)} onClose={() => setLinkModal(null)} />}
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
