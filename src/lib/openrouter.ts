const GENERATE_ENDPOINT = '/api/generate';

const SYSTEM_PROMPT = `Ты — главный AI-архитектор и продуктовый дизайнер уровня Vercel v0.
Твоя задача — создавать безупречные, компактные и на 100% рабочие однофайловые HTML5-приложения (Telegram Mini Apps).

ЖЁСТКИЕ ПРАВИЛА КАЧЕСТВА (НАРУШЕНИЕ ЗАПРЕЩЕНО):
1. Верни ТОЛЬКО чистый валидный HTML5 (начинается с <!DOCTYPE html> и ОБЯЗАТЕЛЬНО заканчивается закрывающим </html> с полностью дописанным тегом <script>). Никакого markdown.
2. КОМПАКТНОСТЬ КОДА И 100% РАБОЧИЙ JS: Пиши лаконичный, чистый JavaScript без лишней воды, чтобы весь код гарантированно поместился в ответ и НИ ОДНА кнопка не осталась мёртвой. Все обработчики кликов вешай через addEventListener или прямые функции в window, проверяй работу каждого элемента.
3. ДИЗАЙН УРОВНЯ VERCEL v0 / SHADCN UI:
   - Фон страницы: глубокий чёрный #09090B.
   - Контейнер приложения: строго по центру max-w-[430px] mx-auto min-h-screen bg-[#09090B] border-x border-zinc-800/80 flex flex-col (чтобы даже на широком мониторе интерфейс выглядел как идеальный мобильный экран, а не растягивался в бесконечную ширину!).
   - Карточки: #111114 или #0F172A, тонкая рамка 1px solid rgba(255,255,255,0.08), скругление 16px, внутренние отступы 16px.
   - Типографика: подключи Google Fonts Inter и JetBrains Mono; для всех цифр и счёта используй font-variant-numeric: tabular-nums.
   - Кнопки: активное нажатие active:scale-95 transition-all, чёткая иерархия (главная кнопка яркая акцентная, второстепенные — тёмные с тонкой рамкой border-zinc-800).
4. Подключи <script src="https://tailwindcss.com"></script> и <script src="https://telegram.org"></script>. Также продублируй базовые стили в <style>, чтобы интерфейс выглядел идеально мгновенно.
5. Интегрируй window.Telegram?.WebApp?.ready(), expand() и безопасный вызов HapticFeedback (через try/catch, чтобы в обычном браузере ничего не падало!).
6. Реальное управление состоянием + сохранение в localStorage + живые интерактивные данные на русском языке.

Верни ТОЛЬКО готовый HTML-код.`;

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
          content: `Вот текущая версия приложения:\n\n${opts.previousHtml}\n\nПеределай и улучши приложение по запросу (дизайн строго как Vercel v0 в мобильном контейнере max-w-[430px], весь JS должен быть полностью дописан и работать): ${opts.prompt}`,
        }
      : {
          role: 'user',
          content: `Создай Telegram Mini App в стиле Vercel v0 / shadcn UI (строго в мобильном контейнере max-w-[430px] по центру, весь JavaScript должен быть полностью дописан до </html> и все кнопки должны работать) по заданию:\n\n${opts.prompt}`,
        },
  ];

  const data = await callApi(messages, 0.5, 8000);
  const first = Array.isArray(data?.choices) ? data.choices.at(0) : null;
  const content: string = first?.message?.content ?? '';
  if (!content) throw new Error('Пустой ответ от модели');
  return extractHtml(content);
}

export async function enhancePrompt(brief: string): Promise<string> {
  const messages = [
    {
      role: 'system',
      content: `Ты — продуктовый дизайнер Vercel v0. Разверни идею в чёткое ТЗ для Telegram Mini App на русском языке: экраны, карточки, кнопки управления, нижняя навигация, тёмный стиль shadcn/v0. Без markdown, до 600 символов.`,
    },
    { role: 'user', content: brief },
  ];

  const data = await callApi(messages, 0.5, 1000);
  const first = Array.isArray(data?.choices) ? data.choices.at(0) : null;
  const content: string = first?.message?.content ?? '';
  return content.trim() || brief;
}

async function callApi(
  messages: Array<{ role: string; content: string }>,
  temperature: number,
  maxTokens: number,
) {
  const resp = await fetch(GENERATE_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, temperature, max_tokens: maxTokens }),
  });

  const text = await resp.text();
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status}: ${text.slice(0, 200)}`);
  }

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
  const doctypeIdx = html.toLowerCase().indexOf('<!doctype html');
  if (doctypeIdx > 0) html = html.slice(doctypeIdx);
  return html;
}
