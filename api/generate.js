export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { messages, temperature, max_tokens } = req.body || {};
    const payload = JSON.stringify({
      model: 'deepseek/deepseek-chat',
      messages: messages || [],
      temperature: typeof temperature === 'number' ? temperature : 0.6,
      max_tokens: typeof max_tokens === 'number' ? max_tokens : 6000,
    });

    const endpoints = [
      'https://polza.ai',
      'https://polza.ai',
    ];

    let lastStatus = 502;
    let lastText = 'Polza.ai unavailable';

    for (const url of endpoints) {
      const resp = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer pza_Gb9pSYqWL2k8nvYB3rB26oxCmNLmBW3V',
          'Content-Type': 'application/json',
        },
        body: payload,
      });

      const text = await resp.text();
      if (resp.status !== 404 && resp.status !== 405) {
        res.status(resp.status).setHeader('Content-Type', 'application/json');
        return res.send(text);
      }
      lastStatus = resp.status;
      lastText = `${url}: ${text.slice(0, 150)}`;
    }

    return res.status(lastStatus).json({ error: lastText });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Server error' });
  }
}
