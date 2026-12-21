import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

/**
 * Long-lived signed token for the 1x1 email open pixel. Old emails should stay
 * trackable, so the token has no expiry.
 */
const PURPOSE = "email-open";

function emailOpenSecret(): string {
  const explicit = process.env.EMAIL_OPEN_TOKEN_SECRET;
  if (explicit) return explicit;
  const fallback =
    process.env.REVIEW_TOKEN_SECRET ??
    process.env.DEMO_MODULES_SECRET ??
    process.env.CRON_SECRET;
  if (process.env.NODE_ENV === "production") {
    if (!fallback) throw new Error("REVIEW_TOKEN_SECRET must be set in production");
    return fallback;
  }
  return fallback ?? "local-dev-email-open-secret";
}

function sign(payload: string): string {
  return createHmac("sha256", emailOpenSecret()).update(payload).digest("base64url");
}

export function createEmailOpenToken(businessId: number): string {
  if (!Number.isInteger(businessId) || businessId <= 0) throw new Error("Invalid business id");
  const payload = Buffer.from(
    JSON.stringify({ purpose: PURPOSE, businessId, nonce: randomUUID() }),
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function readEmailOpenToken(token: unknown): { businessId: number; nonce: string } | null {
  if (typeof token !== "string" || !token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;

  const expected = sign(payload);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      purpose?: unknown;
      businessId?: unknown;
      nonce?: unknown;
    };
    if (
      decoded.purpose !== PURPOSE ||
      !Number.isInteger(decoded.businessId) ||
      typeof decoded.nonce !== "string" ||
      !decoded.nonce
    ) {
      return null;
    }
    return { businessId: decoded.businessId as number, nonce: decoded.nonce };
  } catch {
    return null;
  }
}
