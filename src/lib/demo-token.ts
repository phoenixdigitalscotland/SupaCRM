import { createHmac, timingSafeEqual } from "node:crypto";

const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7;

function demoSecret(): string {
  const explicit = process.env.DEMO_MODULES_SECRET;
  if (explicit) return explicit;
  if (process.env.NODE_ENV === "production") {
    throw new Error("DEMO_MODULES_SECRET must be set in production");
  }
  return process.env.CRON_SECRET ?? "local-dev-demo-modules-secret";
}

function sign(payload: string): string {
  return createHmac("sha256", demoSecret()).update(payload).digest("base64url");
}

/** Short-lived HMAC token embedded in demo/published pages for module autosave. */
export function createDemoModuleToken(siteId: number, slug: string): string {
  const expiresAt = Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS;
  const payload = Buffer.from(JSON.stringify({ siteId, slug, expiresAt })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

/** Verify the token is intact, unexpired, and bound to this site/slug. */
export function verifyDemoModuleToken(token: unknown, siteId: number, slug: string): boolean {
  if (typeof token !== "string" || !token) return false;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return false;

  const expected = sign(payload);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;

  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      siteId?: unknown;
      slug?: unknown;
      expiresAt?: unknown;
    };
    return (
      decoded.siteId === siteId &&
      decoded.slug === slug &&
      typeof decoded.expiresAt === "number" &&
      decoded.expiresAt > Math.floor(Date.now() / 1000)
    );
  } catch {
    return false;
  }
}
