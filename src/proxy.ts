import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

/**
 * 1. Subdomain hosting — when SITES_ROOT_DOMAIN is set (e.g. "demos.example.com" with a
 *    wildcard DNS record), `acme-plumbing-x7k2.demos.example.com` is served from
 *    /sites/acme-plumbing-x7k2. Each generated demo therefore feels like its own site.
 * 2. Optional CRM protection — when ADMIN_PASSWORD is set, the CRM requires HTTP Basic auth
 *    (any username). Hosted demo sites and the health check always stay public.
 */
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
    // Unknown/invalid subdomain: don't rewrite; fall through to 404-ish handling.
    if (slug && slug !== "www") return new NextResponse("Not found", { status: 404 });
  }

  const password = process.env.ADMIN_PASSWORD;
  const isPublic =
    pathname.startsWith("/sites/") ||
    pathname.startsWith("/api/sites/") ||
    pathname.startsWith("/review/") ||
    pathname.startsWith("/api/review/") ||
    pathname === "/api/health";
  if (!password || isPublic) return NextResponse.next();

  const auth = req.headers.get("authorization") ?? "";
  if (auth.startsWith("Basic ")) {
    try {
      const decoded = atob(auth.slice(6));
      const provided = decoded.slice(decoded.indexOf(":") + 1);
      if (
        provided.length === password.length &&
        timingSafeEqual(Buffer.from(provided), Buffer.from(password))
      ) {
        return NextResponse.next();
      }
    } catch {
      /* fall through */
    }
  }
  return new NextResponse("Authentication required", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="SiteReach CRM"' },
  });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
