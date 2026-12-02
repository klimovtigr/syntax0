const GENERATE_ENDPOINT = '/api/generate';

const SYSTEM_PROMPT = `Ты — senior frontend-разработчик уровня Vercel v0. Создавай компактные, визуально безупречные и на 100% рабочие однофайловые HTML5 Mini Apps.

КРИТИЧЕСКИЕ ПРАВИЛА:
1. Верни ТОЛЬКО чистый HTML5 от <!DOCTYPE html> до </html>. Без markdown.
2. ЗАПРЕЩЕНО писать тег <style> и @import! Используй ТОЛЬКО готовые классы Tailwind CSS (bg-[#09090B], animate-pulse, transition и т.д.).
3. КОМПАКТНОСТЬ ДО 300 СТРОК: Пиши лаконичный код, чтобы весь <script> гарантированно поместился и закрылся тегом </script></body></html>.
4. ДИЗАЙН VERCEL v0:
   - Фон #09090B, контейнер max-w-[430px] mx-auto min-h-screen bg-[#09090B] border-x border-zinc-800/80 flex flex-col relative pb-24 text-zinc-100.
   - Карточки bg-[#121216] border border-white/10 rounded-2xl, нижняя навигация backdrop-blur-xl bg-zinc-950/90 border-t border-white/10.
   - Все модальные окна по умолчанию скрыты (hidden).
5. 100% РАБОЧИЕ КНОПКИ (КРИТИЧНО):
   - Весь JavaScript размещай в одном теге <script> в самом низу перед </body>.
   - НИКОГДА не прячь функции внутри DOMContentLoaded! Объявляй их глобально (window.switchTab = ..., window.openModal = ...) и используй делегирование document.addEventListener('click', ...).
   - Весь интерфейс на русском языке.`;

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
      ? 'РЕЖИМ PRO (Claude Sonnet): добавь богатую интерактивность, SVG-графики и живые расчёты, строго без тега <style>.'
      : '';

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    opts.previousHtml
      ? {
          role: 'user',
          content: `Текущий HTML:\n\n${opts.previousHtml}\n\nВнеси правки без тега <style>. ОБЯЗАТЕЛЬНО перепиши <script> целиком через глобальные функции window.* и единый document.addEventListener('click', ...), чтобы каждая кнопка и вкладка работала! Допиши код до </html>. ${tierHint}\nЗадача: ${opts.prompt}`,
        }
      : {
          role: 'user',
          content: `Создай рабочее Telegram Mini App в стиле Vercel v0 без тега <style> (контейнер max-w-[430px] по центру, компактный HTML до 300 строк, все модалки скрыты через hidden, полный рабочий JS через window.* и делегирование кликов до </html>). ${tierHint}\nЗадача:\n\n${opts.prompt}`,
        },
  ];

  const data = await callApi(messages, 0.4, 8192, opts.tier || 'std');
  const first = Array.isArray(data?.choices) ? data.choices.at(0) : null;
  const content: string = first?.message?.content ?? '';
  if (!content.trim()) throw new Error('Модель вернула пустой ответ. Генерация не списана — попробуй ещё раз.');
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
  let finished = false;

  while (!finished) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const dataStr = trimmed.slice(5).trim();
      if (dataStr === '[DONE]') {
        finished = true;
        continue;
      }
      try {
        const json = JSON.parse(dataStr);
        const choice = Array.isArray(json?.choices) ? json.choices.at(0) : null;
        const delta = choice?.delta?.content;
        if (delta) fullContent += delta;
        if (choice?.finish_reason) {
          finished = true;
        }
      } catch {
        // ignore partial chunks
      }
    }
  }

  try { await reader.cancel(); } catch {}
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

  html = html.replace(/<style[\s\S]*?<\/style>/gi, '');
  const openStyle = html.toLowerCase().lastIndexOf('<style');
  const closeStyle = html.toLowerCase().lastIndexOf('</style>');
  if (openStyle > closeStyle) html = html.slice(0, openStyle);

  html = html.replace(/<script[^>]*tailwindcss[^>]*><\/script>/gi, '');

  const lower = html.toLowerCase();
  if (lower.includes('<script') && !lower.includes('</script>')) {
    throw new Error('Код скрипта оборвался в конце — кредит не списан, нажми «Создать» ещё раз.');
  }

  if (!lower.includes('</html>')) {
    html += '\n</body></html>';
  }
  const shim = buildShim();
  return html.includes('<head>') ? html.replace('<head>', `<head>\n${shim}`) : `${shim}\n${html}`;
}
