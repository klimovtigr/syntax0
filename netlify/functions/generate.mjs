export default async (req) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json',
  };

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers });
  }

  try {
    const body = await req.json();
    const messages = body.messages || [];
    const temperature = typeof body.temperature === 'number' ? body.temperature : 0.6;
    const max_tokens = typeof body.max_tokens === 'number' ? body.max_tokens : 4500;

    const resp = await fetch('https://polza.ai', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer pza_Gb9pSYqWL2k8nvYB3rB26oxCmNLmBW3V',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'deepseek/deepseek-chat',
        messages,
        temperature,
        max_tokens,
      }),
    });

    const text = await resp.text();
    return new Response(text, { status: resp.status, headers });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: String(err && err.message ? err.message : err) }),
      { status: 500, headers },
    );
  }
};
