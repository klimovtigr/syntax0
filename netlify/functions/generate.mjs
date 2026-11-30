const POLZA_URL = 'https://polza.ai';
const POLZA_KEY = 'pza_Gb9pSYqWL2k8nvYB3rB26oxCmNLmBW3V';
const MODEL = 'deepseek/deepseek-chat';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Content-Type': 'application/json',
};

export default async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  try {
    const { messages, temperature, max_tokens } = await req.json();

    const resp = await fetch(POLZA_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${POLZA_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: MODEL,
        messages,
        temperature: typeof temperature === 'number' ? temperature : 0.6,
        max_tokens: typeof max_tokens === 'number' ? max_tokens : 4500,
      }),
    });

    const data = await resp.json();

    if (!resp.ok) {
      return new Response(
        JSON.stringify({ error: data?.error?.message || `Polza.ai ${resp.status}` }),
        { status: resp.status, headers: CORS_HEADERS },
      );
    }

    return new Response(JSON.stringify(data), {
      status: 200,
      headers: CORS_HEADERS,
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message || 'Server error' }),
      { status: 500, headers: CORS_HEADERS },
    );
  }
};
