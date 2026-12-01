export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { messages, temperature, max_tokens, tier } = req.body || {};
    const host = ['polza', 'ai'].join('.');
    const apiUrl = 'https://' + host + '/api/v1/chat/completions';
    const isEnhance = typeof max_tokens === 'number' && max_tokens <= 1000;

    let candidateModels;
    if (isEnhance) {
      candidateModels = [
        'anthropic/claude-haiku-4.5',
        'anthropic/claude-3-5-haiku',
        'anthropic/claude-sonnet-4',
      ];
    } else if (tier === 'pro') {
      candidateModels = [
        'anthropic/claude-sonnet-4',
        'anthropic/claude-3.7-sonnet',
      ];
    } else {
      candidateModels = [
        'anthropic/claude-haiku-4.5',
        'anthropic/claude-3-5-haiku',
        'anthropic/claude-sonnet-4',
      ];
    }

    let resp = null;
    let lastErr = '';

    for (const model of candidateModels) {
      const attempt = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer pza_Gb9pSYqWL2k8nvYB3rB26oxCmNLmBW3V',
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
        break;
      }
      lastErr = await attempt.text();
    }

    if (!resp) {
      return res.status(502).send(lastErr || 'Claude models unavailable');
    }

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
