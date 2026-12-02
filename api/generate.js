export const config = {
  runtime: 'edge',
  maxDuration: 60,
};

export default async function handler(req) {
  const cors = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };

  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers: cors });

  const host = ['polza', 'ai'].join('.');
  const apiUrl = 'https://' + host + '/api/v1/chat/completions';
  const authHeader = 'Bearer pza_Gb9pSYqWL2k8nvYB3rB26oxCmNLmBW3V';

  try {
    const { messages, temperature, max_tokens, tier } = await req.json();
    const isEnhance = typeof max_tokens === 'number' && max_tokens <= 1000;

    const candidateModels =
      tier === 'pro'
        ? ['anthropic/claude-sonnet-4-5', 'anthropic/claude-sonnet-4', 'anthropic/claude-3-7-sonnet', 'anthropic/claude-3-5-sonnet']
        : isEnhance
        ? ['anthropic/claude-haiku-4-5', 'anthropic/claude-3-5-haiku']
        : ['anthropic/claude-haiku-4-5', 'anthropic/claude-3-5-haiku', 'anthropic/claude-3-haiku'];

    let resp = null;
    let usedModel = '';
    let lastErr = '';

    for (const model of candidateModels) {
      const attempt = await fetch(apiUrl, {
        method: 'POST',
        headers: { Authorization: authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          messages: messages || [],
          temperature: typeof temperature === 'number' ? temperature : 0.45,
          max_tokens: typeof max_tokens === 'number' ? Math.min(max_tokens, 12000) : 10000,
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
      return new Response(lastErr || 'Claude models unavailable', { status: 502, headers: cors });
    }

    return new Response(resp.body, {
      status: 200,
      headers: {
        ...cors,
        'X-Used-Model': usedModel,
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
      },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err?.message || 'Server error' }), { status: 500, headers: cors });
  }
}
