const GENERATE_ENDPOINT = '/api/generate';

const SYSTEM_PROMPT = `Ты — ведущий продуктовый дизайнер и senior frontend-разработчик уровня Vercel v0.
Твоя задача — создавать визуально безупречные, современные и на 100% интерактивные однофайловые HTML5-приложения (Telegram Mini Apps).

ОБЯЗАТЕЛЬНЫЕ СТАНДАРТЫ:
1. Верни ТОЛЬКО чистый HTML5 (начинается с <!DOCTYPE html> и ОБЯЗАТЕЛЬНО заканчивается </html> с полностью дописанным <script>). Без markdown.
2. ДИЗАЙН УРОВНЯ VERCEL v0 / LINEAR / APPLE:
   - Глубокий тёмный фон #09090B, основной контейнер строго по центру: max-w-[430px] mx-auto min-h-screen bg-[#09090B] border-x border-zinc-800/80 flex flex-col relative pb-24.
   - Карточки: bg-[#121216] с тонкой обводкой border border-white/10, скругление rounded-2xl, тени shadow-lg, мягкие неоновые акценты.
   - Подключи <script src="https://tailwindcss.com"></script> и шрифт Inter + JetBrains Mono (для цифр используй tabular-nums).
   - Используй чёткие встроенные <svg> иконки, стеклянную нижнюю навигацию (backdrop-blur-xl bg-zinc-950/85 border-t border-white/10) и отклик кнопок active:scale-95.
3. 100% РАБОЧИЙ JAVASCRIPT:
   - Весь JS пиши в самом низу перед </body>.
   - Привязывай события через делегирование кликов на document, чтобы каждая кнопка, вкладка, модальное окно и форма работали мгновенно.
   - Все данные сохраняй в localStorage и сразу заполняй приложение красивыми реалистичными данными на русском языке.`;

const TG_SHIM = `<script>
(function(){
  var f=function(){};
  var h={impactOccurred:f,notificationOccurred:f,selectionChanged:f};
  window.Telegram=window.Telegram||{};
  window.Telegram.WebApp=Object.assign({ready:f,expand:f,close:f,HapticFeedback:h,MainButton:{setText:f,show:f,hide:f,onClick:f},BackButton:{show:f,hide:f,onClick:f},initDataUnsafe:{user:{first_name:'Игрок',username:'player'}}},window.Telegram.WebApp||{});
  if(!window.Telegram.WebApp.HapticFeedback)window.Telegram.WebApp.HapticFeedback=h;
})();
</script>`;

export interface GenerateOptions {
  prompt: string;
  previousHtml?: string;
}

export async function generateHtml(opts: GenerateOptions): Promise<string> {
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    opts.previousHtml
      ? {
          role: 'user',
          content: `Текущая версия HTML:\n\n${opts.previousHtml}\n\nВнеси точечные правки, сохрани весь рабочий функционал и сделай дизайн ещё чище:\n${opts.prompt}`,
        }
      : {
          role: 'user',
          content: `Создай премиальное Telegram Mini App в стиле Vercel v0 (строго в мобильном контейнере max-w-[430px] по центру, весь JS дописан до </html>, все кнопки работают) по заданию:\n\n${opts.prompt}`,
        },
  ];

  const data = await callApi(messages, 0.6, 16384);
  const content: string = data?.choices?.[0]?.message?.content ?? '';
  if (!content) throw new Error('Пустой ответ от модели');
  return extractHtml(content);
}

export async function enhancePrompt(brief: string): Promise<string> {
  const messages = [
    {
      role: 'system',
      content: 'Ты — продуктовый дизайнер Vercel v0. Разверни идею в чёткое ТЗ для Telegram Mini App на русском языке: экраны, карточки, нижняя навигация, тёмный дизайн. Без markdown, до 500 символов.',
    },
    { role: 'user', content: brief },
  ];
  const data = await callApi(messages, 0.5, 800);
  return (data?.choices?.[0]?.message?.content ?? '').trim() || brief;
}

async function callApi(messages: Array<{ role: string; content: string }>, temperature: number, maxTokens: number) {
  const resp = await fetch(GENERATE_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, temperature, max_tokens: maxTokens }),
  });
  const text = await resp.text();
  if (!resp.ok) throw new Error(`HTTP ${resp.status}: ${text.slice(0, 180)}`);
  const data = JSON.parse(text);
  if (data?.error) throw new Error(String(data.error));
  return data;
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
  return html.includes('<head>') ? html.replace('<head>', `<head>\n${TG_SHIM}`) : `${TG_SHIM}\n${html}`;
}
