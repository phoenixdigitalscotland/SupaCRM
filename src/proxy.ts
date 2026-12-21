import { NextResponse, type NextRequest } from "next/server";
import { adminMisconfiguredResponse, adminUnauthorizedResponse, getAdminPassword, isAdminAuthorized } from "@/lib/admin-auth";

/**
 * 1. Subdomain hosting — when SITES_ROOT_DOMAIN is set (e.g. "demos.example.com" with a
 *    wildcard DNS record), `acme-plumbing-x7k2.demos.example.com` is served from
 *    /sites/acme-plumbing-x7k2.
 * 2. CRM protection — HTTP Basic auth (any username) when ADMIN_PASSWORD is set.
 *    In production, ADMIN_PASSWORD is required for non-public routes (fail closed).
 */
function isPublicPath(pathname: string): boolean {
  return (
    pathname.startsWith("/sites/") ||
    pathname.startsWith("/api/sites/") ||
    pathname.startsWith("/review/") ||
    pathname.startsWith("/api/review/") ||
    pathname.startsWith("/api/unsubscribe/") ||
    pathname.startsWith("/api/email/open/") ||
    pathname === "/api/site-modules" ||
    pathname === "/api/site-theme" ||
    pathname === "/api/customize" ||
    pathname === "/api/health" ||
    pathname === "/api/cron/followups"
  );
}

export function proxy(req: NextRequest) {
  const root = process.env.SITES_ROOT_DOMAIN?.replace(/^\.+/, "").toLowerCase();
  const host = (req.headers.get("host") ?? "").split(":")[0].toLowerCase();
  const { pathname } = req.nextUrl;

  if (root && host.endsWith(`.${root}`)) {
    const slug = host.slice(0, -(root.length + 1));
    if (slug && !slug.includes(".") && slug !== "www" && /^[a-z0-9-]{1,80}$/.test(slug)) {
      if (pathname.startsWith("/api/") || pathname.startsWith("/_next/")) return NextResponse.next();
      const url = req.nextUrl.clone();
      url.pathname = `/sites/${slug}${pathname === "/" ? "" : pathname}`;
      return NextResponse.rewrite(url);
    }
    if (slug && slug !== "www") return new NextResponse("Not found", { status: 404 });
  }

  if (isPublicPath(pathname)) return NextResponse.next();

  const password = getAdminPassword();
  if (!password) {
    if (process.env.NODE_ENV === "production") return adminMisconfiguredResponse();
    return NextResponse.next(); // local dev convenience
  }

  if (!isAdminAuthorized(req.headers.get("authorization"))) {
    return adminUnauthorizedResponse();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
