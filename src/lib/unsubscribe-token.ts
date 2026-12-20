import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Long-lived signed token for one-click email unsubscribe links.
 * Deliberately has no expiry: a recipient may click an old email months later.
 */
const PURPOSE = "business-unsubscribe";

function unsubscribeSecret(): string {
  const explicit = process.env.UNSUBSCRIBE_TOKEN_SECRET;
  if (explicit) return explicit;
  // REVIEW_TOKEN_SECRET is already required in production, so reusing it keeps
  // deployment simple while still giving operators the option to rotate separately.
  if (process.env.NODE_ENV === "production") {
    const review = process.env.REVIEW_TOKEN_SECRET;
    if (review) return review;
    throw new Error("REVIEW_TOKEN_SECRET must be set in production");
  }
  return (
    process.env.REVIEW_TOKEN_SECRET ??
    process.env.DEMO_MODULES_SECRET ??
    process.env.CRON_SECRET ??
    "local-dev-unsubscribe-secret"
  );
}

function sign(payload: string): string {
  return createHmac("sha256", unsubscribeSecret()).update(payload).digest("base64url");
}

export function createUnsubscribeToken(businessId: number): string {
  if (!Number.isInteger(businessId) || businessId <= 0) throw new Error("Invalid business id");
  const payload = Buffer.from(JSON.stringify({ purpose: PURPOSE, businessId })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function readUnsubscribeToken(token: unknown): { businessId: number } | null {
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
    };
    if (decoded.purpose !== PURPOSE || !Number.isInteger(decoded.businessId)) return null;
    return { businessId: decoded.businessId as number };
  } catch {
    return null;
  }
}
