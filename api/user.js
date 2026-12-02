const SUPABASE_URL = ['https://iezhxgqbfsgkcphnqxel', 'supabase', 'co'].join('.');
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
  try {
    return { ok: resp.ok, status: resp.status, data: text ? JSON.parse(text) : null };
  } catch {
    return { ok: resp.ok, status: resp.status, data: text };
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { action, telegram_id, email, access_token, username, tier, promo } = req.body || {};

    if (action === 'send_link') {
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
        return res.status(400).json({ error: errData?.msg || errData?.error_description || 'Не удалось отправить письмо' });
      }
      return res.status(200).json({ ok: true });
    }

    let verifiedEmail = '';
    if (action === 'verify_link') {
      if (!access_token) return res.status(400).json({ error: 'Токен не найден' });
      const uResp = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${access_token}`,
        },
      });
      const uData = await uResp.json().catch(() => ({}));
      if (!uResp.ok || !uData?.email) {
        return res.status(401).json({ error: 'Ссылка недействительна или устарела' });
      }
      verifiedEmail = String(uData.email).trim().toLowerCase();
    }

    const effectiveEmail = verifiedEmail || (email ? String(email).trim().toLowerCase() : '');

    let accountKey = '';
    if (telegram_id) {
      accountKey = `tg_${telegram_id}`;
    } else if (effectiveEmail && effectiveEmail.includes('@')) {
      accountKey = `mail_${effectiveEmail}`;
    } else {
      return res.status(400).json({ error: 'Нужен telegram_id или подтверждённый email' });
    }

    const found = await sbFetch(`s0_users?account_key=eq.${encodeURIComponent(accountKey)}&select=*`);
    if (!found.ok) {
      return res.status(500).json({ error: `Ошибка базы (${found.status}): ${JSON.stringify(found.data)}` });
    }

    let user = Array.isArray(found.data) && found.data.length > 0 ? found.data.at(0) : null;

    if (!user) {
      if (!telegram_id && action !== 'verify_link') {
        return res.status(401).json({ error: 'Подтверди почту по ссылке из письма' });
      }
      const created = await sbFetch('s0_users', {
        method: 'POST',
        body: JSON.stringify({
          account_key: accountKey,
          telegram_id: telegram_id ? Number(telegram_id) : null,
          email: effectiveEmail || null,
          username: username || null,
          std_credits: 2,
          pro_credits: 0,
          used_promos: [],
        }),
      });
      if (!created.ok) {
        return res.status(500).json({ error: `Ошибка создания (${created.status}): ${JSON.stringify(created.data)}` });
      }
      user = Array.isArray(created.data) ? created.data.at(0) : created.data;
    }

    if (action === 'sync' || action === 'verify_link') {
      return res.status(200).json({ user });
    }

    if (action === 'spend') {
      const field = tier === 'pro' ? 'pro_credits' : 'std_credits';
      const current = Number(user[field] || 0);
      if (current <= 0) return res.status(402).json({ error: 'Недостаточно генераций', user });
      const updated = await sbFetch(`s0_users?account_key=eq.${encodeURIComponent(accountKey)}`, {
        method: 'PATCH',
        body: JSON.stringify({ [field]: current - 1 }),
      });
      user = Array.isArray(updated.data) ? updated.data.at(0) : user;
      return res.status(200).json({ user });
    }

    if (action === 'promo') {
      const codeStr = String(promo || '').trim().toUpperCase();
      const reward = PROMO_CODES[codeStr];
      if (!reward) return res.status(400).json({ error: 'Неверный промокод', user });
      const used = Array.isArray(user.used_promos) ? user.used_promos : [];
      if (used.includes(codeStr)) return res.status(400).json({ error: 'Промокод уже активирован', user });

      const updated = await sbFetch(`s0_users?account_key=eq.${encodeURIComponent(accountKey)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          std_credits: Number(user.std_credits || 0) + reward.std,
          pro_credits: Number(user.pro_credits || 0) + reward.pro,
          used_promos: [...used, codeStr],
        }),
      });
      user = Array.isArray(updated.data) ? updated.data.at(0) : user;
      const bonusText = reward.pro > 0 ? `+${reward.pro} Pro` : `+${reward.std} Базовых`;
      return res.status(200).json({ user, bonus: bonusText });
    }

    return res.status(400).json({ error: 'Неизвестное действие' });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Server error' });
  }
}
