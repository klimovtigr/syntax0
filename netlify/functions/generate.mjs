const URLS = [
  'https://polza.ai',
  'https://polza.ai',
  'https://polza.ai',
];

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
    const payload = JSON.stringify({
      model: 'deepseek/deepseek-chat',
      messages: body.messages || [],
      temperature: typeof body.temperature === 'number' ? body.temperature : 0.6,
      max_tokens: typeof body.max_tokens === 'number' ? body.max_tokens : 4500,
    });

    let lastRes = { status: 502, text: 'No endpoints responded' };

    for (const url of URLS) {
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
        return new Response(text, { status: resp.status, headers });
      }
      lastRes = { status: resp.status, text: `${url}: ${text}` };
    }

    return new Response(JSON.stringify({ error: lastRes.text }), {
      status: lastRes.status,
      headers,
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: String(err && err.message ? err.message : err) }),
      { status: 500, headers },
    );
  }
};
