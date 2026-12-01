export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { messages, temperature, max_tokens } = req.body || {};
    const apiUrl = ['https://polza.ai', 'api', 'v1', 'chat', 'completions'].join('/');
    const models = [
      'anthropic/claude-sonnet-4-5',
      'qwen/qwen3-coder',
      'deepseek/deepseek-chat',
    ];

    let lastStatus = 500;
    let lastText = '';

    for (const model of models) {
      const resp = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer pza_Gb9pSYqWL2k8nvYB3rB26oxCmNLmBW3V',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          messages: messages || [],
          temperature: typeof temperature === 'number' ? temperature : 0.6,
          max_tokens: typeof max_tokens === 'number' ? max_tokens : 16384,
        }),
      });

      const text = await resp.text();
      if (resp.ok) {
        res.status(200).setHeader('Content-Type', 'application/json');
        return res.send(text);
      }
      lastStatus = resp.status;
      lastText = text;
    }

    res.status(lastStatus).setHeader('Content-Type', 'application/json');
    return res.send(lastText);
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Server error' });
  }
}
