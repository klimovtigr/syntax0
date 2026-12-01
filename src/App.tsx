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

interface UserProfile {
  account_key: string;
  std_credits: number;
  pro_credits: number;
}

export function App() {
  const [tgUser, setTgUser] = useState<{ id: number; username?: string; first_name?: string } | null>(null);
  const [savedEmail, setSavedEmail] = useState<string>(() => localStorage.getItem('s0_email') || '');
  const [emailInput, setEmailInput] = useState('');
  const [otpStep, setOtpStep] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpLoading, setOtpLoading] = useState(false);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  const [tier, setTier] = useState<'std' | 'pro'>('std');
  const [prompt, setPrompt] = useState('');
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [versions, setVersions] = useState<VersionItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [enhancing, setEnhancing] = useState(false);

  const [tab, setTab] = useState<'chat' | 'preview' | 'code'>('chat');
  const [showBilling, setShowBilling] = useState(false);
  const [payTab, setPayTab] = useState<'stars' | 'card'>('stars');
  const [payingPkg, setPayingPkg] = useState<string | null>(null);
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
    let attempts = 0;
    const initAuth = () => {
      const wa = (window as unknown as { Telegram?: { WebApp?: { ready?: () => void; expand?: () => void; initDataUnsafe?: { user?: { id: number; username?: string; first_name?: string } } } } }).Telegram?.WebApp;
      if (wa) {
        wa.ready?.();
        wa.expand?.();
      }
      const u = wa?.initDataUnsafe?.user;
      if (u?.id) {
        setTgUser(u);
        syncUser({ telegram_id: u.id, username: u.username || u.first_name || 'tg_user' });
        return;
      }
      if (attempts < 6) {
        attempts += 1;
        setTimeout(initAuth, 150);
        return;
      }
      if (savedEmail) {
        syncUser({ email: savedEmail });
      } else {
        setAuthLoading(false);
      }
    };
    initAuth();
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);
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
    } catch (e) {
      if (payload.email) {
        localStorage.removeItem('s0_email');
        setSavedEmail('');
      }
      setAuthError(e instanceof Error ? e.message : 'Ошибка авторизации');
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    const clean = emailInput.trim().toLowerCase();
    if (!clean || !clean.includes('@')) {
      setAuthError('Введи корректный email');
      return;
    }
    setOtpLoading(true);
    setAuthError('');
    try {
      const resp = await fetch('/api/user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'send_otp', email: clean }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error || 'Не удалось отправить код');
      setOtpStep(true);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Ошибка отправки кода');
    } finally {
      setOtpLoading(false);
    }
  }
  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    const clean = emailInput.trim().toLowerCase();
    if (otpCode.trim().length < 6) {
      setAuthError('Введи 6-значный код из письма');
      return;
    }
    setOtpLoading(true);
    setAuthError('');
    try {
      const resp = await fetch('/api/user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify_otp', email: clean, code: otpCode.trim() }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error || 'Неверный код');
      localStorage.setItem('s0_email', clean);
      setSavedEmail(clean);
      setProfile(data.user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Ошибка проверки кода');
    } finally {
      setOtpLoading(false);
    }
  }

  function startNewProject() {
    setVersions([]);
    setMessages([]);
    setActiveId(null);
    setPrompt('');
    setPublishedUrl(null);
    setTab('chat');
  }

  function openSupport(prefillText?: string) {
    const base = 'https://' + ['t', 'me'].join('.') + '/Syntax0_help';
    const link = prefillText ? `${base}?text=${encodeURIComponent(prefillText)}` : base;
    const wa = (window as unknown as { Telegram?: { WebApp?: { openTelegramLink?: (u: string) => void } } }).Telegram?.WebApp;
    if (wa?.openTelegramLink) wa.openTelegramLink(link);
    else window.open(link, '_blank');
  }
  async function handleBuyStars(pkg: 'std15' | 'pro10') {
    if (!profile || payingPkg) return;
    setPayingPkg(pkg);
    try {
      const resp = await fetch('/api/bot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'create_invoice', pkg, account_key: profile.account_key }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.url) throw new Error(data?.error || 'Не удалось создать счёт');

      const wa = (window as unknown as { Telegram?: { WebApp?: { openInvoice?: (u: string, cb: (s: string) => void) => void } } }).Telegram?.WebApp;
      if (wa?.openInvoice) {
        wa.openInvoice(data.url, (status) => {
          if (status === 'paid') {
            if (tgUser?.id) syncUser({ telegram_id: tgUser.id });
            else if (savedEmail) syncUser({ email: savedEmail });
            setShowBilling(false);
          }
        });
      } else {
        window.open(data.url, '_blank');
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Ошибка оплаты Stars');
    } finally {
      setPayingPkg(null);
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
      setShowBilling(true);
      return;
    }

    setPrompt('');
    setMessages((prev) => [...prev, { role: 'user', text: `${tier === 'pro' ? '💎 [Pro] ' : ''}${text}` }]);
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
      setVersions((prev) => [...prev, newItem]);
      setActiveId(newItem.id);
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: `Сборка ${newItem.label} (${tier === 'pro' ? 'Pro' : 'Базовая'}) готова! Открой «Превью» или нажми «Опубликовать».` },
      ]);
      setTab('preview');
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
        setPromoMsg(`✅ Начислено ${data.bonus} генераций!`);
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
      setPublishedUrl(`${window.location.origin}/app/${data.slug || data.id}`);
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
        {!otpStep ? (
          <form onSubmit={handleSendOtp} className="w-full max-w-sm bg-[#121216] border border-white/10 rounded-3xl p-6 space-y-4">
            <div className="text-center text-2xl font-extrabold">Syntax<span className="text-sky-400">0</span></div>
            <p className="text-xs text-zinc-400 text-center">Введи email — отправим 6-значный код для входа и начисления 2 генераций</p>
            <input type="email" required value={emailInput} onChange={(e) => setEmailInput(e.target.value)} placeholder="name@example.com" className="w-full px-4 py-3 rounded-xl bg-zinc-950 border border-white/10 text-sm text-white" />
            {authError && <div className="text-xs text-red-400">{authError}</div>}
            <button type="submit" disabled={otpLoading} className="w-full py-3 rounded-xl bg-sky-500 text-zinc-950 font-semibold text-sm">
              {otpLoading ? 'Отправка кода...' : 'Получить код на почту'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="w-full max-w-sm bg-[#121216] border border-white/10 rounded-3xl p-6 space-y-4">
            <div className="text-center text-xl font-bold">Подтверди почту</div>
            <p className="text-xs text-zinc-400 text-center">Код отправлен на <strong className="text-white">{emailInput}</strong></p>
            <input type="text" inputMode="numeric" maxLength={6} required value={otpCode} onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))} placeholder="000000" className="w-full px-4 py-3 rounded-xl bg-zinc-950 border border-white/10 text-center text-xl tracking-[0.4em] font-mono text-white" />
            {authError && <div className="text-xs text-red-400">{authError}</div>}
            <button type="submit" disabled={otpLoading} className="w-full py-3 rounded-xl bg-sky-500 text-zinc-950 font-semibold text-sm">
              {otpLoading ? 'Проверка...' : 'Войти в Syntax0'}
            </button>
            <button type="button" onClick={() => { setOtpStep(false); setOtpCode(''); setAuthError(''); }} className="w-full text-xs text-zinc-500 hover:text-zinc-300">
              ← Изменить email
            </button>
          </form>
        )}
      </div>
    );
  }
  const isPro = tier === 'pro';

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 flex flex-col max-w-2xl mx-auto border-x border-zinc-800/70 relative overflow-hidden">
      <div className={`pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 w-[440px] h-[300px] rounded-full blur-[115px] transition-all duration-700 ${isPro ? 'bg-violet-600/35' : 'bg-sky-500/25'}`} />
      <div className={`pointer-events-none absolute bottom-16 left-1/2 -translate-x-1/2 w-[360px] h-[220px] rounded-full blur-[110px] transition-all duration-700 ${isPro ? 'bg-fuchsia-600/20' : 'bg-cyan-500/15'}`} />

      <header className="sticky top-0 z-20 backdrop-blur-xl bg-zinc-950/80 border-b border-white/10 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="font-extrabold text-lg">
            Syntax<span className={`transition-colors duration-500 ${isPro ? 'text-violet-400' : 'text-sky-400'}`}>0</span>
          </span>
          {versions.length > 0 && (
            <button onClick={startNewProject} className="px-2.5 py-1 rounded-full bg-zinc-900 border border-white/10 text-xs text-zinc-300">+ Новый</button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowBilling(true)} className={`px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors duration-500 ${isPro ? 'bg-violet-500/15 border-violet-400/30 text-violet-300' : 'bg-sky-500/15 border-sky-400/30 text-sky-300'}`}>
            ⚡ {profile.std_credits} · 💎 {profile.pro_credits || 0} +
          </button>
          {!tgUser && (
            <button onClick={() => { localStorage.removeItem('s0_email'); setSavedEmail(''); setProfile(null); setOtpStep(false); }} className="px-2.5 py-1.5 rounded-full bg-zinc-900 border border-white/10 text-[11px] text-zinc-400">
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

      {showBilling && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#121216] border border-white/10 rounded-3xl p-5 space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="font-bold text-base">Баланс: ⚡ {profile.std_credits} · 💎 {profile.pro_credits || 0}</h2>
                <div className="text-[11px] text-zinc-500 font-mono">ID: {profile.account_key}</div>
              </div>
              <button onClick={() => { setShowBilling(false); setPromoMsg(''); }} className="text-zinc-400 px-2">✕</button>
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

            <div className="flex gap-1 bg-zinc-950 p-1 rounded-xl border border-white/5">
              <button type="button" onClick={() => setPayTab('stars')} className={`flex-1 py-1.5 rounded-lg text-xs font-semibold ${payTab === 'stars' ? 'bg-sky-500 text-zinc-950' : 'text-zinc-400'}`}>
                ⭐ Telegram Stars (Авто)
              </button>
              <button type="button" onClick={() => setPayTab('card')} className={`flex-1 py-1.5 rounded-lg text-xs font-semibold ${payTab === 'card' ? 'bg-sky-500 text-zinc-950' : 'text-zinc-400'}`}>
                💳 Переводом (РФ)
              </button>
            </div>

            {payTab === 'stars' ? (
              <div className="grid grid-cols-2 gap-2">
                <button type="button" disabled={payingPkg !== null} onClick={() => handleBuyStars('std15')} className="p-3 rounded-2xl bg-zinc-950 hover:bg-zinc-900 border border-white/10 text-left">
                  <div className="font-bold text-sm">⚡ 15 Базовых</div>
                  <div className="text-xs text-sky-400 mt-0.5">{payingPkg === 'std15' ? 'Счёт...' : '150 Stars ⭐'}</div>
                </button>
                <button type="button" disabled={payingPkg !== null} onClick={() => handleBuyStars('pro10')} className="p-3 rounded-2xl bg-zinc-950 hover:bg-zinc-900 border border-violet-400/30 text-left">
                  <div className="font-bold text-sm">💎 10 Pro (Sonnet)</div>
                  <div className="text-xs text-violet-400 mt-0.5">{payingPkg === 'pro10' ? 'Счёт...' : '250 Stars ⭐'}</div>
                </button>
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl bg-zinc-950 border border-white/10 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-400">Озон Банк · Клим А.</span>
                  <button type="button" onClick={() => copyText('2204321140764010')} className="px-2 py-0.5 rounded bg-zinc-800 text-sky-400 font-semibold">
                    {copied ? 'Скопировано ✓' : 'Копия карты'}
                  </button>
                </div>
                <div className="font-mono text-sm text-white tracking-wider">2204 3211 4076 4010</div>
                <div className="text-zinc-400">Тарифы: <strong className="text-white">290 ₽</strong> (15 Базовых) или <strong className="text-white">490 ₽</strong> (10 Pro). После перевода отправь чек менеджеру:</div>
                <button type="button" onClick={() => openSupport(`Оплатил переводом. Мой аккаунт: ${profile.account_key}`)} className="w-full py-2.5 rounded-xl bg-sky-500 text-zinc-950 font-semibold text-xs">
                  Отправить чек менеджеру →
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
