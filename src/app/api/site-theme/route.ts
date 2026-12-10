import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { demoSites } from "@/db/schema";
import { verifyDemoModuleToken } from "@/lib/demo-token";
import { revalidateTag } from "next/cache";
import { normalizeModuleSelections } from "@/templates/modules";
import { resetReviewOnChange } from "@/modules/reviews/service";
import type { SiteContentPatch } from "@/templates/types";

export const runtime = "nodejs";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_SAVES = 20;
const attempts = new Map<string, { count: number; resetAt: number }>();

function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  const direct = forwarded?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
  return direct.replace(/[^a-zA-Z0-9:._-]/g, "").slice(0, 64) || "unknown";
}
function rateLimited(ip: string, siteId: number): boolean {
  const key = `${ip}:${siteId}`;
  const now = Date.now();
  const current = attempts.get(key);
  if (!current || now >= current.resetAt) {
    if (attempts.size > 2000) attempts.clear();
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  current.count += 1;
  return current.count > MAX_SAVES;
}
function asString(v: unknown, max: number): string | undefined {
  return typeof v === "string" ? v.slice(0, max) : undefined;
}
function isHexColor(v: string): boolean {
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(v);
}
const FONT_RE = /^[A-Za-z0-9 +_.-]{1,60}$/;

export async function POST(req: Request) {
  try {
    const contentLength = Number(req.headers.get("content-length") || "0");
    if (Number.isFinite(contentLength) && contentLength > 2_500_000) {
      return NextResponse.json({ ok: false, message: "Request too large." }, { status: 413 });
    }
    const body = (await req.json()) as any;
    const siteId = Number(body.siteId);
    const slug = String(body.slug ?? "");
    if (!Number.isInteger(siteId) || siteId <= 0 || !/^[a-z0-9-]{1,80}$/.test(slug)) {
      return NextResponse.json({ ok: false, message: "Invalid site." }, { status: 400 });
    }
    if (!verifyDemoModuleToken(body.token, siteId, slug)) {
      return NextResponse.json({ ok: false, message: "Invalid or expired save token." }, { status: 401 });
    }
    const [demo] = await db.select({ slug: demoSites.slug, status: demoSites.status, contentPatch: demoSites.contentPatch, contentVersion: demoSites.contentVersion }).from(demoSites).where(eq(demoSites.id, siteId));
    if (!demo || demo.slug !== slug || (demo.status !== "demo" && demo.status !== "published")) {
      return NextResponse.json({ ok: false, message: "Changes are closed for this site." }, { status: 403 });
    }
    if (rateLimited(clientIp(req), siteId)) {
      return NextResponse.json({ ok: false, message: "Too many saves. Please try again shortly." }, { status: 429 });
    }

    const themeIn = body.theme && typeof body.theme === "object" ? body.theme : {};
    const theme: any = {};
    for (const k of ["primary","onPrimary","accent","bg","surface","text","muted"] as const) {
      const v = asString(themeIn[k], 20);
      if (v && isHexColor(v)) theme[k] = v;
    }
    for (const k of ["headingFont","bodyFont","customFontName"] as const) {
      const v = asString(themeIn[k], 80);
      if (v && FONT_RE.test(v)) theme[k] = v;
    }
    const data = asString(themeIn.customFontData, 2_000_000);
    if (data && /^data:font\/(woff2|woff|ttf|otf);base64,[A-Za-z0-9+/=\r\n]+$/.test(data)) {
      // basic decoded-size guard (base64 length approximation)
      const b64 = data.split(",", 2)[1] || "";
      const bytes = Math.floor((b64.length * 3) / 4);
      if (bytes > 1024 * 1024) {
        return NextResponse.json({ ok: false, message: "Custom font is too large (max 1MB)." }, { status: 400 });
      }
      theme.customFontData = data;
    }
    if (Object.keys(theme).length === 0) return NextResponse.json({ ok: true, message: "No changes." });

    const existing = (demo.contentPatch ?? {}) as SiteContentPatch;
    const nextPatch: SiteContentPatch = { ...existing, theme: { ...(existing.theme as any), ...theme } };
    if (existing.modules?.selections) nextPatch.modules = { selections: normalizeModuleSelections(existing.modules.selections) };

    if (JSON.stringify(existing) === JSON.stringify(nextPatch)) {
      return NextResponse.json({ ok: true, message: "No changes." });
    }
    const nextVersion = demo.contentVersion + 1;
    await db.update(demoSites).set({ contentPatch: nextPatch, contentVersion: nextVersion, updatedAt: new Date() }).where(eq(demoSites.id, siteId));
    await resetReviewOnChange(siteId, nextVersion);
    revalidateTag("demos", { expire: 0 });
    return NextResponse.json({ ok: true, message: "Saved." });
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid request." }, { status: 400 });
  }
}
