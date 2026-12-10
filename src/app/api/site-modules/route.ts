import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { demoSites } from "@/db/schema";
import { saveModulesPatch } from "@/modules/demos/module-service";
import { verifyDemoModuleToken } from "@/lib/demo-token";
import type { SiteModulesPatch } from "@/templates/types";

export const runtime = "nodejs";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_SAVES = 40;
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

export async function POST(req: Request) {
  try {
    const contentLength = Number(req.headers.get("content-length") || "0");
    if (Number.isFinite(contentLength) && contentLength > 100_000) {
      return NextResponse.json({ ok: false, message: "Request too large." }, { status: 413 });
    }
    const body = (await req.json()) as {
      siteId?: number;
      slug?: string;
      token?: string;
      modules?: SiteModulesPatch;
    };
    const siteId = Number(body.siteId);
    const slug = String(body.slug ?? "");
    if (!Number.isInteger(siteId) || siteId <= 0 || !/^[a-z0-9-]{1,80}$/.test(slug)) {
      return NextResponse.json({ ok: false, message: "Invalid site." }, { status: 400 });
    }
    if (!verifyDemoModuleToken(body.token, siteId, slug)) {
      return NextResponse.json({ ok: false, message: "Invalid or expired save token." }, { status: 401 });
    }

    const [demo] = await db
      .select({ slug: demoSites.slug, status: demoSites.status })
      .from(demoSites)
      .where(eq(demoSites.id, siteId));
    if (!demo || demo.slug !== slug || (demo.status !== "demo" && demo.status !== "published")) {
      return NextResponse.json({ ok: false, message: "Module changes are closed for this site." }, { status: 403 });
    }
    if (rateLimited(clientIp(req), siteId)) {
      return NextResponse.json({ ok: false, message: "Too many saves. Please try again shortly." }, { status: 429 });
    }

    const result = await saveModulesPatch(siteId, body.modules ?? {});
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid request." }, { status: 400 });
  }
}
