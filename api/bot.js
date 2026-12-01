const TOKEN = '9009636596:AAEo_TyZgAE3QwC1Gpo9kt5ZEE-24RY30og';
const ADMIN_ID = 8333451783;
const SUPABASE_URL = 'https://iezhxgqbfsgkcphnqxel.supabase.co';
const SUPABASE_KEY = 'sb_publishable_PuYCqjk--W0PIVGSY86uug_t0mwqWiF';

const PACKAGES = {
  std15: { title: '15 Базовых генераций (Claude Haiku)', desc: 'Быстрая генерация Telegram Mini Apps в Syntax0', stars: 150, field: 'std_credits', amount: 15 },
  pro10: { title: '10 Pro генераций (Claude Sonnet)', desc: 'Максимальное качество UI и логики в Syntax0', stars: 250, field: 'pro_credits', amount: 10 },
};

async function addCredits(accountKey, field, amount) {
  const q = `s0_users?account_key=eq.${encodeURIComponent(accountKey)}&select=*`;
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${q}`, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
  });
  const rows = await r.json();
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const user = rows;
  const nextVal = Number(user[field] || 0) + Number(amount);
  const upd = await fetch(`${SUPABASE_URL}/rest/v1/s0_users?account_key=eq.${encodeURIComponent(accountKey)}`, {
    method: 'PATCH',
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
    body: JSON.stringify({ [field]: nextVal }),
  });
  const updRows = await upd.json();
  return Array.isArray(updRows) ? updRows : user;
}

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  try {
    const tgHost = ['api', 'telegram', 'org'].join('.');
    const tgBase = 'https://' + tgHost + '/bot' + TOKEN.trim();
    const appUrl = 'https://' + ['syntax0', 'vercel', 'app'].join('.');
    const tgLink = 'https://' + ['t', 'me'].join('.') + '/';
    const myHook = appUrl + '/api/bot';

    const callTg = async (method, payload) => {
      const r = await fetch(tgBase + '/' + method, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return r.json();
    };

    if (req.method === 'GET') {
      const data = await callTg('setWebhook', { url: myHook, drop_pending_updates: true });
      return res.status(200).json(data);
    }

    if (req.method !== 'POST') return res.status(200).json({ ok: true });
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};

    // Создание счёта на оплату Telegram Stars из Mini App
    if (body.action === 'create_invoice') {
      const pkg = PACKAGES[body.pkg];
      const accountKey = String(body.account_key || '').trim();
      if (!pkg || !accountKey) return res.status(400).json({ error: 'Неверный пакет или аккаунт' });

      const inv = await callTg('createInvoiceLink', {
        title: pkg.title,
        description: pkg.desc,
        payload: JSON.stringify({ account_key: accountKey, pkg: body.pkg }),
        provider_token: '',
        currency: 'XTR',
        prices: [{ label: pkg.title, amount: pkg.stars }],
      });
      if (!inv.ok) return res.status(400).json({ error: inv.description || 'Ошибка создания счёта Stars' });
      return res.status(200).json({ url: inv.result });
    }

    // Подтверждение перед оплатой Stars
    if (body.pre_checkout_query) {
      await callTg('answerPreCheckoutQuery', {
        pre_checkout_query_id: body.pre_checkout_query.id,
        ok: true,
      });
      return res.status(200).json({ ok: true });
    }

    const message = body.message;
    const callback_query = body.callback_query;

    // Успешная оплата Stars -> мгновенно начисляем кредиты в Supabase
    if (message && message.successful_payment) {
      const meta = JSON.parse(message.successful_payment.invoice_payload || '{}');
      const pkg = PACKAGES[meta.pkg];
      if (pkg && meta.account_key) {
        const updated = await addCredits(meta.account_key, pkg.field, pkg.amount);
        await callTg('sendMessage', {
          chat_id: message.chat.id,
          text: `✅ <b>Оплата прошла успешно!</b>\nНачислено: <b>+${pkg.amount}</b> (${pkg.title}).\n\nТекущий баланс: ⚡ ${updated?.std_credits ?? '?'} · 💎 ${updated?.pro_credits ?? '?'}`,
          parse_mode: 'HTML',
        });
      }
      return res.status(200).json({ ok: true });
    }

    // Админ-команда для выдачи генераций после оплаты переводом: /give tg_12345 std 15
    if (message && message.from && message.from.id === ADMIN_ID && message.text && message.text.startsWith('/give')) {
      const parts = message.text.trim().split(/\s+/);
      const targetKey = parts;
      const tierArg = parts;
      const count = Number(parts);
      if (!targetKey || !['std', 'pro'].includes(tierArg) || !count) {
        await callTg('sendMessage', {
          chat_id: message.chat.id,
          text: 'Формат команды:\n<code>/give tg_123456789 std 15</code>\nили\n<code>/give mail_user@mail.ru pro 10</code>',
          parse_mode: 'HTML',
        });
        return res.status(200).json({ ok: true });
      }
      const field = tierArg === 'pro' ? 'pro_credits' : 'std_credits';
      const updated = await addCredits(targetKey, field, count);
      await callTg('sendMessage', {
        chat_id: message.chat.id,
        text: updated
          ? `✅ Начислено <b>+${count} ${tierArg.toUpperCase()}</b> для <code>${targetKey}</code>.\nНовый баланс: ⚡ ${updated.std_credits} · 💎 ${updated.pro_credits}`
          : `❌ Аккаунт <code>${targetKey}</code> не найден в базе.`,
        parse_mode: 'HTML',
      });
      return res.status(200).json({ ok: true });
    }

    if (message && message.text && message.text.trim().toLowerCase().indexOf('/start') === 0) {
      await callTg('sendPhoto', {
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
      await callTg('answerCallbackQuery', { callback_query_id: callback_query.id });
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    return res.status(200).json({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}
