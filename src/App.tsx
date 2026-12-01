import React, { useEffect, useMemo, useRef, useState } from 'react';
import { enhancePrompt, generateHtml } from './lib/openrouter';

interface VersionItem {
  id: string;
  label: string;
  html: string;
  prompt: string;
  createdAt: string;
}

interface ChatMsg {
  role: 'user' | 'assistant' | 'error';
  text: string;
}

interface UserProfile {
  account_key: string;
  telegram_id?: number | null;
  email?: string | null;
  username?: string | null;
  std_credits: number;
  pro_credits: number;
  used_promos: string[];
}

export function App() {
  const [tgUser, setTgUser] = useState<{ id: number; username?: string; first_name?: string } | null>(null);
  const [savedEmail, setSavedEmail] = useState<string>(() => localStorage.getItem('s0_email') || '');
  const [emailInput, setEmailInput] = useState('');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  const [prompt, setPrompt] = useState('');
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [versions, setVersions] = useState<VersionItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [enhancing, setEnhancing] = useState(false);

  const [tab, setTab] = useState<'chat' | 'preview' | 'code'>('chat');
  const [showBilling, setShowBilling] = useState(false);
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
    const wa = (window as unknown as { Telegram?: { WebApp?: { ready?: () => void; expand?: () => void; initDataUnsafe?: { user?: { id: number; username?: string; first_name?: string } } } } }).Telegram?.WebApp;
    wa?.ready?.();
    wa?.expand?.();

    const u = wa?.initDataUnsafe?.user;
    if (u?.id) {
      setTgUser(u);
      syncUser({ telegram_id: u.id, username: u.username || u.first_name || 'tg_user' });
    } else if (savedEmail) {
      syncUser({ email: savedEmail });
    } else {
      setAuthLoading(false);
    }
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

  function handleEmailLogin(e: React.FormEvent) {
    e.preventDefault();
    const clean = emailInput.trim().toLowerCase();
    if (!clean || !clean.includes('@')) {
      setAuthError('Введи корректный email');
      return;
    }
    syncUser({ email: clean });
  }

  function handleLogout() {
    localStorage.removeItem('s0_email');
    setSavedEmail('');
    setProfile(null);
    setVersions([]);
    setMessages([]);
  }
  function startNewProject() {
    setVersions([]);
    setMessages([]);
    setActiveId(null);
    setPrompt('');
    setPublishedUrl(null);
    setTab('chat');
  }

  async function handleEnhance() {
    if (!prompt.trim() || enhancing || loading) return;
    setEnhancing(true);
    try {
      const improved = await enhancePrompt(prompt.trim());
      setPrompt(improved);
    } catch {
      // ignore
    } finally {
      setEnhancing(false);
    }
  }

  async function handleGenerate(e?: React.FormEvent) {
    e?.preventDefault();
    const text = prompt.trim();
    if (!text || loading || !profile) return;

    if ((profile.std_credits || 0) <= 0) {
      setShowBilling(true);
      return;
    }

    setPrompt('');
    setMessages((prev) => [...prev, { role: 'user', text }]);
    setLoading(true);
    setPublishedUrl(null);

    try {
      const html = await generateHtml({
        prompt: text,
        previousHtml: activeVersion?.html,
      });

      const spendResp = await fetch('/api/user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'spend',
          telegram_id: tgUser?.id,
          email: savedEmail || undefined,
          tier: 'std',
        }),
      });
      const spendData = await spendResp.json();
      if (spendData?.user) setProfile(spendData.user);

      const nextNum = versions.length + 1;
      const newItem: VersionItem = {
        id: `v${nextNum}_${Date.now()}`,
        label: `v${nextNum}`,
        html,
        prompt: text,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setVersions((prev) => [...prev, newItem]);
      setActiveId(newItem.id);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: `Сборка ${newItem.label} готова! Открой «Превью», чтобы протестировать кнопки, или нажми «Опубликовать».`,
        },
      ]);
      setTab('preview');
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'error',
          text: err instanceof Error ? err.message : 'Ошибка генерации. Попробуй ещё раз.',
        },
      ]);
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
        body: JSON.stringify({
          action: 'promo',
          telegram_id: tgUser?.id,
          email: savedEmail || undefined,
          promo: promoInput.trim(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setPromoMsg(`❌ ${data?.error || 'Ошибка активации'}`);
      } else {
        if (data?.user) setProfile(data.user);
        setPromoMsg(`✅ Промокод активирован! Начислено +${data.bonus} генераций`);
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
        body: JSON.stringify({
          html: activeVersion.html,
          title: activeVersion.prompt.slice(0, 60),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error || 'Ошибка публикации');
      const slug = data.slug || data.id;
      const fullUrl = `${window.location.origin}/app/${slug}`;
      setPublishedUrl(fullUrl);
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
    return (
      <div className="min-h-screen bg-[#09090B] text-zinc-100 flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="text-3xl font-extrabold tracking-tight">
            Syntax<span className="text-sky-400">0</span>
          </div>
          <div className="text-xs text-zinc-400">Синхронизация аккаунта...</div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-[#09090B] text-zinc-100 flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-[#121216] border border-white/10 rounded-3xl p-6 space-y-5 shadow-2xl">
          <div className="text-center space-y-1.5">
            <div className="text-3xl font-extrabold tracking-tight">
              Syntax<span className="text-sky-400">0</span>
            </div>
            <p className="text-xs text-zinc-400">
              Войди по email, чтобы привязать баланс генераций и промокоды к своему аккаунту
            </p>
          </div>

          <form onSubmit={handleEmailLogin} className="space-y-3">
            <input
              type="email"
              required
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="name@example.com"
              className="w-full px-4 py-3 rounded-xl bg-zinc-950 border border-white/10 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-sky-400"
            />
            {authError && <div className="text-xs text-red-400">{authError}</div>}
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-zinc-950 font-semibold text-sm transition"
            >
              Продолжить (2 бесплатные генерации)
            </button>
          </form>

          <div className="pt-2 border-t border-white/5 text-center">
            <a
              href="https://t.me"
              target="_blank"
              rel="noreferrer"
              className="text-xs text-sky-400 hover:underline"
            >
              Или открой в Telegram @Syntax0ai без ввода почты →
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 flex flex-col max-w-2xl mx-auto border-x border-zinc-800/70">
      <header className="sticky top-0 z-20 backdrop-blur-xl bg-zinc-950/90 border-b border-white/10 px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-extrabold text-lg tracking-tight">
            Syntax<span className="text-sky-400">0</span>
          </span>
          {versions.length > 0 && (
            <button
              onClick={startNewProject}
              className="px-2.5 py-1 rounded-full bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-xs text-zinc-300 transition"
            >
              + Новый
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowBilling(true)}
            className="px-3 py-1.5 rounded-full bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-sky-300 text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <span>⚡ {profile.std_credits}</span>
            <span className="text-sky-400">+</span>
          </button>

          {!tgUser && (
            <button
              onClick={handleLogout}
              title="Сменить email"
              className="px-2.5 py-1.5 rounded-full bg-zinc-900 border border-white/10 text-[11px] text-zinc-400 hover:text-white"
            >
              Выйти
            </button>
          )}
        </div>
      </header>

      {versions.length > 0 && (
        <div className="px-4 py-2 bg-zinc-950/60 border-b border-white/5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-xl border border-white/5">
            {(['chat', 'preview', 'code'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition ${
                  tab === t ? 'bg-sky-500 text-zinc-950 font-semibold' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {t === 'chat' ? 'Чат' : t === 'preview' ? 'Превью' : 'Код'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 overflow-x-auto">
            {versions.map((v) => (
              <button
                key={v.id}
                onClick={() => setActiveId(v.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-mono border transition ${
                  activeVersion?.id === v.id
                    ? 'bg-sky-500/20 border-sky-400/50 text-sky-300'
                    : 'bg-zinc-900 border-white/5 text-zinc-500'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <main className="flex-1 flex flex-col overflow-hidden">
        {tab === 'chat' && (
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 ? (
              <div className="py-10 text-center space-y-5">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/10 border border-sky-400/20 text-sky-300 text-xs">
                  AI Mini Apps Builder
                </div>
                <h1 className="text-2xl font-bold tracking-tight">
                  Опиши идею Telegram Mini App
                </h1>
                <p className="text-sm text-zinc-400 max-w-md mx-auto">
                  Нейросеть соберёт дизайн в тёмном стиле, рабочие кнопки и выдаст готовую ссылку для запуска в боте.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-lg mx-auto text-left pt-2">
                  {[
                    'Калькулятор калорий и трекер воды с историей за неделю',
                    'Магазин кроссовок с корзиной, фильтрами и оформлением заказа',
                    'Трекер привычек с ежедневными стриками и наградами',
                    'Крипто-кошелёк с курсами монет, переводом и историей',
                  ].map((sample) => (
                    <button
                      key={sample}
                      onClick={() => setPrompt(sample)}
                      className="p-3 rounded-2xl bg-[#121216] hover:bg-zinc-900 border border-white/10 text-xs text-zinc-300 transition text-left"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m, i) => (
                <div
                  key={i}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-sky-500 text-zinc-950 font-medium'
                        : m.role === 'error'
                        ? 'bg-red-500/15 border border-red-500/30 text-red-300'
                        : 'bg-[#121216] border border-white/10 text-zinc-200'
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))
            )}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-[#121216] border border-white/10 rounded-2xl px-4 py-3 text-xs text-sky-300 animate-pulse">
                  ⚡ Собираю интерфейс и логику кнопок...
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>
        )}
        {tab === 'preview' && activeVersion && (
          <div className="flex-1 flex flex-col">
            <div className="px-4 py-2 bg-zinc-900/80 border-b border-white/10 flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs text-zinc-400">
                Версия <strong className="text-white">{activeVersion.label}</strong>
              </span>

              <div className="flex items-center gap-2">
                {publishedUrl ? (
                  <div className="flex items-center gap-1.5 bg-emerald-500/15 border border-emerald-400/30 rounded-xl px-2.5 py-1">
                    <a
                      href={publishedUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-emerald-300 underline truncate max-w-[170px]"
                    >
                      {publishedUrl.replace('https://', '')}
                    </a>
                    <button
                      onClick={() => copyText(publishedUrl)}
                      className="text-[11px] px-2 py-0.5 rounded bg-emerald-500 text-zinc-950 font-semibold"
                    >
                      {copied ? 'Готово' : 'Копия'}
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={handlePublish}
                    disabled={publishing}
                    className="px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-zinc-950 text-xs font-semibold transition"
                  >
                    {publishing ? 'Публикация...' : '🚀 Опубликовать ссылку'}
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 bg-black flex justify-center overflow-auto">
              <iframe
                title="Preview"
                srcDoc={activeVersion.html}
                sandbox="allow-scripts allow-forms allow-modals allow-same-origin"
                className="w-full max-w-[430px] min-h-[72vh] border-0 bg-[#09090B]"
              />
            </div>
          </div>
        )}

        {tab === 'code' && activeVersion && (
          <div className="flex-1 flex flex-col p-4 space-y-2 overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-xs text-zinc-400">Исходный HTML ({activeVersion.label})</span>
              <button
                onClick={() => copyText(activeVersion.html)}
                className="px-3 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-white"
              >
                {copied ? 'Скопировано ✓' : 'Скопировать код'}
              </button>
            </div>
            <pre className="flex-1 overflow-auto p-3 rounded-2xl bg-[#121216] border border-white/10 text-[11px] text-zinc-300 font-mono">
              {activeVersion.html}
            </pre>
          </div>
        )}
      </main>

      <form
        onSubmit={handleGenerate}
        className="sticky bottom-0 z-20 backdrop-blur-xl bg-zinc-950/95 border-t border-white/10 p-3"
      >
        <div className="flex items-end gap-2">
          <button
            type="button"
            onClick={handleEnhance}
            disabled={!prompt.trim() || enhancing || loading}
            title="Улучшить промпт с помощью AI"
            className="p-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-sky-400 disabled:opacity-40 text-xs font-semibold shrink-0"
          >
            {enhancing ? '...' : '✨ ТЗ'}
          </button>

          <textarea
            rows={1}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleGenerate();
              }
            }}
            placeholder={
              versions.length > 0
                ? `Что доработать в ${activeVersion?.label || 'v1'}?`
                : 'Опиши идею Mini App...'
            }
            className="flex-1 resize-none rounded-xl bg-[#121216] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-sky-400 max-h-32"
          />

          <button
            type="submit"
            disabled={!prompt.trim() || loading}
            className="px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-zinc-950 font-semibold text-sm shrink-0 transition"
          >
            {loading ? '...' : 'Создать'}
          </button>
        </div>
      </form>

      {showBilling && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#121216] border border-white/10 rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base">Баланс и промокоды</h2>
              <button
                onClick={() => {
                  setShowBilling(false);
                  setPromoMsg('');
                }}
                className="text-zinc-400 hover:text-white text-sm px-2 py-1"
              >
                ✕
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-zinc-950 border border-white/5 flex items-center justify-between">
              <div>
                <div className="text-xs text-zinc-400">Доступно генераций</div>
                <div className="text-xl font-bold text-sky-400">⚡ {profile.std_credits}</div>
              </div>
              <div className="text-right text-[11px] text-zinc-500">
                Аккаунт: {tgUser ? `@${tgUser.username || tgUser.id}` : savedEmail}
              </div>
            </div>

            <form onSubmit={handleRedeemPromo} className="space-y-2">
              <label className="text-xs text-zinc-400">Активировать промокод из канала</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  placeholder="Например: SYNTAX0PRO"
                  className="flex-1 px-3 py-2 rounded-xl bg-zinc-950 border border-white/10 text-sm text-white uppercase focus:outline-none focus:border-sky-400"
                />
                <button
                  type="submit"
                  disabled={promoLoading || !promoInput.trim()}
                  className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-zinc-950 font-semibold text-xs disabled:opacity-40"
                >
                  {promoLoading ? '...' : 'Ввести'}
                </button>
              </div>
              {promoMsg && <div className="text-xs pt-1">{promoMsg}</div>}
            </form>

            <div className="space-y-2 pt-2 border-t border-white/10">
              <div className="text-xs text-zinc-400">Пополнить пакет генераций</div>
              <div className="grid grid-cols-2 gap-2">
                <a
                  href="https://t.me"
                  target="_blank"
                  rel="noreferrer"
                  className="p-3 rounded-2xl bg-zinc-950 hover:bg-zinc-900 border border-white/10 block"
                >
                  <div className="font-bold text-sm text-white">15 генераций</div>
                  <div className="text-xs text-sky-400 mt-0.5">290 ₽ / 150 Stars</div>
                </a>
                <a
                  href="https://t.me"
                  target="_blank"
                  rel="noreferrer"
                  className="p-3 rounded-2xl bg-zinc-950 hover:bg-zinc-900 border border-sky-400/30 block"
                >
                  <div className="font-bold text-sm text-white">50 генераций</div>
                  <div className="text-xs text-sky-400 mt-0.5">790 ₽ / 450 Stars</div>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
