import {
  createOwnerSession,
  getChatGPTUser,
  isSecureRequest,
  ownerSessionCookie,
  passwordSignInEnabled,
  safeReturnTo,
  sameOriginRequest,
  verifyOwnerPassword,
} from "../chatgpt-auth";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 10;
const attempts = new Map<string, { count: number; resetAt: number }>();

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const returnTo = safeReturnTo(url.searchParams.get("return_to"));

  if (!passwordSignInEnabled()) {
    return html(renderMessage(), 503);
  }

  const user = await getChatGPTUser();
  if (user) return redirect(returnTo);

  return html(renderForm(returnTo));
}

export async function POST(request: Request) {
  if (!sameOriginRequest(request)) {
    return html(renderMessage("This sign-in request was blocked."), 403);
  }
  if (!passwordSignInEnabled()) {
    return html(renderMessage(), 503);
  }

  const clientKey = clientAddress(request);
  if (isThrottled(clientKey)) {
    return html(
      renderForm("/", "Too many attempts. Please wait a few minutes and try again."),
      429,
    );
  }

  let returnTo = "/";
  let candidate = "";
  try {
    const form = await request.formData();
    returnTo = safeReturnTo(
      typeof form.get("return_to") === "string" ? String(form.get("return_to")) : "/",
    );
    candidate =
      typeof form.get("password") === "string" ? String(form.get("password")) : "";
  } catch {
    return html(renderForm("/", "Please enter your owner password."), 400);
  }

  if (!candidate || !(await verifyOwnerPassword(candidate))) {
    recordFailure(clientKey);
    return html(
      renderForm(returnTo, "Incorrect password. Please try again."),
      401,
    );
  }

  attempts.delete(clientKey);
  const token = await createOwnerSession("Gani Wakzin");
  return new Response(null, {
    status: 303,
    headers: {
      Location: returnTo,
      "Cache-Control": "no-store",
      "Set-Cookie": ownerSessionCookie(token, isSecureRequest(request)),
    },
  });
}

function clientAddress(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return (
    request.headers.get("cf-connecting-ip") ||
    (forwarded ? forwarded.split(",")[0].trim() : "") ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}

function isThrottled(key: string): boolean {
  const entry = attempts.get(key);
  if (!entry) return false;
  if (Date.now() > entry.resetAt) {
    attempts.delete(key);
    return false;
  }
  return entry.count >= MAX_ATTEMPTS;
}

function recordFailure(key: string): void {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || now > entry.resetAt) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function redirect(location: string): Response {
  return new Response(null, {
    status: 302,
    headers: { Location: location, "Cache-Control": "no-store" },
  });
}

function html(body: string, status = 200): Response {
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

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function page(content: string): string {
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
  input[type=password] { width: 100%; padding: 13px 14px; border-radius: 10px; border: 1px solid #293b2e;
    background: #0b1310; color: #f1f5ed; font-size: 1rem; outline: none; }
  input[type=password]:focus { border-color: #a9f881; box-shadow: 0 0 0 3px rgba(169,248,129,.18); }
  button { margin-top: 16px; width: 100%; padding: 13px 16px; border: 0; border-radius: 10px; cursor: pointer;
    background: #a9f881; color: #0b1310; font-weight: 700; font-size: .98rem; }
  button:hover { background: #c4ffa5; }
  .error { background: rgba(255,120,120,.12); border: 1px solid rgba(255,120,120,.35); color: #ffb3b3;
    padding: 10px 12px; border-radius: 10px; font-size: .9rem; margin-bottom: 16px; }
  a { display: inline-block; margin-top: 20px; color: #a9f881; text-decoration: none; font-size: .9rem; }
  a:hover { text-decoration: underline; }
  small { display: block; margin-top: 18px; color: #6f8175; font-size: .78rem; }
</style>
</head>
<body><main class="card">${content}</main></body>
</html>`;
}

function renderForm(returnTo: string, error?: string): string {
  return page(`<span class="mark">GW</span>
<h1>Owner sign in</h1>
<p>Enter the owner password to manage projects, media and enquiries.</p>
${error ? `<div class="error" role="alert">${escapeHtml(error)}</div>` : ""}
<form method="post" action="/signin-with-chatgpt">
  <input type="hidden" name="return_to" value="${escapeHtml(returnTo)}">
  <label for="password">Owner password</label>
  <input id="password" name="password" type="password" autocomplete="current-password" required autofocus>
  <button type="submit">Sign in to dashboard</button>
</form>
<a href="/">← Back to the portfolio</a>
<small>Owner access only.</small>`);
}

function renderMessage(error?: string): string {
  return page(`<span class="mark">GW</span>
<h1>Owner sign in</h1>
<p>Owner password sign-in is not configured on this host. Set the ADMIN_EMAIL and ADMIN_PASSWORD environment variables to enable the dashboard.</p>
${error ? `<div class="error" role="alert">${escapeHtml(error)}</div>` : ""}
<a href="/">← Back to the portfolio</a>`);
}
