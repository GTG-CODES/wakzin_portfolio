import {
  getChatGPTUser,
  passwordSignInEnabled,
  safeReturnTo,
  sameOriginRequest,
} from "../chatgpt-auth";
import { authPage, authResponse, escapeHtml } from "../auth-ui";
import {
  EMAIL_NOT_CONFIGURED,
  otpEmailConfigured,
  sendOtpEmail,
} from "../../lib/email";
import {
  createOtp,
  discardOtp,
  getAdminEmail,
  maskEmail,
  OtpError,
  updateOwnerPassword,
  verifyOtp,
} from "../../lib/owner-auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const returnTo = safeReturnTo(
    url.searchParams.get("return_to") || "/admin",
  );
  if (!passwordSignInEnabled()) return authResponse(renderMessage(), 503);
  const user = await getChatGPTUser();
  if (user) return redirect(returnTo, 302);
  return authResponse(renderStep1(returnTo));
}

export async function POST(request: Request) {
  if (!sameOriginRequest(request)) {
    return authResponse(renderMessage("This request was blocked."), 403);
  }
  if (!passwordSignInEnabled()) return authResponse(renderMessage(), 503);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return authResponse(renderStep1("/admin", "Please try again."), 400);
  }
  const action = String(form.get("action") || "");
  const returnTo = safeReturnTo(
    typeof form.get("return_to") === "string"
      ? String(form.get("return_to"))
      : "/admin",
  );
  if (action === "send") return sendCode(returnTo);
  if (action === "reset") return resetPassword(form, returnTo);
  return authResponse(renderStep1(returnTo, "Please try again."), 400);
}

async function sendCode(returnTo: string): Promise<Response> {
  if (!otpEmailConfigured()) {
    return authResponse(renderStep1(returnTo, EMAIL_NOT_CONFIGURED), 503);
  }
  let otp: Awaited<ReturnType<typeof createOtp>>;
  try {
    otp = await createOtp("password_reset");
  } catch (error) {
    if (error instanceof OtpError) {
      return authResponse(renderStep1(returnTo, error.message), error.status);
    }
    console.error("Forgot password", error);
    return authResponse(
      renderStep1(
        returnTo,
        "We couldn't send a verification code right now. Please try again.",
      ),
      500,
    );
  }

  const delivery = await sendOtpEmail({
    to: otp.email,
    code: otp.code,
    purpose: "password_reset",
  });
  if (!delivery.ok) {
    await discardOtp(otp.id).catch(() => undefined);
    return authResponse(renderStep1(returnTo, delivery.error), 503);
  }
  return authResponse(
    renderStep2(
      returnTo,
      otp.id,
      maskEmail(otp.email),
      otp.expiresInMinutes,
    ),
  );
}

async function resetPassword(
  form: FormData,
  returnTo: string,
): Promise<Response> {
  const emailHint = maskEmail(getAdminEmail() || "the owner email");
  const requestId = String(form.get("request_id") || "");
  const code = String(form.get("code") || "").replace(/\s+/g, "");
  const password = String(form.get("password") || "");
  const confirm = String(form.get("confirm_password") || "");
  const fail = (message: string, status = 400) =>
    authResponse(
      renderStep2(returnTo, requestId, emailHint, 10, message),
      status,
    );

  if (!/^\d{6}$/.test(code)) {
    return fail("Enter the 6-digit code from your email.");
  }
  if (password.length < 8) {
    return fail("Use at least 8 characters for your new password.");
  }
  if (password.length > 200) {
    return fail("Your new password is too long.");
  }
  if (password !== confirm) {
    return fail("The two passwords do not match.");
  }
  if (!requestId || !(await verifyOtp(requestId, code, "password_reset"))) {
    return fail(
      "That code is incorrect or has expired. Request a new code and try again.",
    );
  }

  await updateOwnerPassword(password);
  return new Response(null, {
    status: 303,
    headers: {
      Location: `/signin-with-chatgpt?return_to=${encodeURIComponent(returnTo)}&reset=1`,
      "Cache-Control": "no-store",
    },
  });
}

function redirect(location: string, status: number): Response {
  return new Response(null, {
    status,
    headers: { Location: location, "Cache-Control": "no-store" },
  });
}

function renderStep1(returnTo: string, error?: string): string {
  const email = getAdminEmail();
  const hint = email
    ? `We'll send a 6-digit verification code to ${maskEmail(email)}. It expires in 10 minutes.`
    : "We'll send a 6-digit verification code to the owner email.";
  return authPage(`<span class="mark">GW</span>
<h1>Reset owner password</h1>
<p>${escapeHtml(hint)}</p>
${error ? `<div class="error" role="alert">${escapeHtml(error)}</div>` : ""}
<form method="post" action="/forgot-password">
  <input type="hidden" name="action" value="send">
  <input type="hidden" name="return_to" value="${escapeHtml(returnTo)}">
  <button type="submit">Send verification code</button>
</form>
<a href="/signin-with-chatgpt?return_to=${encodeURIComponent(returnTo)}">← Back to sign in</a>`);
}

function renderStep2(
  returnTo: string,
  requestId: string,
  emailHint: string,
  expiresInMinutes: number,
  error?: string,
): string {
  return authPage(`<span class="mark">GW</span>
<h1>Choose a new password</h1>
<p>We sent a 6-digit verification code to ${escapeHtml(emailHint)}. It expires in ${expiresInMinutes} minutes.</p>
${error ? `<div class="error" role="alert">${escapeHtml(error)}</div>` : ""}
<form method="post" action="/forgot-password">
  <input type="hidden" name="action" value="reset">
  <input type="hidden" name="return_to" value="${escapeHtml(returnTo)}">
  <input type="hidden" name="request_id" value="${escapeHtml(requestId)}">
  <div class="field">
    <label for="code">Verification code</label>
    <input id="code" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" placeholder="000000" required autofocus>
  </div>
  <div class="field">
    <label for="password">New password</label>
    <input id="password" name="password" type="password" autocomplete="new-password" minlength="8" maxlength="200" required>
    <small>At least 8 characters.</small>
  </div>
  <div class="field">
    <label for="confirm_password">Confirm new password</label>
    <input id="confirm_password" name="confirm_password" type="password" autocomplete="new-password" minlength="8" maxlength="200" required>
  </div>
  <button type="submit">Reset password</button>
</form>
<a href="/forgot-password?return_to=${encodeURIComponent(returnTo)}">Start over</a>
<a href="/signin-with-chatgpt?return_to=${encodeURIComponent(returnTo)}">← Back to sign in</a>`);
}

function renderMessage(error?: string): string {
  return authPage(`<span class="mark">GW</span>
<h1>Reset owner password</h1>
<p>Owner password sign-in is not configured on this host. Set the ADMIN_EMAIL and ADMIN_PASSWORD environment variables to enable the dashboard.</p>
${error ? `<div class="error" role="alert">${escapeHtml(error)}</div>` : ""}
<a href="/">← Back to the portfolio</a>`);
}
