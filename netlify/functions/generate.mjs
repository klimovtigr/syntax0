const POLZA_URL = 'https://polza.ai/api/v1/chat/completions';
const POLZA_KEY = 'pza_Gb9pSYqWL2k8nvYB3rB26oxCmNLmBW3V';
const PRIMARY_MODEL = 'deepseek/deepseek-v3.2';
const FALLBACK_MODEL = 'deepseek/deepseek-chat';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Content-Type': 'application/json',
};

export default async (req, context) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return new Response(
      JSON.stringify({ error: 'Method not allowed' }),
      { status: 405, headers: CORS_HEADERS },
    );
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return new Response(
      JSON.stringify({ error: 'Invalid JSON body' }),
      { status: 400, headers: CORS_HEADERS },
    );
  }

  const { messages, temperature, max_tokens } = body;

  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    return new Response(
      JSON.stringify({ error: 'Missing or invalid "messages" array' }),
      { status: 400, headers: CORS_HEADERS },
    );
  }

  const tryModel = async (model) => {
    const payload = {
      model,
      messages,
      temperature: typeof temperature === 'number' ? temperature : 0.7,
      max_tokens: typeof max_tokens === 'number' ? max_tokens : 16000,
    };

    const resp = await fetch(POLZA_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${POLZA_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!resp.ok) {
      const txt = await resp.text().catch(() => '');
      throw new Error(`Polza.ai ${resp.status}: ${txt.slice(0, 300)}`);
    }

    return resp.json();
  };

  try {
    let data;
    try {
      data = await tryModel(PRIMARY_MODEL);
    } catch (primaryErr) {
      data = await tryModel(FALLBACK_MODEL);
    }

    return new Response(JSON.stringify(data), {
      status: 200,
      headers: CORS_HEADERS,
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message || 'AI generation failed' }),
      { status: 502, headers: CORS_HEADERS },
    );
  }
};
