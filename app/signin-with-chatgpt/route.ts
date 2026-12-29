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
import {
  authPage,
  authResponse,
  clientAddress,
  escapeHtml,
} from "../auth-ui";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 10;
const attempts = new Map<string, { count: number; resetAt: number }>();

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const returnTo = safeReturnTo(url.searchParams.get("return_to"));

  if (!passwordSignInEnabled()) {
    return authResponse(renderMessage(), 503);
  }

  const user = await getChatGPTUser();
  if (user) return redirect(returnTo);

  const notice =
    url.searchParams.get("reset") === "1"
      ? "Password updated. Sign in with your new password."
      : undefined;
  return authResponse(renderForm(returnTo, undefined, notice));
}

export async function POST(request: Request) {
  if (!sameOriginRequest(request)) {
    return authResponse(renderMessage("This sign-in request was blocked."), 403);
  }
  if (!passwordSignInEnabled()) {
    return authResponse(renderMessage(), 503);
  }

  const clientKey = clientAddress(request);
  if (isThrottled(clientKey)) {
    return authResponse(
      renderForm(
        "/",
        "Too many attempts. Please wait a few minutes and try again.",
      ),
      429,
    );
  }

  let returnTo = "/";
  let candidate = "";
  try {
    const form = await request.formData();
    returnTo = safeReturnTo(
      typeof form.get("return_to") === "string"
        ? String(form.get("return_to"))
        : "/",
    );
    candidate =
      typeof form.get("password") === "string"
        ? String(form.get("password"))
        : "";
  } catch {
    return authResponse(
      renderForm("/", "Please enter your owner password."),
      400,
    );
  }

  if (!candidate || !(await verifyOwnerPassword(candidate))) {
    recordFailure(clientKey);
    return authResponse(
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

function renderForm(returnTo: string, error?: string, notice?: string): string {
  return authPage(`<span class="mark">GW</span>
<h1>Owner sign in</h1>
<p>Enter the owner password to manage projects, media and enquiries.</p>
${notice ? `<div class="notice" role="status">${escapeHtml(notice)}</div>` : ""}
${error ? `<div class="error" role="alert">${escapeHtml(error)}</div>` : ""}
<form method="post" action="/signin-with-chatgpt">
  <input type="hidden" name="return_to" value="${escapeHtml(returnTo)}">
  <label for="password">Owner password</label>
  <input id="password" name="password" type="password" autocomplete="current-password" required autofocus>
  <button type="submit">Sign in to dashboard</button>
</form>
<a class="secondary" href="/forgot-password?return_to=${encodeURIComponent(returnTo)}">Forgot password?</a>
<a href="/">← Back to the portfolio</a>
<small>Owner access only.</small>`);
}

function renderMessage(error?: string): string {
  return authPage(`<span class="mark">GW</span>
<h1>Owner sign in</h1>
<p>Owner password sign-in is not configured on this host. Set the ADMIN_EMAIL and ADMIN_PASSWORD environment variables to enable the dashboard.</p>
${error ? `<div class="error" role="alert">${escapeHtml(error)}</div>` : ""}
<a href="/">← Back to the portfolio</a>`);
}
