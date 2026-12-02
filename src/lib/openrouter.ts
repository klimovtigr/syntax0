const GENERATE_ENDPOINT = '/api/generate';

const SYSTEM_PROMPT = `Ты — ведущий продуктовый дизайнер и frontend-разработчик уровня Vercel v0 / Linear. Создавай визуально дорогие, плавные и на 100% рабочие однофайловые HTML5 Telegram Mini Apps.

КРИТИЧЕСКИЕ ПРАВИЛА:
1. Верни ТОЛЬКО чистый HTML5 от <!DOCTYPE html> до </html>. Без markdown-обёрток.
2. НЕ используй Tailwind и НЕ подключай внешние CSS/JS библиотеки — в страницу уже вшит готовый премиальный UI-кит (классы: .app, .header, .card, .card-glow, .btn, .btn-primary, .btn-ghost, .btn-circle, .input, .badge, .badge-green, .badge-purple, .grid-2, .grid-4, .row, .between, .muted, .nav-bottom, .nav-item, .active, .modal, .hidden, .pill, .tabs, .tab). Можешь добавлять компактный <style> (до 25 строк) только для кастомных анимаций или цветов.
3. КОМПАКТНОСТЬ И ЗАВЕРШЁННОСТЬ: Пиши чистый, модульный JavaScript в одном теге <script> перед </body>. Все повторяющиеся элементы (карточки монет, транзакции, кейсы, товары) храни в массивах JS и рендери через функции. Обязательно допиши код до </html>!
4. КАЧЕСТВО ПРОДУКТА:
   - Никаких заглушек: каждая кнопка, вкладка, фильтр, форма отправки, обмен или покупка должны реально работать, пересчитывать баланс/данные и сохранять состояние в localStorage.
   - Используй аккуратные inline SVG-иконки (20x20px) и интерактивные SVG-графики с градиентной заливкой.
   - Все модальные окна по умолчанию имеют класс "modal hidden".
   - Весь интерфейс и тестовые данные на живом русском языке.`;

function buildShim(): string {
  return `<style>
  :root { --bg:#09090b; --card:#121217; --card2:#18181f; --border:rgba(255,255,255,0.09); --text:#f4f4f5; --muted:#8e8ea0; --accent:#38bdf8; --accent2:#8b5cf6; --green:#10b981; --red:#ef4444; }
  * { box-sizing:border-box; -webkit-tap-highlight-color:transparent; }
  html, body { margin:0; padding:0; background:var(--bg); color:var(--text); font-family:-apple-system,BlinkMacSystemFont,'Inter',sans-serif; font-size:14px; line-height:1.45; }
  .app { max-width:430px; margin:0 auto; min-height:100vh; background:radial-gradient(circle at 50% -10%, rgba(56,189,248,0.16), transparent 45%), var(--bg); border-left:1px solid var(--border); border-right:1px solid var(--border); padding:16px 16px 88px; position:relative; }
  .header { display:flex; align-items:center; justify-content:space-between; margin-bottom:16px; }
  .card { background:var(--card); border:1px solid var(--border); border-radius:20px; padding:16px; margin-bottom:12px; }
  .card-glow { background:linear-gradient(145deg, rgba(56,189,248,0.12), rgba(139,92,246,0.08)), var(--card); border:1px solid rgba(56,189,248,0.25); border-radius:22px; padding:18px; margin-bottom:14px; }
  .row { display:flex; align-items:center; gap:10px; }
  .between { display:flex; align-items:center; justify-content:space-between; gap:10px; }
  .grid-2 { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
  .grid-4 { display:grid; grid-template-columns:repeat(4,1fr); gap:8px; }
  .btn { display:inline-flex; align-items:center; justify-content:center; gap:6px; padding:11px 16px; border-radius:14px; border:1px solid var(--border); background:var(--card2); color:var(--text); font-weight:600; font-size:13px; cursor:pointer; transition:transform .15s, opacity .15s; }
  .btn:active { transform:scale(0.97); }
  .btn-primary { background:linear-gradient(135deg, #38bdf8, #818cf8); color:#09090b; border:none; }
  .btn-ghost { background:transparent; border:1px solid var(--border); color:var(--muted); }
  .btn-circle { width:48px; height:48px; border-radius:50%; background:var(--card2); border:1px solid var(--border); color:var(--text); display:flex; align-items:center; justify-content:center; margin:0 auto 6px; cursor:pointer; }
  .input, select { width:100%; background:#0d0d12; border:1px solid var(--border); border-radius:14px; padding:11px 14px; color:var(--text); font-size:14px; outline:none; }
  .input:focus { border-color:var(--accent); }
  .badge { display:inline-flex; align-items:center; padding:3px 9px; border-radius:999px; font-size:11px; font-weight:600; background:rgba(56,189,248,0.14); color:#7dd3fc; }
  .badge-green { background:rgba(16,185,129,0.15); color:#34d399; }
  .badge-purple { background:rgba(139,92,246,0.18); color:#c4b5fd; }
  .tabs { display:flex; gap:6px; background:#111116; padding:4px; border-radius:14px; border:1px solid var(--border); margin-bottom:12px; }
  .tab { flex:1; text-align:center; padding:7px 10px; border-radius:10px; font-size:12px; font-weight:600; color:var(--muted); cursor:pointer; border:none; background:transparent; }
  .tab.active { background:var(--card2); color:var(--text); }
  .muted { color:var(--muted); font-size:12px; }
  .nav-bottom { position:fixed; bottom:0; left:50%; transform:translateX(-50%); width:100%; max-width:430px; background:rgba(9,9,11,0.92); backdrop-filter:blur(16px); border-top:1px solid var(--border); display:flex; justify-content:space-around; padding:8px 6px 14px; z-index:40; }
  .nav-item { flex:1; display:flex; flex-direction:column; align-items:center; gap:3px; background:none; border:none; color:var(--muted); font-size:11px; font-weight:500; cursor:pointer; }
  .nav-item.active { color:var(--accent); font-weight:700; }
  .modal { position:fixed; inset:0; background:rgba(0,0,0,0.82); backdrop-filter:blur(6px); display:flex; align-items:flex-end; justify-content:center; z-index:50; padding:12px; }
  .modal-box { width:100%; max-width:430px; background:var(--card); border:1px solid var(--border); border-radius:24px; padding:20px; }
  .hidden { display:none !important; }
  svg { flex-shrink:0; }
</style>
<script>
(function(){
  var f=function(){};
  var h={impactOccurred:f,notificationOccurred:f,selectionChanged:f};
  window.Telegram=window.Telegram||{};
  window.Telegram.WebApp=Object.assign({ready:f,expand:f,close:f,HapticFeedback:h,MainButton:{setText:f,show:f,hide:f,onClick:f},BackButton:{show:f,hide:f,onClick:f},initDataUnsafe:{user:{first_name:'Игрок',username:'player'}}},window.Telegram.WebApp||{});
  if(!window.Telegram.WebApp.HapticFeedback)window.Telegram.WebApp.HapticFeedback=h;
})();
</script>`;
}
export interface GenerateOptions {
  prompt: string;
  previousHtml?: string;
  tier?: 'std' | 'pro';
}

export async function generateHtml(opts: GenerateOptions): Promise<string> {
  const tierHint =
    opts.tier === 'pro'
      ? 'РЕЖИМ PRO (Claude Sonnet): сделай богатый интерактив, плавный SVG-график с градиентом, рабочие модалки (.modal.hidden > .modal-box), живой поиск/фильтры и реальные расчёты!'
      : '';

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    opts.previousHtml
      ? {
          role: 'user',
          content: `Текущий HTML:\n\n${opts.previousHtml}\n\nВнеси правки, используй встроенные классы UI-кита (.app, .card, .card-glow, .btn, .nav-bottom, .modal.hidden) и обязательно допиши код до </html>. ${tierHint}\nЗадача: ${opts.prompt}`,
        }
      : {
          role: 'user',
          content: `Создай Telegram Mini App на встроенном UI-ките (.app, .card, .card-glow, .btn, .btn-primary, .nav-bottom, .modal.hidden). ${tierHint}\nЗадача:\n\n${opts.prompt}`,
        },
  ];

  const data = await callApi(messages, 0.45, 16384, opts.tier || 'std');
  const first = Array.isArray(data?.choices) ? data.choices.at(0) : null;
  const content: string = first?.message?.content ?? '';
  if (!content.trim()) throw new Error('Модель вернула пустой ответ. Попробуй ещё раз.');
  return extractHtml(content);
}

export async function enhancePrompt(brief: string): Promise<string> {
  const messages = [
    {
      role: 'system',
      content: 'Разверни идею в короткое ТЗ для Telegram Mini App на русском: экраны, карточки, нижние вкладки, интерактив. Без markdown, до 400 символов.',
    },
    { role: 'user', content: brief },
  ];
  const data = await callApi(messages, 0.5, 800, 'std');
  const first = Array.isArray(data?.choices) ? data.choices.at(0) : null;
  return (first?.message?.content ?? '').trim() || brief;
}

async function callApi(
  messages: Array<{ role: string; content: string }>,
  temperature: number,
  maxTokens: number,
  tier: 'std' | 'pro'
) {
  const resp = await fetch(GENERATE_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, temperature, max_tokens: maxTokens, tier }),
  });

  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`HTTP ${resp.status}: ${text.slice(0, 180)}`);
  }

  const reader = resp.body?.getReader();
  if (!reader) throw new Error('Нет потока ответа от сервера');

  const decoder = new TextDecoder();
  let fullContent = '';
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const dataStr = trimmed.slice(5).trim();
      if (dataStr === '[DONE]') continue;
      try {
        const json = JSON.parse(dataStr);
        const choice = Array.isArray(json?.choices) ? json.choices.at(0) : null;
        const delta = choice?.delta?.content;
        if (delta) fullContent += delta;
      } catch {
        // ignore partial chunks
      }
    }
  }

  return { choices: [{ message: { content: fullContent } }] };
}

function extractHtml(content: string): string {
  let html = content.trim();
  const fenceStart = html.indexOf('```');
  if (fenceStart !== -1) {
    const firstNewline = html.indexOf('\n', fenceStart);
    const fenceEnd = html.lastIndexOf('```');
    if (firstNewline !== -1 && fenceEnd > firstNewline) {
      html = html.slice(firstNewline + 1, fenceEnd).trim();
    }
  }
  const idx = html.toLowerCase().indexOf('<!doctype html');
  if (idx > 0) html = html.slice(idx);

  html = html.replace(/<script[^>]*tailwindcss[^>]*><\/script>/gi, '');

  const lastStyleOpen = html.toLowerCase().lastIndexOf('<style');
  const lastStyleClose = html.toLowerCase().lastIndexOf('</style>');
  if (lastStyleOpen > lastStyleClose) {
    html += '\n</style>';
  }

  if (!html.toLowerCase().includes('</html>')) {
    html += '\n</script></body></html>';
  }
  const shim = buildShim();
  return html.includes('<head>') ? html.replace('<head>', `<head>\n${shim}`) : `${shim}\n${html}`;
}
