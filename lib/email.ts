import { env } from "cloudflare:workers";
import type { OtpPurpose } from "./owner-auth";

export type DeliveryResult = { ok: true } | { ok: false; error: string };

export const EMAIL_NOT_CONFIGURED =
  "Email delivery is not configured yet. An admin needs to add a RESEND_API_KEY variable in Railway, then try again.";

export function otpEmailConfigured(): boolean {
  return Boolean(env.RESEND_API_KEY?.trim());
}

export async function sendOtpEmail({
  to,
  code,
  purpose,
}: {
  to: string;
  code: string;
  purpose: OtpPurpose;
}): Promise<DeliveryResult> {
  const apiKey = env.RESEND_API_KEY?.trim();
  if (!apiKey) return { ok: false, error: EMAIL_NOT_CONFIGURED };

  const from =
    env.EMAIL_FROM?.trim() || "Wakzin Portfolio <onboarding@resend.dev>";
  const action =
    purpose === "password_reset"
      ? "reset your owner password"
      : "change your owner password";
  const subject = `${code} is your Wakzin Portfolio verification code`;
  const text = `Your verification code is ${code}.\n\nUse it to ${action} on Gani Wakzin's portfolio dashboard. The code expires in 10 minutes. If you did not request this, you can ignore this email.`;
  const html = `<div style="font-family:Inter,Arial,sans-serif;background:#0b1310;color:#f1f5ed;padding:32px;border-radius:12px"><p style="margin:0 0 12px;color:#a2b1a6;font-size:14px">Use this code to ${action}:</p><p style="margin:0 0 16px;font-size:34px;letter-spacing:8px;font-weight:700;color:#a9f881">${code}</p><p style="margin:0;color:#a2b1a6;font-size:13px;line-height:1.6">The code expires in 10 minutes. If you did not request it, you can ignore this email.</p></div>`;

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: [to], subject, text, html }),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error(
        "OTP email delivery failed",
        response.status,
        detail.slice(0, 500),
      );
      return {
        ok: false,
        error:
          "We couldn't send the verification email right now. Please try again shortly.",
      };
    }
    return { ok: true };
  } catch (error) {
    console.error("OTP email delivery error", error);
    return {
      ok: false,
      error:
        "We couldn't send the verification email right now. Please try again shortly.",
    };
  }
}
