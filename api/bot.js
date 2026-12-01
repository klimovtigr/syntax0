const TOKEN = '9009636596:AAEo_TyZgAE3QwC1Gpo9kt5ZEE-24RY30og';

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  try {
    const tgHost = ['api', 'telegram', 'org'].join('.');
    const tgBase = 'https://' + tgHost + '/bot' + TOKEN.trim();
    const appUrl = 'https://' + ['syntax0', 'vercel', 'app'].join('.');
    const tgLink = 'https://' + ['t', 'me'].join('.') + '/';
    const myHook = appUrl + '/api/bot';

    if (req.method === 'GET') {
      const r = await fetch(
        tgBase + '/setWebhook?url=' + encodeURIComponent(myHook) + '&drop_pending_updates=true'
      );
      const data = await r.json();
      return res.status(200).json(data);
    }

    if (req.method !== 'POST') return res.status(200).json({ ok: true });
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const message = body.message;
    const callback_query = body.callback_query;

    const send = (method, payload) =>
      fetch(tgBase + '/' + method, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

    if (message && message.text && message.text.trim().toLowerCase().indexOf('/start') === 0) {
      await send('sendPhoto', {
        chat_id: message.chat.id,
        photo: appUrl + '/banner.png',
        caption:
          '⚡ <b>Syntax0 — AI-конструктор Telegram Mini Apps.</b>\n\n' +
          'Опиши идею в двух словах — за 20 секунд нейросеть соберёт готовое приложение в тёмном стиле и выдаст ссылку для запуска.\n\n' +
          '• Сборка из текста без кода\n' +
          '• Версии v1 / v2 и просмотр кода\n' +
          '• Деплой по ссылке в 1 клик\n\n' +
          'Жми кнопку ниже, чтобы создать первое приложение 👇',
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [
            [{ text: 'Создать проект 🚀', web_app: { url: appUrl } }],
            [{ text: 'Акции и Новости 🔔', url: tgLink + 'Syntax0_Channel' }],
            [{ text: 'Помощь ⚙️', url: tgLink + 'Syntax0_help' }],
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
