import { createHmac, timingSafeEqual } from "node:crypto";

/** Review links are deliberately long-lived so clients can return to them. */
const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30;
const PURPOSE = "site-review";

export interface ReviewTokenPayload {
  siteId: number;
  slug: string;
}

function reviewSecret(): string {
  const explicit = process.env.REVIEW_TOKEN_SECRET;
  if (explicit) return explicit;
  if (process.env.NODE_ENV === "production") {
    throw new Error("REVIEW_TOKEN_SECRET must be set in production");
  }
  return process.env.DEMO_MODULES_SECRET ?? process.env.CRON_SECRET ?? "local-dev-review-secret";
}

function sign(payload: string): string {
  return createHmac("sha256", reviewSecret()).update(payload).digest("base64url");
}

/** Create a signed, expiring magic link token for a client review. */
export function createReviewToken(siteId: number, slug: string): string {
  const expiresAt = Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS;
  const payload = Buffer.from(JSON.stringify({ purpose: PURPOSE, siteId, slug, expiresAt })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

/** Read and validate a review token without needing the site id up front. */
export function readReviewToken(token: unknown): ReviewTokenPayload | null {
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
      siteId?: unknown;
      slug?: unknown;
      expiresAt?: unknown;
    };
    if (
      decoded.purpose !== PURPOSE ||
      !Number.isInteger(decoded.siteId) ||
      typeof decoded.slug !== "string" ||
      typeof decoded.expiresAt !== "number" ||
      decoded.expiresAt <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return { siteId: decoded.siteId as number, slug: decoded.slug };
  } catch {
    return null;
  }
}

/** Verify that a token belongs to the expected site and slug. */
export function verifyReviewToken(token: unknown, siteId: number, slug: string): boolean {
  const decoded = readReviewToken(token);
  return Boolean(decoded && decoded.siteId === siteId && decoded.slug === slug);
}
