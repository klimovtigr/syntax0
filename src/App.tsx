import React, { useEffect, useMemo, useRef, useState } from 'react';
import { enhancePrompt, generateHtml } from './lib/openrouter';

interface VersionItem {
  id: string;
  label: string;
  html: string;
  prompt: string;
  tier: 'std' | 'pro';
}

interface ChatMsg {
  role: 'user' | 'assistant' | 'error';
  text: string;
}

interface ProjectItem {
  id: string;
  title: string;
  updatedAt: number;
  messages: ChatMsg[];
  versions: VersionItem[];
  activeVersionId: string | null;
  publishedUrl: string | null;
}

interface UserProfile {
  account_key: string;
  std_credits: number;
  pro_credits: number;
}

export function App() {
  const [tgUser, setTgUser] = useState<{ id: number; username?: string; first_name?: string } | null>(null);
  const [savedEmail, setSavedEmail] = useState<string>(() => localStorage.getItem('s0_email') || '');
  const [emailInput, setEmailInput] = useState('');
  const [linkSent, setLinkSent] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [currentProjectId, setCurrentProjectId] = useState<string>(() => `proj_${Date.now()}`);
  const [showProjects, setShowProjects] = useState(false);

  const [tier, setTier] = useState<'std' | 'pro'>('std');
  const [prompt, setPrompt] = useState('');
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [versions, setVersions] = useState<VersionItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [enhancing, setEnhancing] = useState(false);

  const [tab, setTab] = useState<'chat' | 'preview' | 'code'>('chat');
  const [showBilling, setShowBilling] = useState(false);
  const [selectedPack, setSelectedPack] = useState<'std' | 'pro' | null>(null);
  const [payMethod, setPayMethod] = useState<'choose' | 'card'>('choose');
  const [starsLoading, setStarsLoading] = useState(false);
  const [promoInput, setPromoInput] = useState('');
  const [promoMsg, setPromoMsg] = useState('');
  const [promoLoading, setPromoLoading] = useState(false);

  const [publishing, setPublishing] = useState(false);
  const [publishedUrl, setPublishedUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const activeVersion = useMemo(
    () => versions.find((v) => v.id === activeId) || versions.at(-1) || null,
    [versions, activeId]
  );

  useEffect(() => {
    const hash = window.location.hash || '';
    if (hash.includes('access_token=')) {
      const params = new URLSearchParams(hash.replace(/^#/, ''));
      const token = params.get('access_token');
      window.history.replaceState(null, '', window.location.pathname);
      if (token) {
        verifyMagicLink(token);
        return;
      }
    }

    function readTgUser() {
      const wa = (window as unknown as { Telegram?: { WebApp?: { ready?: () => void; expand?: () => void; initData?: string; initDataUnsafe?: { user?: { id: number; username?: string; first_name?: string } } } } }).Telegram?.WebApp;
      wa?.ready?.();
      wa?.expand?.();
      if (wa?.initDataUnsafe?.user?.id) return wa.initDataUnsafe.user;

      const rawSearch = window.location.hash.replace(/^#/, '') || window.location.search.replace(/^\?/, '');
      const tgData = new URLSearchParams(rawSearch).get('tgWebAppData') || wa?.initData;
      if (tgData) {
        const userStr = new URLSearchParams(tgData).get('user');
        if (userStr) {
          try {
            return JSON.parse(userStr);
          } catch {
            return null;
          }
        }
      }
      return null;
    }

    const immediateUser = readTgUser();
    if (immediateUser?.id) {
      setTgUser(immediateUser);
      syncUser({ telegram_id: immediateUser.id, username: immediateUser.username || immediateUser.first_name || 'tg_user' });
      return;
    }

    const timer = setTimeout(() => {
      const delayedUser = readTgUser();
      if (delayedUser?.id) {
        setTgUser(delayedUser);
        syncUser({ telegram_id: delayedUser.id, username: delayedUser.username || delayedUser.first_name || 'tg_user' });
      } else if (savedEmail) {
        syncUser({ email: savedEmail });
      } else {
        setAuthLoading(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!profile?.account_key) return;
    try {
      const raw = localStorage.getItem(`s0_projects_${profile.account_key}`);
      const list: ProjectItem[] = raw ? JSON.parse(raw) : [];
      setProjects(list);
      if (list.length > 0) {
        const last = list.at(0)!;
        setCurrentProjectId(last.id);
        setMessages(last.messages || []);
        setVersions(last.versions || []);
        setActiveId(last.activeVersionId || null);
        setPublishedUrl(last.publishedUrl || null);
      }
    } catch {
      setProjects([]);
    }
  }, [profile?.account_key]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  function persistProject(nextMsgs: ChatMsg[], nextVers: VersionItem[], nextActId: string | null, nextUrl: string | null) {
    if (!profile?.account_key || nextVers.length === 0) return;
    const title = nextVers.at(0)?.prompt.slice(0, 42) || 'Без названия';
    const item: ProjectItem = {
      id: currentProjectId,
      title,
      updatedAt: Date.now(),
      messages: nextMsgs,
      versions: nextVers,
      activeVersionId: nextActId,
      publishedUrl: nextUrl,
    };
    setProjects((prev) => {
      const filtered = prev.filter((p) => p.id !== currentProjectId);
      const updated = [item, ...filtered].slice(0, 25);
      try {
        localStorage.setItem(`s0_projects_${profile.account_key}`, JSON.stringify(updated));
      } catch {
        // ignore quota
      }
      return updated;
    });
  }
  async function verifyMagicLink(token: string) {
    setAuthLoading(true);
    setAuthError('');
    try {
      const resp = await fetch('/api/user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify_link', access_token: token }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error || 'Ошибка подтверждения почты');
      if (data.user?.email) {
        localStorage.setItem('s0_email', data.user.email);
        setSavedEmail(data.user.email);
      }
      setProfile(data.user);
    } catch (e) {
      setAuthError(e instanceof Error ? e.message : 'Ссылка устарела');
    } finally {
      setAuthLoading(false);
    }
  }

  async function syncUser(payload: { telegram_id?: number; email?: string; username?: string }) {
    setAuthLoading(true);
    setAuthError('');
    try {
      const resp = await fetch('/api/user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sync', ...payload }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error || 'Ошибка входа');
      setProfile(data.user);
      if (payload.email) {
        const clean = payload.email.trim().toLowerCase();
        localStorage.setItem('s0_email', clean);
        setSavedEmail(clean);
      }
    } catch (e) {
      setAuthError(e instanceof Error ? e.message : 'Ошибка авторизации');
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleEmailLogin(e: React.FormEvent) {
    e.preventDefault();
    const clean = emailInput.trim().toLowerCase();
    if (!clean || !clean.includes('@')) {
      setAuthError('Введи корректный email');
      return;
    }
    setAuthLoading(true);
    setAuthError('');
    try {
      const resp = await fetch('/api/user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'send_link', email: clean }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error || 'Не удалось отправить письмо');
      setLinkSent(true);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Ошибка отправки письма');
    } finally {
      setAuthLoading(false);
    }
  }

  function startNewProject() {
    setCurrentProjectId(`proj_${Date.now()}`);
    setVersions([]);
    setMessages([]);
    setActiveId(null);
    setPrompt('');
    setPublishedUrl(null);
    setTab('chat');
    setShowProjects(false);
  }

  function openSavedProject(p: ProjectItem) {
    setCurrentProjectId(p.id);
    setMessages(p.messages || []);
    setVersions(p.versions || []);
    setActiveId(p.activeVersionId || p.versions.at(-1)?.id || null);
    setPublishedUrl(p.publishedUrl || null);
    setTab(p.versions.length > 0 ? 'preview' : 'chat');
    setShowProjects(false);
  }

  function deleteSavedProject(id: string) {
    if (!profile?.account_key) return;
    setProjects((prev) => {
      const updated = prev.filter((p) => p.id !== id);
      localStorage.setItem(`s0_projects_${profile.account_key}`, JSON.stringify(updated));
      return updated;
    });
    if (id === currentProjectId) startNewProject();
  }
  function openSupport() {
    const link = 'https://' + ['t', 'me'].join('.') + '/Syntax0_help';
    const wa = (window as unknown as { Telegram?: { WebApp?: { openTelegramLink?: (u: string) => void } } }).Telegram?.WebApp;
    if (wa?.openTelegramLink) wa.openTelegramLink(link);
    else window.open(link, '_blank');
  }

  async function handleBuyStars(pack: 'std' | 'pro') {
    if (!profile || starsLoading) return;
    setStarsLoading(true);
    try {
      const resp = await fetch('/api/bot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'create_invoice', account_key: profile.account_key, tier: pack }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.invoice_url) throw new Error(data?.error || 'Не удалось создать счёт');
      const wa = (window as unknown as { Telegram?: { WebApp?: { openInvoice?: (u: string, cb: (s: string) => void) => void } } }).Telegram?.WebApp;
      if (wa?.openInvoice) {
        wa.openInvoice(data.invoice_url, (status) => {
          if (status === 'paid') {
            setShowBilling(false);
            setSelectedPack(null);
            syncUser(tgUser?.id ? { telegram_id: tgUser.id } : { email: savedEmail });
          }
        });
      } else {
        window.open(data.invoice_url, '_blank');
      }
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Ошибка оплаты Stars');
    } finally {
      setStarsLoading(false);
    }
  }

  async function handleEnhance() {
    if (!prompt.trim() || enhancing || loading) return;
    setEnhancing(true);
    try {
      setPrompt(await enhancePrompt(prompt.trim()));
    } finally {
      setEnhancing(false);
    }
  }

  async function handleGenerate(e?: React.FormEvent) {
    e?.preventDefault();
    const text = prompt.trim();
    if (!text || loading || !profile) return;

    const available = tier === 'pro' ? Number(profile.pro_credits || 0) : Number(profile.std_credits || 0);
    if (available <= 0) {
      setSelectedPack(null);
      setPayMethod('choose');
      setShowBilling(true);
      return;
    }

    setPrompt('');
    const userMsg: ChatMsg = { role: 'user', text: `${tier === 'pro' ? '💎 [Pro] ' : ''}${text}` };
    const msgsAfterUser = [...messages, userMsg];
    setMessages(msgsAfterUser);
    setLoading(true);
    setPublishedUrl(null);

    try {
      const html = await generateHtml({ prompt: text, previousHtml: activeVersion?.html, tier });
      const spendResp = await fetch('/api/user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'spend', telegram_id: tgUser?.id, email: savedEmail || undefined, tier }),
      });
      const spendData = await spendResp.json();
      if (spendData?.user) setProfile(spendData.user);

      const nextNum = versions.length + 1;
      const newItem: VersionItem = { id: `v${nextNum}_${Date.now()}`, label: `v${nextNum}`, html, prompt: text, tier };
      const nextVersions = [...versions, newItem];
      const botMsg: ChatMsg = {
        role: 'assistant',
        text: `Сборка ${newItem.label} (${tier === 'pro' ? 'Pro' : 'Базовая'}) готова и сохранена! Открой «Превью» или нажми «Опубликовать».`,
      };
      const nextMsgs = [...msgsAfterUser, botMsg];

      setVersions(nextVersions);
      setActiveId(newItem.id);
      setMessages(nextMsgs);
      setTab('preview');
      persistProject(nextMsgs, nextVersions, newItem.id, null);
    } catch (err) {
      setMessages((prev) => [...prev, { role: 'error', text: err instanceof Error ? err.message : 'Ошибка генерации' }]);
    } finally {
      setLoading(false);
    }
  }
  async function handleRedeemPromo(e: React.FormEvent) {
    e.preventDefault();
    if (!promoInput.trim() || promoLoading || !profile) return;
    setPromoLoading(true);
    setPromoMsg('');
    try {
      const resp = await fetch('/api/user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'promo', telegram_id: tgUser?.id, email: savedEmail || undefined, promo: promoInput.trim() }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setPromoMsg(`❌ ${data?.error || 'Ошибка активации'}`);
      } else {
        if (data?.user) setProfile(data.user);
        setPromoMsg(`✅ Начислено +${data.bonus} генераций!`);
        setPromoInput('');
      }
    } catch {
      setPromoMsg('❌ Ошибка сети');
    } finally {
      setPromoLoading(false);
    }
  }

  async function handlePublish() {
    if (!activeVersion || publishing) return;
    setPublishing(true);
    try {
      const resp = await fetch('/api/apps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ html: activeVersion.html, title: activeVersion.prompt.slice(0, 60) }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error || 'Ошибка публикации');
      const url = `${window.location.origin}/app/${data.slug || data.id}`;
      setPublishedUrl(url);
      persistProject(messages, versions, activeId, url);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Не удалось опубликовать');
    } finally {
      setPublishing(false);
    }
  }

  function copyText(value: string) {
    navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  if (authLoading) {
    return <div className="min-h-screen bg-[#09090B] text-zinc-100 flex items-center justify-center text-sm">Загрузка Syntax0...</div>;
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-[#09090B] text-zinc-100 flex items-center justify-center p-4">
        {!linkSent ? (
          <form onSubmit={handleEmailLogin} className="w-full max-w-sm bg-[#121216] border border-white/10 rounded-3xl p-6 space-y-4">
            <div className="text-center text-2xl font-extrabold">Syntax<span className="text-sky-400">0</span></div>
            <p className="text-xs text-zinc-400 text-center">Введи email — мы отправим ссылку для подтверждения входа</p>
            <input type="email" required value={emailInput} onChange={(e) => setEmailInput(e.target.value)} placeholder="name@example.com" className="w-full px-4 py-3 rounded-xl bg-zinc-950 border border-white/10 text-sm text-white" />
            {authError && <div className="text-xs text-red-400">{authError}</div>}
            <button type="submit" className="w-full py-3 rounded-xl bg-sky-500 text-zinc-950 font-semibold text-sm">Получить ссылку для входа</button>
          </form>
        ) : (
          <div className="w-full max-w-sm bg-[#121216] border border-white/10 rounded-3xl p-6 space-y-4 text-center">
            <div className="text-2xl font-extrabold">Syntax<span className="text-sky-400">0</span></div>
            <div className="text-3xl">📩</div>
            <p className="text-sm font-semibold text-white">Письмо отправлено на {emailInput}</p>
            <p className="text-xs text-zinc-400">Открой почту (проверь папку «Спам») и нажми кнопку <strong>Log In</strong> — вход выполнится автоматически.</p>
            <button type="button" onClick={() => { setLinkSent(false); setAuthError(''); }} className="text-xs text-sky-400">← Указать другой email</button>
          </div>
        )}
      </div>
    );
  }
  const isPro = tier === 'pro';

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 flex flex-col max-w-2xl mx-auto border-x border-zinc-800/70 relative overflow-hidden">
      <div className={`pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 w-[440px] h-[300px] rounded-full blur-[115px] transition-all duration-700 ${isPro ? 'bg-violet-600/35' : 'bg-sky-500/25'}`} />
      <div className={`pointer-events-none absolute bottom-16 left-1/2 -translate-x-1/2 w-[360px] h-[220px] rounded-full blur-[110px] transition-all duration-700 ${isPro ? 'bg-fuchsia-600/20' : 'bg-cyan-500/15'}`} />

      <header className="sticky top-0 z-20 backdrop-blur-xl bg-zinc-950/80 border-b border-white/10 px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="font-extrabold text-lg">
            Syntax<span className={`transition-colors duration-500 ${isPro ? 'text-violet-400' : 'text-sky-400'}`}>0</span>
          </span>
          <button onClick={() => setShowProjects(true)} className="px-2.5 py-1 rounded-full bg-zinc-900 border border-white/10 text-xs text-zinc-200">
            📁 Проекты ({projects.length})
          </button>
          {versions.length > 0 && (
            <button onClick={startNewProject} className="px-2.5 py-1 rounded-full bg-zinc-900 border border-white/10 text-xs text-zinc-300">+ Новый</button>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <button onClick={() => { setSelectedPack(null); setPayMethod('choose'); setShowBilling(true); }} className={`px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors duration-500 ${isPro ? 'bg-violet-500/15 border-violet-400/30 text-violet-300' : 'bg-sky-500/15 border-sky-400/30 text-sky-300'}`}>
            ⚡ {profile.std_credits} · 💎 {profile.pro_credits || 0} +
          </button>
          {!tgUser && (
            <button onClick={() => { localStorage.removeItem('s0_email'); setSavedEmail(''); setProfile(null); setLinkSent(false); }} className="px-2.5 py-1.5 rounded-full bg-zinc-900 border border-white/10 text-[11px] text-zinc-400">
              Выйти
            </button>
          )}
        </div>
      </header>

      {versions.length > 0 && (
        <div className="relative z-10 px-4 py-2 bg-zinc-950/60 border-b border-white/5 flex items-center justify-between gap-2">
          <div className="flex gap-1 bg-zinc-900 p-1 rounded-xl">
            {(['chat', 'preview', 'code'] as const).map((t) => (
              <button key={t} onClick={() => setTab(t)} className={`px-3 py-1 rounded-lg text-xs transition-colors ${tab === t ? (isPro ? 'bg-violet-500 text-white font-semibold' : 'bg-sky-500 text-zinc-950 font-semibold') : 'text-zinc-400'}`}>
                {t === 'chat' ? 'Чат' : t === 'preview' ? 'Превью' : 'Код'}
              </button>
            ))}
          </div>
          <div className="flex gap-1 overflow-x-auto">
            {versions.map((v) => (
              <button key={v.id} onClick={() => setActiveId(v.id)} className={`px-2 py-1 rounded-lg text-xs font-mono border ${activeVersion?.id === v.id ? (isPro ? 'bg-violet-500/20 border-violet-400/50 text-violet-300' : 'bg-sky-500/20 border-sky-400/50 text-sky-300') : 'bg-zinc-900 border-white/5 text-zinc-500'}`}>
                {v.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <main className="relative z-10 flex-1 flex flex-col overflow-hidden">
        {tab === 'chat' && (
          <div className="flex-1 overflow-y-auto p-4 flex flex-col">
            {messages.length === 0 ? (
              <div className="my-auto text-center space-y-3 px-4">
                <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs transition-colors duration-500 ${isPro ? 'bg-violet-500/15 border-violet-400/30 text-violet-300' : 'bg-sky-500/15 border-sky-400/30 text-sky-300'}`}>
                  {isPro ? '💎 Pro Engine · Claude Sonnet' : '⚡ Standard Engine · Claude Haiku'}
                </div>
                <h1 className="text-2xl font-bold tracking-tight">Опиши идею Telegram Mini App</h1>
                <p className="text-xs text-zinc-400 max-w-sm mx-auto">
                  {isPro ? 'Claude Sonnet создаёт сложную логику, графики и богатые анимации' : 'Claude Haiku быстро собирает лёгкие интерфейсы за 15 секунд'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {messages.map((m, i) => (
                  <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap ${m.role === 'user' ? (isPro ? 'bg-violet-500 text-white font-medium' : 'bg-sky-500 text-zinc-950 font-medium') : m.role === 'error' ? 'bg-red-500/15 text-red-300' : 'bg-[#121216]/90 border border-white/10 text-zinc-200'}`}>
                      {m.text}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {loading && <div className={`text-xs animate-pulse pt-3 ${isPro ? 'text-violet-300' : 'text-sky-300'}`}>{isPro ? '💎 Claude Sonnet проектирует архитектуру и анимации...' : '⚡ Claude Haiku собирает интерфейс и кнопки...'}</div>}
            <div ref={chatEndRef} />
          </div>
        )}

        {tab === 'preview' && activeVersion && (
          <div className="flex-1 flex flex-col">
            <div className="px-4 py-2 bg-zinc-900/80 border-b border-white/10 flex items-center justify-between gap-2">
              <span className="text-xs text-zinc-400">Версия <strong className="text-white">{activeVersion.label}</strong></span>
              {publishedUrl ? (
                <div className="flex items-center gap-1.5 bg-emerald-500/15 border border-emerald-400/30 rounded-xl px-2.5 py-1">
                  <a href={publishedUrl} target="_blank" rel="noreferrer" className="text-xs text-emerald-300 underline truncate max-w-[160px]">{publishedUrl.replace('https://', '')}</a>
                  <button onClick={() => copyText(publishedUrl)} className="text-[11px] px-2 py-0.5 rounded bg-emerald-500 text-zinc-950 font-semibold">{copied ? 'Готово' : 'Копия'}</button>
                </div>
              ) : (
                <button onClick={handlePublish} disabled={publishing} className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${isPro ? 'bg-violet-500 text-white' : 'bg-sky-500 text-zinc-950'}`}>
                  {publishing ? 'Публикация...' : '🚀 Опубликовать'}
                </button>
              )}
            </div>
            <div className="flex-1 bg-black flex justify-center overflow-auto">
              <iframe title="Preview" srcDoc={activeVersion.html} sandbox="allow-scripts allow-forms allow-modals allow-same-origin" className="w-full max-w-[430px] min-h-[72vh] border-0 bg-[#09090B]" />
            </div>
          </div>
        )}

        {tab === 'code' && activeVersion && (
          <div className="flex-1 flex flex-col p-4 space-y-2 overflow-hidden">
            <div className="flex justify-between">
              <span className="text-xs text-zinc-400">HTML ({activeVersion.label})</span>
              <button onClick={() => copyText(activeVersion.html)} className="px-3 py-1 rounded-lg bg-zinc-800 text-xs">{copied ? 'Скопировано ✓' : 'Копировать'}</button>
            </div>
            <pre className="flex-1 overflow-auto p-3 rounded-2xl bg-[#121216] border border-white/10 text-[11px] font-mono">{activeVersion.html}</pre>
          </div>
        )}
      </main>
      <div className="sticky bottom-0 z-20 backdrop-blur-xl bg-zinc-950/90 border-t border-white/10 p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex p-1 rounded-xl bg-zinc-900 border border-white/10">
            <button type="button" onClick={() => setTier('std')} className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all duration-300 ${!isPro ? 'bg-sky-500 text-zinc-950 shadow-sm' : 'text-zinc-400 hover:text-white'}`}>
              ⚡ Базовая ({profile.std_credits})
            </button>
            <button type="button" onClick={() => setTier('pro')} className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all duration-300 ${isPro ? 'bg-violet-500 text-white shadow-sm' : 'text-zinc-400 hover:text-white'}`}>
              💎 Pro ({profile.pro_credits || 0})
            </button>
          </div>
          <span className="text-[11px] text-zinc-500">{isPro ? 'Claude Sonnet · Максимум' : 'Claude Haiku · Быстрая'}</span>
        </div>

        <form onSubmit={handleGenerate} className="flex items-end gap-2">
          <button type="button" onClick={handleEnhance} disabled={!prompt.trim() || enhancing || loading} className={`p-2.5 rounded-xl bg-zinc-900 border border-white/10 disabled:opacity-40 text-xs font-semibold ${isPro ? 'text-violet-400' : 'text-sky-400'}`}>
            {enhancing ? '...' : '✨ ТЗ'}
          </button>
          <textarea rows={1} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder={versions.length > 0 ? `Доработать ${activeVersion?.label}...` : 'Опиши идею Mini App...'} className="flex-1 resize-none rounded-xl bg-[#121216] border border-white/10 px-3.5 py-2.5 text-sm text-white max-h-32" />
          <button type="submit" disabled={!prompt.trim() || loading} className={`px-4 py-2.5 rounded-xl disabled:opacity-40 font-semibold text-sm transition-colors duration-300 ${isPro ? 'bg-violet-500 hover:bg-violet-400 text-white' : 'bg-sky-500 hover:bg-sky-400 text-zinc-950'}`}>
            {loading ? '...' : 'Создать'}
          </button>
        </form>
      </div>

      {showProjects && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#121216] border border-white/10 rounded-3xl p-5 space-y-3 max-h-[80vh] flex flex-col">
            <div className="flex justify-between items-center">
              <h2 className="font-bold text-base">Мои проекты ({projects.length})</h2>
              <button onClick={() => setShowProjects(false)} className="text-zinc-400 px-2">✕</button>
            </div>
            <button onClick={startNewProject} className="w-full py-2.5 rounded-xl bg-sky-500 text-zinc-950 font-semibold text-xs">+ Создать новый проект</button>
            <div className="flex-1 overflow-y-auto space-y-2">
              {projects.length === 0 ? (
                <div className="text-xs text-zinc-500 text-center py-6">Пока нет сохранённых проектов</div>
              ) : (
                projects.map((p) => (
                  <div key={p.id} className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${p.id === currentProjectId ? 'bg-zinc-900 border-sky-400/40' : 'bg-zinc-950 border-white/10'}`}>
                    <button type="button" onClick={() => openSavedProject(p)} className="flex-1 text-left">
                      <div className="text-xs font-semibold text-white truncate">{p.title}</div>
                      <div className="text-[11px] text-zinc-400">Версий: {p.versions.length} · {new Date(p.updatedAt).toLocaleDateString()}</div>
                    </button>
                    <button type="button" onClick={() => deleteSavedProject(p.id)} className="text-xs text-zinc-500 hover:text-red-400 px-2">🗑</button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {showBilling && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#121216] border border-white/10 rounded-3xl p-5 space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="font-bold text-base">Баланс: ⚡ {profile.std_credits} · 💎 {profile.pro_credits || 0}</h2>
              <button onClick={() => { setShowBilling(false); setSelectedPack(null); setPayMethod('choose'); setPromoMsg(''); }} className="text-zinc-400 px-2">✕</button>
            </div>
            <form onSubmit={handleRedeemPromo} className="space-y-2">
              <div className="flex gap-2">
                <input type="text" value={promoInput} onChange={(e) => setPromoInput(e.target.value)} placeholder="Введи промокод" className="flex-1 px-3 py-2 rounded-xl bg-zinc-950 border border-white/10 text-sm uppercase" />
                <button type="submit" disabled={promoLoading || !promoInput.trim()} className="px-4 py-2 rounded-xl bg-sky-500 text-zinc-950 font-semibold text-xs">
                  {promoLoading ? '...' : 'Ввести'}
                </button>
              </div>
              {promoMsg && <div className="text-xs">{promoMsg}</div>}
            </form>

            {!selectedPack ? (
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10">
                <button type="button" onClick={() => { setSelectedPack('std'); setPayMethod('choose'); }} className="p-3 rounded-2xl bg-zinc-950 border border-white/10 text-left hover:border-sky-400/40">
                  <div className="font-bold text-sm">⚡ 15 Базовых</div>
                  <div className="text-xs text-sky-400">290 ₽ / 150 Stars</div>
                </button>
                <button type="button" onClick={() => { setSelectedPack('pro'); setPayMethod('choose'); }} className="p-3 rounded-2xl bg-zinc-950 border border-violet-400/30 text-left hover:border-violet-400">
                  <div className="font-bold text-sm">💎 10 Pro (Sonnet)</div>
                  <div className="text-xs text-violet-400">490 ₽ / 250 Stars</div>
                </button>
              </div>
            ) : payMethod === 'choose' ? (
              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="flex justify-between items-center text-xs text-zinc-400">
                  <span>Пакет: <strong className="text-white">{selectedPack === 'pro' ? '💎 10 Pro (Sonnet)' : '⚡ 15 Базовых'}</strong></span>
                  <button type="button" onClick={() => setSelectedPack(null)} className="text-sky-400">← Назад</button>
                </div>
                <button type="button" disabled={starsLoading} onClick={() => handleBuyStars(selectedPack)} className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-500 text-zinc-950 font-bold text-sm">
                  {starsLoading ? 'Создаём счёт...' : `⭐ Оплатить ${selectedPack === 'pro' ? '250' : '150'} Stars (мгновенно)`}
                </button>
                <button type="button" onClick={() => setPayMethod('card')} className="w-full py-3 rounded-2xl bg-zinc-950 border border-white/10 text-white font-semibold text-sm">
                  💳 Перевод в рублях ({selectedPack === 'pro' ? '490 ₽' : '290 ₽'})
                </button>
              </div>
            ) : (
              <div className="space-y-2.5 pt-2 border-t border-white/10 text-xs">
                <div className="flex justify-between items-center text-zinc-400">
                  <span>Перевод <strong className="text-white">{selectedPack === 'pro' ? '490 ₽' : '290 ₽'}</strong></span>
                  <button type="button" onClick={() => setPayMethod('choose')} className="text-sky-400">← Назад</button>
                </div>
                <div className="p-3 rounded-2xl bg-zinc-950 border border-white/10 space-y-1.5">
                  <div className="flex justify-between items-center">
                    <span className="font-mono text-sm text-white">2204 3211 4076 4010</span>
                    <button type="button" onClick={() => copyText('2204321140764010')} className="px-2 py-1 rounded bg-zinc-800 text-[11px]">{copied ? 'Скопировано ✓' : 'Копия'}</button>
                  </div>
                  <div className="text-zinc-400">Озон Банк · Получатель: <strong className="text-zinc-200">Клим А.</strong></div>
                  <div className="text-zinc-400">Твой ID: <code className="text-sky-300">{profile.account_key}</code></div>
                </div>
                <button type="button" onClick={openSupport} className="w-full py-2.5 rounded-xl bg-sky-500 text-zinc-950 font-semibold text-xs">
                  Я перевёл — отправить чек @Syntax0_help
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
