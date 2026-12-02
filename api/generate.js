export const config = {
  runtime: 'edge',
};

const POLZA_KEY = 'pza_Gb9pSYqWL2k8nvYB3rB26oxCmNLmBW3V';

export default async function handler(req) {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  const host = ['polza', 'ai'].join('.');
  const apiUrl = 'https://' + host + '/api/v1/chat/completions';

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = await req.json();
    const { messages, temperature, max_tokens, tier } = body || {};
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
          Authorization: 'Bearer ' + POLZA_KEY.trim(),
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
      return new Response(lastErr || 'Claude models unavailable', {
        status: 502,
        headers: corsHeaders,
      });
    }

    return new Response(resp.body, {
      status: 200,
      headers: {
        ...corsHeaders,
        'X-Used-Model': usedModel,
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
      },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err?.message || 'Server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
}
