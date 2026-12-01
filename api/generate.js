export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(204).end();

  const host = ['polza', 'ai'].join('.');
  const apiUrl = 'https://' + host + '/api/v1/chat/completions';
  const modelsUrl = 'https://' + host + '/api/v1/models';
  const authHeader = 'Bearer pza_Gb9pSYqWL2k8nvYB3rB26oxCmNLmBW3V';

  if (req.method === 'GET') {
    try {
      const r = await fetch(modelsUrl, { headers: { Authorization: authHeader } });
      const data = await r.json();
      const claudeModels = (data?.data || [])
        .map((m) => m.id)
        .filter((id) => String(id).toLowerCase().includes('claude'));
      return res.status(200).json({ ok: true, claudeModels });
    } catch (e) {
      return res.status(500).json({ ok: false, error: String(e?.message || e) });
    }
  }

  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { messages, temperature, max_tokens, tier } = req.body || {};
    const isEnhance = typeof max_tokens === 'number' && max_tokens <= 1000;

    const candidateModels =
      tier === 'pro'
        ? [
            'anthropic/claude-sonnet-4-5',
            'anthropic/claude-sonnet-4',
            'anthropic/claude-3-7-sonnet',
            'anthropic/claude-3-5-sonnet',
          ]
        : isEnhance
        ? ['anthropic/claude-haiku-4-5', 'anthropic/claude-3-5-haiku']
        : [
            'anthropic/claude-haiku-4-5',
            'anthropic/claude-3-5-haiku',
            'anthropic/claude-3-haiku',
          ];

    let resp = null;
    let usedModel = '';
    let lastErr = '';

    for (const model of candidateModels) {
      const attempt = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          messages: messages || [],
          temperature: typeof temperature === 'number' ? temperature : 0.45,
          max_tokens: typeof max_tokens === 'number' ? max_tokens : 16384,
          stream: true,
        }),
      });

      if (attempt.ok) {
        resp = attempt;
        usedModel = model;
        break;
      }
      lastErr = `${model}: ${await attempt.text()}`;
    }

    if (!resp) {
      return res.status(502).send(lastErr || 'Claude models unavailable');
    }

    res.setHeader('X-Used-Model', usedModel);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      res.write(decoder.decode(value, { stream: true }));
    }

    return res.end();
  } catch (err) {
    if (!res.headersSent) {
      return res.status(500).json({ error: err?.message || 'Server error' });
    }
    return res.end();
  }
}
