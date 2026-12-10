import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { customizationRequests, demoSites } from "@/db/schema";
import { getSettings } from "@/modules/settings/service";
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

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid JSON" }, { status: 400 });
  }

  const slug = String(body.slug ?? "").trim();
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) {
    return NextResponse.json({ ok: false, message: "Invalid slug" }, { status: 400 });
  }

  // Honeypot
  if (body.website_hp) {
    return NextResponse.json({ ok: true, message: "Received" }, { status: 200 });
  }

  const [demo] = await db.select().from(demoSites).where(eq(demoSites.slug, slug));
  if (!demo) {
    return NextResponse.json({ ok: false, message: "Demo not found" }, { status: 404 });
  }

  const features = Array.isArray(body.features)
    ? body.features.filter((f) => typeof f === "string" && FEATURES.includes(f as string))
    : [];

  const logoUrl = String(body.logoUrl ?? "").trim().slice(0, 2_000_000);
  const primaryColor = String(body.primaryColor ?? "").trim().slice(0, 20);
  const accentColor = String(body.accentColor ?? "").trim().slice(0, 20);
  const headingFont = String(body.headingFont ?? "").trim().slice(0, 60);
  const bodyFont = String(body.bodyFont ?? "").trim().slice(0, 60);
  const customFontName = String(body.customFontName ?? "").trim().slice(0, 80);
  const customFontData = String(body.customFontData ?? "").trim().slice(0, 2_000_000);
  const customFontLicenseConfirmed = body.customFontLicenseConfirmed === true;
  const readyForContent = body.readyForContent === true;
  const extraRequest = String(body.extraRequest ?? "").trim().slice(0, 4000);

  const usesCustom = headingFont === "__custom__" || bodyFont === "__custom__" || Boolean(customFontData);
  if (usesCustom && (!customFontName || !customFontData || !customFontLicenseConfirmed)) {
    return NextResponse.json({ ok: false, message: "Custom font upload requires a font file and license confirmation." }, { status: 400 });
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
      await transport.sendMail({
        from: settings.mailFrom,
        to: settings.agencyEmail || settings.mailFrom,
        subject: `${readyForContent ? "Ready for content customisation" : "New customization request"}: ${demo.slug}`,
        text: `Demo: ${slug}\nBusiness ID: ${demo.businessId}\nReady for content customisation: ${readyForContent ? "yes" : "no"}\n\nLogo: ${logoUrl ? "provided" : "none"}\nPrimary color: ${primaryColor || "default"}\nAccent color: ${accentColor || "default"}\nHeading font: ${headingFont || "default"}\nBody font: ${bodyFont || "default"}\nCustom font: ${customFontName ? `${customFontName} (${customFontLicenseConfirmed ? "license confirmed" : "license NOT confirmed"})` : "none"}\nFeatures: ${featureList}\n\nExtra request:\n${extraRequest || "(none)"}\n`,
      });
    }
  } catch {
    // ignore email errors
  }

  return NextResponse.json({ ok: true, id: created.id, message: "Request saved" }, { status: 201 });
}