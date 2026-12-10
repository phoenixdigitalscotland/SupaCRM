import { timingSafeEqual } from "node:crypto";

export function getAdminPassword(): string {
  return process.env.ADMIN_PASSWORD ?? "";
}

export function isAdminConfigured(): boolean {
  return getAdminPassword().length > 0;
}

export function isAdminAuthorized(authHeader: string | null): boolean {
  const password = getAdminPassword();
  if (!password) {
    // Fail closed in production; allow local dev convenience.
    return process.env.NODE_ENV !== "production";
  }
  if (!authHeader?.startsWith("Basic ")) return false;
  try {
    const decoded = atob(authHeader.slice(6));
    const idx = decoded.indexOf(":");
    const provided = idx >= 0 ? decoded.slice(idx + 1) : decoded;
    const a = Buffer.from(provided);
    const b = Buffer.from(password);
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function adminUnauthorizedResponse(): Response {
  return new Response("Authentication required", {
    status: 401,
    headers: {
      "WWW-Authenticate": 'Basic realm="SiteReach CRM"',
      "Cache-Control": "no-store",
    },
  });
}

export function adminMisconfiguredResponse(): Response {
  return new Response("Server authentication is not configured", {
    status: 503,
    headers: { "Cache-Control": "no-store" },
  });
}
