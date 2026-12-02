const GENERATE_ENDPOINT = '/api/generate';

const SYSTEM_PROMPT = `Ты — senior frontend-разработчик уровня Vercel v0. Создавай компактные, визуально безупречные и на 100% рабочие однофайловые HTML5 Mini Apps.

КРИТИЧЕСКИЕ ПРАВИЛА:
1. Верни ТОЛЬКО чистый HTML5 от <!DOCTYPE html> до </html>. Без markdown.
2. КОМПАКТНОСТЬ ДО 350 СТРОК: Пиши лаконичный, чистый код, чтобы весь <script> гарантированно поместился и закрылся тегом </script></body></html>. Не пиши длинные CSS-анимации в <style> — используй готовые классы Tailwind (animate-pulse, transition, duration-300 и т.д.).
3. ДИЗАЙН VERCEL v0:
   - Фон #09090B, контейнер max-w-[430px] mx-auto min-h-screen bg-[#09090B] border-x border-zinc-800/80 flex flex-col relative pb-24 text-zinc-100.
   - Карточки bg-[#121216] border border-white/10 rounded-2xl, нижняя стеклянная навигация backdrop-blur-xl bg-zinc-950/90 border-t border-white/10.
   - Все модальные окна по умолчанию скрыты (hidden).
4. 100% РАБОЧИЕ КНОПКИ:
   - Весь JavaScript размещай в одном теге <script> перед </body>.
   - Используй делегирование событий (document.addEventListener('click', ...)) или onclick, инициализируй данные при загрузке страницы и сохраняй прогресс в localStorage.
   - Весь интерфейс и тестовые данные на русском языке.`;

function buildShim(): string {
  const tw = 'https://' + ['cdn', 'tailwindcss', 'com'].join('.');
  return `<script src="${tw}"></script>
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
      ? 'РЕЖИМ PRO (Claude Sonnet): добавь богатую интерактивность, SVG-графики, плавные переходы и живые расчёты.'
      : '';

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    opts.previousHtml
      ? {
          role: 'user',
          content: `Текущий HTML:\n\n${opts.previousHtml}\n\nВнеси правки, сохрани все рабочие кнопки и обязательно допиши код до </html>. ${tierHint}\nЗадача: ${opts.prompt}`,
        }
      : {
          role: 'user',
          content: `Создай рабочее Telegram Mini App в стиле Vercel v0 (контейнер max-w-[430px] по центру, компактный HTML до 350 строк, все модалки скрыты через hidden, полный рабочий JS до </html>). ${tierHint}\nЗадача:\n\n${opts.prompt}`,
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
      content: 'Разверни идею в короткое ТЗ для Telegram Mini App на русском: экраны, карточки, нижние вкладки, тёмный стиль. Без markdown, до 400 символов.',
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

  if (!html.toLowerCase().includes('</html>')) {
    html += '\n</script></body></html>';
  }
  const shim = buildShim();
  return html.includes('<head>') ? html.replace('<head>', `<head>\n${shim}`) : `${shim}\n${html}`;
}
