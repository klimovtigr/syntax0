const SUPABASE_URL = 'https://iezhxgqbfsgkcphnqxel.supabase.co';
const SUPABASE_KEY = 'sb_publishable_PuYCqjk--W0PIVGSY86uug_t0mwqWiF';

const PROMO_CODES = {
  SYNTAX0PRO: { std: 5, pro: 0 },
  WELCOME10: { std: 10, pro: 0 },
  PROSTART: { std: 0, pro: 2 },
};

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
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { ok: resp.ok, status: resp.status, data };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { action, telegram_id, email, code, username, tier, promo } = req.body || {};

    // 1. Отправка 6-значного кода на Email через Supabase Auth OTP
    if (action === 'send_otp') {
      const cleanEmail = String(email || '').trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes('@')) {
        return res.status(400).json({ error: 'Введи корректный email' });
      }
      const otpResp = await fetch(`${SUPABASE_URL}/auth/v1/otp`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: cleanEmail, create_user: true }),
      });
      if (!otpResp.ok) {
        const errData = await otpResp.json().catch(() => ({}));
        return res.status(400).json({ error: errData?.msg || errData?.error_description || 'Не удалось отправить код на почту' });
      }
      return res.status(200).json({ ok: true });
    }

    // 2. Проверка 6-значного кода из письма перед входом
    if (action === 'verify_otp') {
      const cleanEmail = String(email || '').trim().toLowerCase();
      const token = String(code || '').trim();
      if (!cleanEmail || token.length < 6) {
        return res.status(400).json({ error: 'Введи 6-значный код из письма' });
      }
      const verResp = await fetch(`${SUPABASE_URL}/auth/v1/verify`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: cleanEmail, token, type: 'email' }),
      });
      if (!verResp.ok) {
        return res.status(400).json({ error: 'Неверный или просроченный код' });
      }
    }

    let accountKey = '';
    if (telegram_id) {
      accountKey = `tg_${telegram_id}`;
    } else if (email && typeof email === 'string' && email.includes('@')) {
      accountKey = `mail_${email.trim().toLowerCase()}`;
    } else {
      return res.status(400).json({ error: 'Нужен telegram_id или подтверждённый email' });
    }

    const q = `s0_users?account_key=eq.${encodeURIComponent(accountKey)}&select=*`;
    const found = await sbFetch(q);
    if (!found.ok) return res.status(500).json({ error: 'Ошибка чтения базы пользователей' });

    let user = Array.isArray(found.data) && found.data.length > 0 ? found.data : null;

    if (!user) {
      // Создаём новый профиль только для Telegram-пользователя или после verify_otp
      if (!telegram_id && action !== 'verify_otp') {
        return res.status(401).json({ error: 'Требуется подтверждение email по коду' });
      }
      const created = await sbFetch('s0_users', {
        method: 'POST',
        body: JSON.stringify({
          account_key: accountKey,
          telegram_id: telegram_id ? Number(telegram_id) : null,
          email: email ? email.trim().toLowerCase() : null,
          username: username || null,
          std_credits: 2,
          pro_credits: 0,
          used_promos: [],
        }),
      });
      if (!created.ok) return res.status(500).json({ error: 'Не удалось создать профиль' });
      user = Array.isArray(created.data) ? created.data : created.data;
    }

    if (action === 'sync' || action === 'verify_otp') {
      return res.status(200).json({ user });
    }

    if (action === 'spend') {
      const field = tier === 'pro' ? 'pro_credits' : 'std_credits';
      const current = Number(user[field] || 0);
      if (current <= 0) {
        return res.status(402).json({ error: 'Недостаточно генераций на балансе', user });
      }
      const updated = await sbFetch(`s0_users?account_key=eq.${encodeURIComponent(accountKey)}`, {
        method: 'PATCH',
        body: JSON.stringify({ [field]: current - 1 }),
      });
      user = Array.isArray(updated.data) ? updated.data : user;
      return res.status(200).json({ user });
    }

    if (action === 'promo') {
      const codeStr = String(promo || '').trim().toUpperCase();
      const reward = PROMO_CODES[codeStr];
      if (!reward) return res.status(400).json({ error: 'Неверный промокод', user });

      const used = Array.isArray(user.used_promos) ? user.used_promos : [];
      if (used.includes(codeStr)) {
        return res.status(400).json({ error: 'Этот промокод уже активирован', user });
      }

      const updated = await sbFetch(`s0_users?account_key=eq.${encodeURIComponent(accountKey)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          std_credits: Number(user.std_credits || 0) + reward.std,
          pro_credits: Number(user.pro_credits || 0) + reward.pro,
          used_promos: [...used, codeStr],
        }),
      });
      user = Array.isArray(updated.data) ? updated.data : user;
      const bonusText = reward.pro > 0 ? `+${reward.pro} Pro` : `+${reward.std} Базовых`;
      return res.status(200).json({ user, bonus: bonusText });
    }

    return res.status(400).json({ error: 'Неизвестное действие' });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Server error' });
  }
}
