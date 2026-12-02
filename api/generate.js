export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const host = ['polza', 'ai'].join('.');
  const apiUrl = 'https://' + host + '/api/v1/chat/completions';
  const authHeader = 'Bearer pza_Gb9pSYqWL2k8nvYB3rB26oxCmNLmBW3V';

  try {
    const { messages, temperature, max_tokens, tier } = req.body || {};
    const isEnhance = typeof max_tokens === 'number' && max_tokens <= 1000;

    const candidateModels =
      tier === 'pro'
        ? ['anthropic/claude-sonnet-4-5', 'anthropic/claude-sonnet-4', 'anthropic/claude-3-5-sonnet']
        : isEnhance
        ? ['anthropic/claude-haiku-4-5', 'anthropic/claude-3-5-haiku']
        : ['anthropic/claude-haiku-4-5', 'anthropic/claude-3-5-haiku'];

    let resp = null;
    let lastErr = '';

    for (const model of candidateModels) {
      const attempt = await fetch(apiUrl, {
        method: 'POST',
        headers: { Authorization: authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          messages: messages || [],
          temperature: typeof temperature === 'number' ? temperature : 0.45,
          max_tokens: typeof max_tokens === 'number' ? max_tokens : 8192,
          stream: true,
        }),
      });

      if (attempt.ok) {
        resp = attempt;
        break;
      }
      lastErr = `${model}: ${await attempt.text()}`;
    }

    if (!resp) return res.status(502).send(lastErr || 'Model error');

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value, { stream: true });
      res.write(chunk);
      if (chunk.includes('[DONE]')) {
        try { await reader.cancel(); } catch {}
        break;
      }
    }

    return res.end();
  } catch (err) {
    if (!res.headersSent) return res.status(500).json({ error: err?.message || 'Server error' });
    return res.end();
  }
}
