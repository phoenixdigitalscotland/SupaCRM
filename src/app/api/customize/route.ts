import { NextResponse } from "next/server";
import { db } from "@/db";
import { customizationRequests, demoSites } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSettings } from "@/modules/settings/service";
import { withEmailSignature } from "@/modules/email/signature";
import { createTransport } from "nodemailer";

export const dynamic = "force-dynamic";

const FEATURES = [
  "booking",
  "payments",
  "quote-generator",
  "chatbot",
  "contact-form",
  "gallery",
  "testimonials",
  "faq",
  "blog",
  "newsletter",
];

const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 8;
const attempts = new Map<string, { count: number; resetAt: number }>();

const escHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  const direct = forwarded?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
  return direct.replace(/[^a-zA-Z0-9:._-]/g, "").slice(0, 64) || "unknown";
}

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const current = attempts.get(ip);
  if (!current || now >= current.resetAt) {
    if (attempts.size > 5000) attempts.clear();
    attempts.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  current.count += 1;
  return current.count > MAX_REQUESTS;
}

function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // non-browser/server clients
  try {
    const o = new URL(origin);
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
    if (!host) return false;
    const proto = req.headers.get("x-forwarded-proto") || "https";
    const expected = `${proto}://${host}`.replace(/\/+$/, "");
    return `${o.protocol}//${o.host}` === expected || o.host === host;
  } catch {
    return false;
  }
}

function asString(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

function isHexColor(v: string): boolean {
  return v === "" || /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(v);
}

const FONT_RE = /^[A-Za-z0-9 +_-]{0,60}$/;
const FONT_NAME_RE = /^[A-Za-z0-9 ._-]{1,80}$/;

function parseDataUrl(v: string, allowedMimes: string[], maxBytes: number): { ok: boolean; mime?: string; bytes?: number; dataUrl?: string } {
  if (!v) return { ok: true, dataUrl: "" };
  const m = /^data:([a-z0-9.+/-]+);base64,([A-Za-z0-9+/=\r\n]+)$/.exec(v);
  if (!m) return { ok: false };
  const mime = m[1].toLowerCase();
  if (!allowedMimes.includes(mime)) return { ok: false };
  const b64 = m[2].replace(/\s+/g, "");
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) return { ok: false };
  const bytes = Math.floor((b64.length * 3) / 4) - (b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0);
  if (bytes <= 0 || bytes > maxBytes) return { ok: false };
  return { ok: true, mime, bytes, dataUrl: `data:${mime};base64,${b64}` };
}

export async function POST(req: Request) {
  const ip = clientIp(req);
  if (rateLimited(ip)) {
    return NextResponse.json({ ok: false, message: "Too many requests. Please try again later." }, { status: 429 });
  }
  if (!sameOrigin(req)) {
    return NextResponse.json({ ok: false, message: "Invalid request origin." }, { status: 403 });
  }

  const contentLength = Number(req.headers.get("content-length") || "0");
  if (Number.isFinite(contentLength) && contentLength > 3_000_000) {
    return NextResponse.json({ ok: false, message: "Request too large." }, { status: 413 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid JSON" }, { status: 400 });
  }

  const slug = asString(body.slug, 80).toLowerCase();
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) {
    return NextResponse.json({ ok: false, message: "Invalid slug" }, { status: 400 });
  }

  // Honeypot
  if (asString(body.website_hp, 200)) {
    return NextResponse.json({ ok: true, message: "Received" }, { status: 200 });
  }

  const [demo] = await db.select().from(demoSites).where(eq(demoSites.slug, slug));
  if (!demo) {
    return NextResponse.json({ ok: false, message: "Demo not found" }, { status: 404 });
  }

  const features = Array.isArray(body.features)
    ? body.features.filter((f) => typeof f === "string" && FEATURES.includes(f as string)).slice(0, 20)
    : [];

  const logoParsed = parseDataUrl(asString(body.logoUrl, 2_000_000), ["image/png", "image/jpeg", "image/webp", "image/svg+xml"], 500 * 1024);
  if (!logoParsed.ok) return NextResponse.json({ ok: false, message: "Invalid logo upload." }, { status: 400 });
  const logoUrl = logoParsed.dataUrl || "";

  const primaryColor = asString(body.primaryColor, 20);
  const accentColor = asString(body.accentColor, 20);
  if (!isHexColor(primaryColor) || !isHexColor(accentColor)) {
    return NextResponse.json({ ok: false, message: "Invalid color value." }, { status: 400 });
  }

  const headingFont = asString(body.headingFont, 60);
  const bodyFont = asString(body.bodyFont, 60);
  if (!FONT_RE.test(headingFont) || !FONT_RE.test(bodyFont)) {
    return NextResponse.json({ ok: false, message: "Invalid font selection." }, { status: 400 });
  }

  const customFontName = asString(body.customFontName, 80);
  const customFontParsed = parseDataUrl(
    asString(body.customFontData, 2_000_000),
    ["font/woff2", "font/woff", "font/ttf", "font/otf", "application/font-woff", "application/font-woff2", "application/x-font-ttf", "application/x-font-otf", "application/octet-stream"],
    1024 * 1024,
  );
  if (!customFontParsed.ok) return NextResponse.json({ ok: false, message: "Invalid font upload." }, { status: 400 });
  const customFontData = customFontParsed.dataUrl || "";
  const customFontLicenseConfirmed = body.customFontLicenseConfirmed === true;
  const readyForContent = body.readyForContent === true;
  const extraRequest = asString(body.extraRequest, 4000);

  const usesCustom = headingFont === "__custom__" || bodyFont === "__custom__" || Boolean(customFontData);
  if (usesCustom) {
    if (!customFontName || !FONT_NAME_RE.test(customFontName) || !customFontData || !customFontLicenseConfirmed) {
      return NextResponse.json({ ok: false, message: "Custom font upload requires a valid font file and license confirmation." }, { status: 400 });
    }
  }

  const [created] = await db
    .insert(customizationRequests)
    .values({
      demoSiteId: demo.id,
      businessId: demo.businessId,
      logoUrl,
      primaryColor,
      accentColor,
      headingFont: usesCustom && headingFont === "__custom__" ? customFontName : headingFont,
      bodyFont: usesCustom && bodyFont === "__custom__" ? customFontName : bodyFont,
      features,
      extraRequest: customFontName ? `${extraRequest}${extraRequest ? "\n\n" : ""}[Custom font] ${customFontName} (license confirmed: ${customFontLicenseConfirmed ? "yes" : "no"})` : extraRequest,
      status: "pending",
    })
    .returning();

  // Email the agency (best-effort).
  try {
    const settings = await getSettings();
    if (settings.smtpHost && settings.mailFrom) {
      const transport = createTransport({
        host: settings.smtpHost,
        port: Number(settings.smtpPort) || 587,
        secure: settings.smtpSecure,
        auth: settings.smtpUser ? { user: settings.smtpUser, pass: settings.smtpPass } : undefined,
      });
      const featureList = features.length ? features.join(", ") : "none";
      const text = `Demo: ${slug}\nBusiness ID: ${demo.businessId}\nReady for content customisation: ${readyForContent ? "yes" : "no"}\n\nLogo: ${logoUrl ? "provided" : "none"}\nPrimary color: ${primaryColor || "default"}\nAccent color: ${accentColor || "default"}\nHeading font: ${headingFont || "default"}\nBody font: ${bodyFont || "default"}\nCustom font: ${customFontName ? `${customFontName} (${customFontLicenseConfirmed ? "license confirmed" : "license NOT confirmed"})` : "none"}\nFeatures: ${featureList}\n\nExtra request:\n${extraRequest || "(none)"}\n`;
      const mail = withEmailSignature({
        subject: `${readyForContent ? "Ready for content customisation" : "New customization request"}: ${demo.slug}`,
        text,
        html: `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1f2937"><pre style="white-space:pre-wrap;margin:0 0 16px;font:inherit;line-height:1.6">${escHtml(text)}</pre></div>`,
      });
      await transport.sendMail({
        from: settings.mailFrom,
        to: settings.agencyEmail || "hello@phoenixdigitalscotland.co.uk",
        replyTo: settings.agencyEmail || undefined,
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
      });
    }
  } catch {
    // ignore email errors
  }

  return NextResponse.json({ ok: true, id: created.id, message: "Request saved" }, { status: 201 });
}
