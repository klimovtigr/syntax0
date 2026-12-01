const TOKEN = '9009636596:AAEVi6OGFIRMT5RPefYs20VWSn_tVPHbKiM';

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  try {
    const tgBase = ['https://telegram.org', 'bot' + TOKEN].join('/');

    if (req.method === 'GET') {
      const r = await fetch(tgBase + '/setWebhook?url=https://vercel.app');
      const data = await r.json();
      return res.status(200).json({ step: 'webhook_setup', telegram: data });
    }

    if (req.method !== 'POST') return res.status(200).json({ ok: true });
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const message = body.message;
    const callback_query = body.callback_query;

    const send = (method, payload) =>
      fetch(tgBase + '/' + method, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

    if (message && message.text && message.text.indexOf('/start') === 0) {
      await send('sendMessage', {
        chat_id: message.chat.id,
        text:
          '<a href="https://vercel.app">&#8205;</a>' +
          '⚡ <b>Syntax0 — AI-конструктор Telegram Mini Apps.</b>\n\n' +
          'Опиши идею в двух словах — за 20 секунд нейросеть соберёт готовое приложение в тёмном стиле и выдаст ссылку для запуска.\n\n' +
          '• Сборка из текста без кода\n' +
          '• Версии v1 / v2 и просмотр кода\n' +
          '• Деплой по ссылке в 1 клик\n\n' +
          'Жми кнопку ниже, чтобы создать первое приложение 👇',
        parse_mode: 'HTML',
        link_preview_options: {
          is_disabled: false,
          url: 'https://vercel.app',
          prefer_large_media: true,
          show_above_text: true,
        },
        reply_markup: {
          inline_keyboard: [
            [{ text: 'Создать проект 🚀', web_app: { url: 'https://vercel.app' } }],
            [{ text: 'Акции и Новости 🔔', url: 'https://t.me' }],
            [{ text: 'Помощь ⚙️', url: 'https://t.me' }],
          ],
        },
      });
    }

    if (callback_query) {
      await send('answerCallbackQuery', { callback_query_id: callback_query.id });
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    return res.status(200).json({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}
