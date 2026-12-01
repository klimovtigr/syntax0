const TOKEN = '9009636596:AAEo_TyZgAE3QwC1Gpo9kt5ZEE-24RY30og';
const SUPABASE_URL = 'https://iezhxgqbfsgkcphnqxel.supabase.co';
const SUPABASE_KEY = 'sb_publishable_PuYCqjk--W0PIVGSY86uug_t0mwqWiF';
const ADMIN_ID = 8333451783;

async function sbFetch(path, options = {}) {
  const resp = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...(options.headers || {}),
    },
  });
  const text = await resp.text();
  try {
    return { ok: resp.ok, data: text ? JSON.parse(text) : null };
  } catch {
    return { ok: resp.ok, data: text };
  }
}

async function addCredits(accountKey, tier, amount) {
  const found = await sbFetch(`s0_users?account_key=eq.${encodeURIComponent(accountKey)}&select=*`);
  const user = Array.isArray(found.data) && found.data.length > 0 ? found.data.at(0) : null;
  const field = tier === 'pro' ? 'pro_credits' : 'std_credits';

  if (!user) {
    const isTg = accountKey.startsWith('tg_');
    const created = await sbFetch('s0_users', {
      method: 'POST',
      body: JSON.stringify({
        account_key: accountKey,
        telegram_id: isTg ? Number(accountKey.replace('tg_', '')) : null,
        email: !isTg ? accountKey.replace('mail_', '') : null,
        std_credits: tier === 'std' ? 2 + amount : 2,
        pro_credits: tier === 'pro' ? amount : 0,
        used_promos: [],
      }),
    });
    return Array.isArray(created.data) ? created.data.at(0) : created.data;
  }

  const updated = await sbFetch(`s0_users?account_key=eq.${encodeURIComponent(accountKey)}`, {
    method: 'PATCH',
    body: JSON.stringify({ [field]: Number(user[field] || 0) + Number(amount) }),
  });
  return Array.isArray(updated.data) ? updated.data.at(0) : updated.data;
}

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  try {
    const tgHost = ['api', 'telegram', 'org'].join('.');
    const tgBase = 'https://' + tgHost + '/bot' + TOKEN.trim();
    const appUrl = 'https://' + ['syntax0', 'vercel', 'app'].join('.');
    const tgLink = 'https://' + ['t', 'me'].join('.') + '/';
    const myHook = appUrl + '/api/bot';

    const send = (method, payload) =>
      fetch(tgBase + '/' + method, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }).then((r) => r.json());

    if (req.method === 'GET') {
      const r = await fetch(tgBase + '/setWebhook?url=' + encodeURIComponent(myHook) + '&drop_pending_updates=true');
      return res.status(200).json(await r.json());
    }

    if (req.method === 'POST' && req.body?.action === 'create_invoice') {
      const { account_key, tier } = req.body;
      const isPro = tier === 'pro';
      const inv = await send('createInvoiceLink', {
        title: isPro ? '10 Pro генераций (Claude Sonnet)' : '15 Базовых генераций (Claude Haiku)',
        description: isPro
          ? 'Мощная генерация сложных интерфейсов, графиков и анимаций'
          : 'Быстрая сборка Telegram Mini Apps в тёмном стиле',
        payload: JSON.stringify({ account_key, tier: isPro ? 'pro' : 'std', amount: isPro ? 10 : 15 }),
        provider_token: '',
        currency: 'XTR',
        prices: [{ label: isPro ? '10 Pro' : '15 Базовых', amount: isPro ? 250 : 150 }],
      });
      if (!inv.ok) return res.status(400).json({ error: inv.description || 'Ошибка создания счёта' });
      return res.status(200).json({ invoice_url: inv.result });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};

    if (body.pre_checkout_query) {
      await send('answerPreCheckoutQuery', { pre_checkout_query_id: body.pre_checkout_query.id, ok: true });
      return res.status(200).json({ ok: true });
    }

    if (body.message?.successful_payment) {
      const info = JSON.parse(body.message.successful_payment.invoice_payload || '{}');
      if (info.account_key && info.tier && info.amount) {
        const updated = await addCredits(info.account_key, info.tier, Number(info.amount));
        await send('sendMessage', {
          chat_id: body.message.chat.id,
          text: `✅ <b>Оплата прошла успешно!</b>\n\nНачислено: <b>+${info.amount} ${info.tier === 'pro' ? '💎 Pro' : '⚡ Базовых'}</b>\nТекущий баланс: ⚡ ${updated?.std_credits ?? 0} · 💎 ${updated?.pro_credits ?? 0}`,
          parse_mode: 'HTML',
        });
      }
      return res.status(200).json({ ok: true });
    }

    const message = body.message;
    const text = (message?.text || '').trim();

    if (text.startsWith('/give') && Number(message?.from?.id) === ADMIN_ID) {
      const parts = text.split(/\s+/);
      const targetKey = parts.at(1) || '';
      const tierArg = (parts.at(2) || '').toLowerCase();
      const qty = parseInt(parts.at(3) || '0', 10);

      if (!targetKey || (tierArg !== 'std' && tierArg !== 'pro') || !qty || qty <= 0) {
        await send('sendMessage', {
          chat_id: message.chat.id,
          text: 'Формат:\n<code>/give tg_8333451783 pro 10</code>\nили\n<code>/give tg_8333451783 std 15</code>',
          parse_mode: 'HTML',
        });
        return res.status(200).json({ ok: true });
      }

      const updated = await addCredits(targetKey, tierArg, qty);
      await send('sendMessage', {
        chat_id: message.chat.id,
        text: `✅ Начислено <b>+${qty} ${tierArg === 'pro' ? '💎 Pro' : '⚡ Базовых'}</b> для <code>${targetKey}</code>\nНовый баланс: ⚡ ${updated?.std_credits ?? 0} · 💎 ${updated?.pro_credits ?? 0}`,
        parse_mode: 'HTML',
      });
      return res.status(200).json({ ok: true });
    }

    if (text.toLowerCase().startsWith('/start')) {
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

    if (body.callback_query) {
      await send('answerCallbackQuery', { callback_query_id: body.callback_query.id });
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    return res.status(200).json({ ok: false, error: String(err?.message || err) });
  }
}
