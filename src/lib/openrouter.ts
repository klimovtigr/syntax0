const GENERATE_ENDPOINT = '/api/generate';

const SYSTEM_PROMPT = `Ты — ведущий продуктовый дизайнер и senior frontend-разработчик Telegram Mini Apps.
Твоя задача — создавать визуально потрясающие, полностью рабочие однофайловые HTML5-приложения уровня топовых продуктов (Linear, Vercel, Apple, Telegram Premium).

КРИТИЧЕСКИ ВАЖНЫЕ ПРАВИЛА ДИЗАЙНА И КОДА:
1. Верни ТОЛЬКО чистый HTML5-код (начинается с <!DOCTYPE html>, заканчивается </html>). Без markdown-ограждений и без пояснений.
2. ОБЯЗАТЕЛЬНО напиши богатый, полноценный CSS внутри тега <style> (не полагайся только на внешние CDN — дублируй базовый сброс, тёмный фон #0B0E14, карточки #151A23 с тонкой рамкой 1px solid rgba(255,255,255,0.08), скругления 16px, красивые кнопки с градиентами и тенями, современную типографику system-ui / Inter, отступы, анимации нажатия transform: scale(0.97)). Также подключи <script src="https://tailwindcss.com"></script> и <script src="https://telegram.org"></script>.
3. НИКОГДА не используй стандартные браузерные серые кнопки, белые поля ввода и белый фон страницы! Весь интерфейс обязан быть в глубокой тёмной теме (#0B0E14) с контрастным белым текстом (#F8FAFC) и яркими акцентами (#3B82F6, #8B5CF6, #10B981).
4. Используй аккуратные встроенные SVG-иконки для навигации, кнопок, статусов и карточек.
5. Нижняя навигационная панель (Tab Bar) должна быть закреплена снизу с эффектом размытия (backdrop-filter: blur(12px)) и красивыми SVG-иконками.
6. Интегрируй Telegram WebApp API: window.Telegram?.WebApp?.ready(), expand(), HapticFeedback.impactOccurred('light') при кликах.
7. Реальная интерактивная логика на JavaScript + сохранение в localStorage + предзаполненные реалистичные демо-данные на русском языке, чтобы приложение сразу выглядело живым.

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
          content: `Вот текущая версия приложения:\n\n${opts.previousHtml}\n\nДоработай интерфейс и логику по этому запросу (сохрани дорогой тёмный UI-дизайн): ${opts.prompt}`,
        }
      : {
          role: 'user',
          content: `Создай красивое, современное Telegram Mini App с продуманным тёмным UI-дизайном по заданию:\n\n${opts.prompt}`,
        },
  ];

  const data = await callApi(messages, 0.7, 6000);
  const first = Array.isArray(data?.choices) ? data.choices.at(0) : null;
  const content: string = first?.message?.content ?? '';
  if (!content) throw new Error('Пустой ответ от модели');
  return extractHtml(content);
}

export async function enhancePrompt(brief: string): Promise<string> {
  const messages = [
    {
      role: 'system',
      content: `Ты — продуктовый дизайнер и технический писатель Telegram Mini Apps.
Разверни идею пользователя в чёткое ТЗ на русском языке: укажи экраны, карточки, графики/прогресс-бары, нижнюю навигацию с иконками, тёмную премиальную тему и интерактивные действия. Без markdown, только текст ТЗ до 600 символов.`,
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
