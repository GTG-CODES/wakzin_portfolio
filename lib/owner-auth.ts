import { env } from "cloudflare:workers";
import { and, desc, eq, isNull, lt } from "drizzle-orm";
import { getDb } from "../db";
import { adminCredentials, adminOtps } from "../db/schema";

export type OtpPurpose = "password_reset" | "password_change";

const OWNER_ID = "owner";
const PBKDF2_ITERATIONS = 100_000;
const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 45 * 1000;
const OTP_MAX_PER_HOUR = 8;
const OTP_MAX_ATTEMPTS = 5;
const OTP_RETENTION_MS = 24 * 60 * 60 * 1000;

type Credentials = {
  passwordHash: string;
  sessionSecret: string;
  envFingerprint: string;
};

export class OtpError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function getAdminEmail(): string | null {
  const email = env.ADMIN_EMAIL?.trim();
  return email || null;
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return email;
  const visible = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
  return `${visible}***@${domain}`;
}

export async function ensureOwnerCredentials(): Promise<Credentials> {
  const db = getDb();
  const envPassword = env.ADMIN_PASSWORD ?? "";
  const envFingerprint = envPassword
    ? await sha256Hex(`env:${envPassword}`)
    : "";

  let row = await db
    .select()
    .from(adminCredentials)
    .where(eq(adminCredentials.id, OWNER_ID))
    .get();

  if (!row) {
    if (!envPassword) throw new Error("Owner password is not configured");
    const created: Credentials & { id: string; updatedAt: string } = {
      id: OWNER_ID,
      passwordHash: await hashOwnerPassword(envPassword),
      sessionSecret: base64UrlEncode(randomBytes(32)),
      envFingerprint,
      updatedAt: new Date().toISOString(),
    };
    await db.insert(adminCredentials).values(created).onConflictDoNothing();
    row = await db
      .select()
      .from(adminCredentials)
      .where(eq(adminCredentials.id, OWNER_ID))
      .get();
    if (!row) throw new Error("Unable to initialise owner credentials");
    return credentialsFrom(row);
  }

  // Changing ADMIN_PASSWORD on the host is treated as an intentional reset.
  // Passwords changed from the dashboard keep the env fingerprint, so they
  // survive restarts while an env rotation still takes effect.
  if (envPassword && row.envFingerprint !== envFingerprint) {
    const rotated: Credentials & { updatedAt: string } = {
      passwordHash: await hashOwnerPassword(envPassword),
      sessionSecret: base64UrlEncode(randomBytes(32)),
      envFingerprint,
      updatedAt: new Date().toISOString(),
    };
    await db
      .update(adminCredentials)
      .set(rotated)
      .where(eq(adminCredentials.id, OWNER_ID));
    return rotated;
  }

  return credentialsFrom(row);
}

export async function verifyOwnerPassword(
  candidate: string,
): Promise<boolean> {
  try {
    const { passwordHash } = await ensureOwnerCredentials();
    return verifyPasswordHash(candidate, passwordHash);
  } catch {
    return false;
  }
}

export async function updateOwnerPassword(password: string): Promise<void> {
  await ensureOwnerCredentials();
  await getDb()
    .update(adminCredentials)
    .set({
      passwordHash: await hashOwnerPassword(password),
      sessionSecret: base64UrlEncode(randomBytes(32)),
      updatedAt: new Date().toISOString(),
    })
    .where(eq(adminCredentials.id, OWNER_ID));
}

export async function createOtp(purpose: OtpPurpose): Promise<{
  id: string;
  code: string;
  email: string;
  expiresInMinutes: number;
}> {
  const email = getAdminEmail();
  if (!email) throw new OtpError("The owner email is not configured.", 503);
  await ensureOwnerCredentials();
  const db = getDb();
  const now = Date.now();
  const nowIso = new Date(now).toISOString();

  const recent = await db
    .select({ createdAt: adminOtps.createdAt })
    .from(adminOtps)
    .where(eq(adminOtps.purpose, purpose))
    .orderBy(desc(adminOtps.createdAt))
    .limit(20)
    .all();

  const last = recent[0];
  if (last) {
    const elapsed = now - Date.parse(last.createdAt);
    if (elapsed < OTP_RESEND_COOLDOWN_MS) {
      const wait = Math.max(
        1,
        Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsed) / 1000),
      );
      throw new OtpError(
        `Please wait ${wait} second${wait === 1 ? "" : "s"} before requesting another code.`,
        429,
      );
    }
  }
  const inLastHour = recent.filter(
    (row) => now - Date.parse(row.createdAt) < 60 * 60 * 1000,
  ).length;
  if (inLastHour >= OTP_MAX_PER_HOUR) {
    throw new OtpError(
      "Too many verification codes requested. Please try again in a little while.",
      429,
    );
  }

  await db
    .delete(adminOtps)
    .where(lt(adminOtps.expiresAt, new Date(now - OTP_RETENTION_MS).toISOString()));
  await db
    .update(adminOtps)
    .set({ consumedAt: nowIso })
    .where(and(eq(adminOtps.purpose, purpose), isNull(adminOtps.consumedAt)));

  const id = crypto.randomUUID();
  const code = generateOtpCode();
  await db.insert(adminOtps).values({
    id,
    purpose,
    codeHash: await hashOtpCode(id, code),
    email,
    expiresAt: new Date(now + OTP_TTL_MS).toISOString(),
    attempts: 0,
    consumedAt: null,
    createdAt: nowIso,
  });

  return { id, code, email, expiresInMinutes: OTP_TTL_MS / 60000 };
}

export async function discardOtp(id: string): Promise<void> {
  await getDb()
    .update(adminOtps)
    .set({ consumedAt: new Date().toISOString() })
    .where(and(eq(adminOtps.id, id), isNull(adminOtps.consumedAt)));
}

export async function verifyOtp(
  id: string,
  code: string,
  purpose: OtpPurpose,
): Promise<boolean> {
  if (!id || !/^\d{6}$/.test(code)) return false;
  const db = getDb();
  const row = await db
    .select()
    .from(adminOtps)
    .where(and(eq(adminOtps.id, id), eq(adminOtps.purpose, purpose)))
    .get();
  if (
    !row ||
    row.consumedAt ||
    row.attempts >= OTP_MAX_ATTEMPTS ||
    Date.parse(row.expiresAt) < Date.now()
  ) {
    return false;
  }

  const candidate = await hashOtpCode(id, code);
  if (!timingSafeEqualHex(candidate, row.codeHash)) {
    await db
      .update(adminOtps)
      .set({ attempts: row.attempts + 1 })
      .where(eq(adminOtps.id, id));
    return false;
  }

  await db
    .update(adminOtps)
    .set({ consumedAt: new Date().toISOString() })
    .where(eq(adminOtps.id, id));
  return true;
}

function credentialsFrom(row: {
  passwordHash: string;
  sessionSecret: string;
  envFingerprint: string;
}): Credentials {
  return {
    passwordHash: row.passwordHash,
    sessionSecret: row.sessionSecret,
    envFingerprint: row.envFingerprint,
  };
}

function generateOtpCode(): string {
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  return String(values[0] % 1_000_000).padStart(6, "0");
}

async function hashOtpCode(id: string, code: string): Promise<string> {
  const { sessionSecret } = await ensureOwnerCredentials();
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(`wakzin-otp:${sessionSecret}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${id}:${code}`),
  );
  return Array.from(new Uint8Array(signature))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function hashOwnerPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await derivePassword(password, salt, PBKDF2_ITERATIONS);
  return `pbkdf2_sha256$${PBKDF2_ITERATIONS}$${base64UrlEncode(salt)}$${base64UrlEncode(derived)}`;
}

async function verifyPasswordHash(
  candidate: string,
  stored: string,
): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2_sha256") return false;
  const iterations = Number(parts[1]);
  if (
    !Number.isInteger(iterations) ||
    iterations < 1_000 ||
    iterations > PBKDF2_ITERATIONS
  ) {
    return false;
  }
  try {
    const salt = base64UrlDecode(parts[2]);
    const expected = base64UrlDecode(parts[3]);
    const derived = await derivePassword(candidate, salt, iterations);
    return timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

async function derivePassword(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    key,
    256,
  );
  return new Uint8Array(bits);
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function randomBytes(length: number): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(new ArrayBuffer(length));
  crypto.getRandomValues(bytes);
  return bytes;
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index += 1) {
    diff |= a[index] ^ b[index];
  }
  return diff === 0;
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index += 1) {
    diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  }
  return diff === 0;
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function base64UrlDecode(value: string): Uint8Array<ArrayBuffer> {
  const padded = value
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}
