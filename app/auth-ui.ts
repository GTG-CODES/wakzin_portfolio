export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function authResponse(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "same-origin",
    },
  });
}

export function clientAddress(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return (
    request.headers.get("cf-connecting-ip") ||
    (forwarded ? forwarded.split(",")[0].trim() : "") ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}

export function authPage(content: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Owner sign in · Gani Wakzin</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px;
    background: radial-gradient(1200px 600px at 50% -10%, #18281e 0%, #0b1310 60%);
    color: #f1f5ed; font-family: Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; }
  .card { width: 100%; max-width: 420px; background: #111e17; border: 1px solid #293b2e;
    border-radius: 16px; padding: 34px 30px; box-shadow: 0 24px 60px rgba(0,0,0,.45); }
  .mark { display: inline-flex; align-items: center; justify-content: center; width: 46px; height: 46px;
    border-radius: 12px; background: rgba(169,248,129,.12); color: #a9f881; font-weight: 700; letter-spacing: .04em; }
  h1 { font-size: 1.45rem; margin: 18px 0 8px; letter-spacing: -.02em; }
  p { color: #a2b1a6; line-height: 1.55; margin: 0 0 20px; font-size: .95rem; }
  label { display: block; font-size: .78rem; letter-spacing: .08em; text-transform: uppercase; color: #a2b1a6; margin-bottom: 8px; }
  input[type=password], input[type=text] { width: 100%; padding: 13px 14px; border-radius: 10px; border: 1px solid #293b2e;
    background: #0b1310; color: #f1f5ed; font-size: 1rem; outline: none; letter-spacing: normal; text-transform: none; }
  input[type=password]:focus, input[type=text]:focus { border-color: #a9f881; box-shadow: 0 0 0 3px rgba(169,248,129,.18); }
  .field { margin-bottom: 16px; }
  .field small { display: block; margin-top: 6px; color: #6f8175; font-size: .78rem; text-transform: none; letter-spacing: normal; }
  button { margin-top: 16px; width: 100%; padding: 13px 16px; border: 0; border-radius: 10px; cursor: pointer;
    background: #a9f881; color: #0b1310; font-weight: 700; font-size: .98rem; }
  button:hover { background: #c4ffa5; }
  button:disabled { opacity: .6; }
  .error { background: rgba(255,120,120,.12); border: 1px solid rgba(255,120,120,.35); color: #ffb3b3;
    padding: 10px 12px; border-radius: 10px; font-size: .9rem; margin-bottom: 16px; }
  .notice { background: rgba(169,248,129,.1); border: 1px solid rgba(169,248,129,.35); color: #c9f7b0;
    padding: 10px 12px; border-radius: 10px; font-size: .9rem; margin-bottom: 16px; }
  a { display: inline-block; margin-top: 20px; color: #a9f881; text-decoration: none; font-size: .9rem; }
  a:hover { text-decoration: underline; }
  a.secondary { display: block; margin-top: 12px; padding: 12px 16px; border: 1px solid #293b2e; border-radius: 10px;
    color: #f1f5ed; font-weight: 600; font-size: .95rem; text-align: center; }
  a.secondary:hover { border-color: #a9f881; color: #a9f881; text-decoration: none; }
  small { display: block; margin-top: 18px; color: #6f8175; font-size: .78rem; }
</style>
</head>
<body><main class="card">${content}</main></body>
</html>`;
}
