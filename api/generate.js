export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { messages, temperature, max_tokens } = req.body || {};
    const apiUrl = ['https://polza.ai', 'api', 'v1', 'chat', 'completions'].join('/');

    const resp = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer pza_Gb9pSYqWL2k8nvYB3rB26oxCmNLmBW3V',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'deepseek/deepseek-chat',
        messages: messages || [],
        temperature: typeof temperature === 'number' ? temperature : 0.6,
        max_tokens: typeof max_tokens === 'number' ? max_tokens : 6000,
      }),
    });

    const text = await resp.text();
    res.status(resp.status).setHeader('Content-Type', 'application/json');
    return res.send(text);
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Server error' });
  }
}
