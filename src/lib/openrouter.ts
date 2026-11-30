const GENERATE_ENDPOINT = '/api/edge-generate';

const SYSTEM_PROMPT = `Ты — продвинутый AI-генератор production-ready Telegram Mini Apps.
Генерируй глубокие, полностью функциональные приложения с чистой архитектурой, реальным управлением состоянием, и нулём заглушек-плейсхолдеров.

ОБЯЗАТЕЛЬНЫЕ ТРЕБОВАНИЯ:
1. Только чистый runnable однофайловый HTML5 (<!DOCTYPE html> ... </html>), ноль markdown-ограждений, ноль объяснений.
2. Подключи Tailwind CSS через CDN: <script src="https://tailwindcss.com"></script>
3. Подключи Telegram WebApp: <script src="https://telegram.org"></script>
4. Интерфейс на русском языке, тёмная тема, современный минималистичный дизайн.
5. Используй Telegram WebApp theme variables: --tg-theme-bg-color, --tg-theme-text-color, --tg-theme-hint-color, --tg-theme-link-color, --tg-theme-button-color, --tg-theme-button-text-color, --tg-theme-secondary-bg-color.
6. Интегрируй HapticFeedback (tg.HapticFeedback.impactOccurred / notificationOccurred / selectionChanged) для всех интерактивных действий.
7. Реальное управление состоянием: переменные, объекты, localStorage для персистентности. Никаких TODO, никаких "placeholder", никаких пустых функций.
8. Весь интерактивный JavaScript должен быть полностью реализован: обработчики событий, валидация, анимации, переходы между экранами.
9. Адаптивный дизайн под mobile-first viewport, но корректно работающий и на tablet/wide.
10. Код должен быть чистым, хорошо структурированным, с осмысленными именами переменных и функций.
11. Дизайн в стиле современных продуктов (Vercel, Linear, Notion): чёткая типографика, достаточные отступы, плавные transition, тонкие границы, внимание к деталям.

Верни ТОЛЬКО HTML-код. Больше ничего.`;

export interface GenerateOptions {
  prompt: string;
  previousHtml?: string;
}

export async function generateHtml(opts: GenerateOptions): Promise<string> {
  const messages: Array<{ role: string; content: string }> = [
    { role: 'system', content: SYSTEM_PROMPT },
  ];

  if (opts.previousHtml) {
    messages.push({
      role: 'user',
      content: `Вот текущая версия приложения:\n\n${opts.previousHtml}\n\nВнеси изменения согласно этому ТЗ: ${opts.prompt}`,
    });
  } else {
    messages.push({
      role: 'user',
      content: `Создай Telegram Mini App по следующему техническому заданию:\n\n${opts.prompt}`,
    });
  }

  const data = await callApi(messages, 0.7, 6000);
  const first = Array.isArray(data?.choices) ? data.choices.at(0) : null;
  const content: string = first?.message?.content ?? '';
  if (!content) throw new Error('Пустой ответ от модели');
  return extractHtml(content);
}

export async function enhancePrompt(brief: string): Promise<string> {
  const messages: Array<{ role: string; content: string }> = [
    {
      role: 'system',
      content: `Ты — технический писатель для Telegram Mini App разработчиков.
Пользователь даст краткую идею. Разверни её в детальное техническое задание на русском языке.
Включи: описание экранов, ключевые компоненты, логику взаимодействия, состояние и данные, Telegram-специфичные функции (HapticFeedback, theme variables, MainButton/BackButton если уместно).
Формат: структурированный текст с разделами. Без markdown-ограждений. Только текст ТЗ. Максимум 600 символов.`,
    },
    { role: 'user', content: brief },
  ];

  const data = await callApi(messages, 0.4, 1200);
  const first = Array.isArray(data?.choices) ? data.choices.at(0) : null;
  const content: string = first?.message?.content ?? '';
  return content.trim() || brief;
}

async function callApi(
  messages: Array<{ role: string; content: string }>,
  temperature: number,
  maxTokens: number,
): Promise<{ choices?: Array<{ message?: { content?: string } }> }> {
  const resp = await fetch(GENERATE_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, temperature, max_tokens: maxTokens }),
  });

  if (!resp.ok) {
    const txt = await resp.text().catch(() => '');
    throw new Error(`Generate ${resp.status}: ${txt.slice(0, 200)}`);
  }

  const data = await resp.json();
  if (data?.error) throw new Error(data.error);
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
