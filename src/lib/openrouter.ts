const GENERATE_ENDPOINT = '/api/generate';

const SYSTEM_PROMPT = `Ты — senior frontend-разработчик. Создавай компактные (до 150 строк!) рабочие HTML5 Telegram Mini Apps.

ПРАВИЛА:
1. Верни ТОЛЬКО чистый HTML5 от <!DOCTYPE html> до </html>. Без markdown.
2. ЗАПРЕЩЕНО писать тег <style>! Все стили (.app, .header, .card, .card-glow, .btn, .btn-primary, .btn-ghost, .btn-circle, .input, .badge, .badge-green, .badge-purple, .grid-2, .grid-4, .row, .between, .muted, .nav-bottom, .nav-item, .active, .modal, .modal-box, .hidden, .tabs, .tab) УЖЕ ЕСТЬ! Сразу открывай <body>!
3. Весь код пиши максимально сжато в одном <script> перед </body>. Все модалки по умолчанию имеют класс "modal hidden". Текст на русском.`;

function buildShim(): string {
  return `<style>
  :root { --bg:#09090b; --card:#121217; --card2:#18181f; --border:rgba(255,255,255,0.09); --text:#f4f4f5; --muted:#8e8ea0; --accent:#38bdf8; --green:#10b981; }
  * { box-sizing:border-box; }
  html, body { margin:0; padding:0; background:var(--bg); color:var(--text); font-family:system-ui,-apple-system,sans-serif; font-size:14px; }
  .app { max-width:430px; margin:0 auto; min-height:100vh; padding:16px 16px 88px; }
  .header, .between { display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:12px; }
  .row { display:flex; align-items:center; gap:10px; }
  .card { background:var(--card); border:1px solid var(--border); border-radius:18px; padding:14px; margin-bottom:10px; }
  .card-glow { background:linear-gradient(145deg, rgba(56,189,248,0.14), rgba(139,92,246,0.1)), var(--card); border:1px solid rgba(56,189,248,0.3); border-radius:20px; padding:16px; margin-bottom:12px; }
  .grid-2 { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
  .grid-4 { display:grid; grid-template-columns:repeat(4,1fr); gap:8px; }
  .btn { padding:10px 14px; border-radius:12px; border:1px solid var(--border); background:var(--card2); color:var(--text); font-weight:600; cursor:pointer; }
  .btn-primary { background:linear-gradient(135deg,#38bdf8,#818cf8); color:#09090b; border:none; }
  .btn-ghost { background:transparent; border:1px solid var(--border); color:var(--muted); }
  .btn-circle { width:46px; height:46px; border-radius:50%; background:var(--card2); border:1px solid var(--border); color:var(--text); display:flex; align-items:center; justify-content:center; margin:0 auto 4px; cursor:pointer; }
  .input, select { width:100%; background:#0d0d12; border:1px solid var(--border); border-radius:12px; padding:10px 12px; color:var(--text); }
  .badge { padding:3px 8px; border-radius:999px; font-size:11px; font-weight:600; background:rgba(56,189,248,0.15); color:#7dd3fc; }
  .badge-green { background:rgba(16,185,129,0.15); color:#34d399; }
  .badge-purple { background:rgba(139,92,246,0.18); color:#c4b5fd; }
  .tabs { display:flex; gap:6px; background:#111116; padding:4px; border-radius:12px; margin-bottom:12px; }
  .tab { flex:1; padding:7px; border-radius:8px; font-size:12px; font-weight:600; color:var(--muted); border:none; background:transparent; cursor:pointer; }
  .tab.active { background:var(--card2); color:var(--text); }
  .muted { color:var(--muted); font-size:12px; }
  .nav-bottom { position:fixed; bottom:0; left:50%; transform:translateX(-50%); width:100%; max-width:430px; background:rgba(9,9,11,0.95); border-top:1px solid var(--border); display:flex; justify-content:space-around; padding:8px 6px 14px; z-index:40; }
  .nav-item { flex:1; display:flex; flex-direction:column; align-items:center; gap:2px; background:none; border:none; color:var(--muted); font-size:11px; cursor:pointer; }
  .nav-item.active { color:var(--accent); font-weight:700; }
  .modal { position:fixed; inset:0; background:rgba(0,0,0,0.85); display:flex; align-items:flex-end; justify-content:center; z-index:50; padding:12px; }
  .modal-box { width:100%; max-width:430px; background:var(--card); border:1px solid var(--border); border-radius:22px; padding:18px; }
  .hidden { display:none !important; }
  #s0-debug { position:fixed; top:8px; left:8px; right:8px; z-index:9999; background:#450a0a; color:#fecaca; border:1px solid #ef4444; border-radius:12px; padding:10px; font-size:12px; display:none; white-space:pre-wrap; }
</style>
<div id="s0-debug"></div>
<script>
window.onerror = function(msg, url, line) {
  var box = document.getElementById('s0-debug');
  if (box) { box.style.display = 'block'; box.textContent = 'JS Ошибка (строка ' + line + '): ' + msg; }
};
(function(){
  var f=function(){};
  var h={impactOccurred:f,notificationOccurred:f,selectionChanged:f};
  window.Telegram=window.Telegram||{};
  window.Telegram.WebApp=Object.assign({ready:f,expand:f,close:f,HapticFeedback:h,MainButton:{setText:f,show:f,hide:f,onClick:f},BackButton:{show:f,hide:f,onClick:f},initDataUnsafe:{user:{first_name:'Игрок',username:'player'}}},window.Telegram.WebApp||{});
  if(!window.Telegram.WebApp.HapticFeedback)window.Telegram.WebApp.HapticFeedback=h;
})();
</script>`;
}
export interface GenerateOptions {
  prompt: string;
  previousHtml?: string;
  tier?: 'std' | 'pro';
}

export async function generateHtml(opts: GenerateOptions): Promise<string> {
  const tierHint =
    opts.tier === 'pro'
      ? 'РЕЖИМ PRO (Claude Sonnet): компактный SVG-график и рабочие модалки (.modal.hidden > .modal-box), строго без <style>!'
      : '';

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    opts.previousHtml
      ? {
          role: 'user',
          content: `Текущий HTML:\n\n${opts.previousHtml}\n\nВнеси правки без тега <style> и допиши до </html>. ${tierHint}\nЗадача: ${opts.prompt}`,
        }
      : {
          role: 'user',
          content: `Создай компактное Telegram Mini App без тега <style> (используй классы .app, .card, .card-glow, .btn, .btn-primary, .nav-bottom, .modal.hidden) с закрывающим </html>. ${tierHint}\nЗадача:\n\n${opts.prompt}`,
        },
  ];

  const maxTok = opts.tier === 'pro' ? 8000 : 6000;
  const data = await callApi(messages, 0.35, maxTok, opts.tier || 'std');
  const first = Array.isArray(data?.choices) ? data.choices.at(0) : null;
  const content: string = first?.message?.content ?? '';
  if (!content.trim()) throw new Error('Пустой ответ от модели.');
  return extractHtml(content);
}

export async function enhancePrompt(brief: string): Promise<string> {
  const messages = [
    { role: 'system', content: 'Разверни идею в короткое ТЗ для Telegram Mini App на русском до 350 символов.' },
    { role: 'user', content: brief },
  ];
  const data = await callApi(messages, 0.5, 600, 'std');
  const first = Array.isArray(data?.choices) ? data.choices.at(0) : null;
  return (first?.message?.content ?? '').trim() || brief;
}

function parseSseLine(line: string): string {
  const trimmed = line.trim();
  if (!trimmed.startsWith('data:')) return '';
  const dataStr = trimmed.slice(5).trim();
  if (!dataStr || dataStr === '[DONE]') return '';
  try {
    const json = JSON.parse(dataStr);
    const choice = Array.isArray(json?.choices) ? json.choices.at(0) : null;
    return choice?.delta?.content || choice?.message?.content || '';
  } catch {
    return '';
  }
}

async function callApi(
  messages: Array<{ role: string; content: string }>,
  temperature: number,
  maxTokens: number,
  tier: 'std' | 'pro'
) {
  const resp = await fetch(GENERATE_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, temperature, max_tokens: maxTokens, tier }),
  });

  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`HTTP ${resp.status}: ${text.slice(0, 180)}`);
  }

  const reader = resp.body?.getReader();
  if (!reader) throw new Error('Нет потока ответа от сервера');

  const decoder = new TextDecoder();
  let fullContent = '';
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) fullContent += parseSseLine(line);
  }

  if (buffer.trim()) {
    for (const line of buffer.split('\n')) fullContent += parseSseLine(line);
  }

  return { choices: [{ message: { content: fullContent } }] };
}

function extractHtml(content: string): string {
  let html = content.trim();
  const fenceStart = html.indexOf('```');
  if (fenceStart !== -1) {
    const firstNewline = html.indexOf('\n', fenceStart);
    const fenceEnd = html.lastIndexOf('```');
    if (firstNewline !== -1 && fenceEnd > firstNewline) {
      html = html.slice(firstNewline + 1, fenceEnd).trim();
    }
  }
  const idx = html.toLowerCase().indexOf('<!doctype html');
  if (idx > 0) html = html.slice(idx);

  html = html.replace(/<style[\s\S]*?<\/style>/gi, '');
  html = html.replace(/<script[^>]*tailwindcss[^>]*><\/script>/gi, '');

  const lastScriptOpen = html.toLowerCase().lastIndexOf('<script');
  const lastScriptClose = html.toLowerCase().lastIndexOf('</script>');
  if (lastScriptOpen > lastScriptClose) {
    html += '\n</script>';
  }
  if (!html.toLowerCase().includes('</body>')) html += '\n</body>';
  if (!html.toLowerCase().includes('</html>')) html += '\n</html>';

  const shim = buildShim();
  return html.includes('<head>') ? html.replace('<head>', `<head>\n${shim}`) : `${shim}\n${html}`;
}
