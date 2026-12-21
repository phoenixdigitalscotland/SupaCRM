import { eq } from "drizzle-orm";
import nodemailer from "nodemailer";
import { db } from "@/db";
import { activities, businesses, emailLogs } from "@/db/schema";
import { buildDemoUrl, generateDemo, getBaseUrl, getDemoBySlug, getDemoForBusiness, getDemoUrl } from "@/modules/demos/service";
import { getSettings, isSmtpConfigured, type AppSettings } from "@/modules/settings/service";
import {
  composeChangesEmail,
  composeDemoEmail,
  composeFollowUpEmail,
  composeLiveEmail,
  composeWonEmail,
} from "./compose";
import { generateContractPdf, generateInvoicePdf } from "./pdf";
import { withEmailSignature } from "./signature";
import { applyPatch } from "@/modules/demos/content";

function createTransport(s: AppSettings) {
  const port = Number(s.smtpPort) || 587;
  return nodemailer.createTransport({
    host: s.smtpHost,
    port,
    secure: s.smtpSecure || port === 465,
    auth: s.smtpUser ? { user: s.smtpUser, pass: s.smtpPass } : undefined,
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 20_000,
  });
}

export async function verifySmtp(): Promise<{ ok: boolean; message: string }> {
  const s = await getSettings();
  if (!isSmtpConfigured(s)) {
    return { ok: false, message: "Add an SMTP host and a “from” address first." };
  }
  try {
    await createTransport(s).verify();
    return { ok: true, message: "Connected to the SMTP server successfully." };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Could not connect." };
  }
}

export async function sendTestEmail(to: string): Promise<{ ok: boolean; message: string }> {
  const s = await getSettings();
  if (!isSmtpConfigured(s)) return { ok: false, message: "SMTP is not configured yet." };
  try {
    const mail = withEmailSignature({
      subject: "SiteReach test email",
      text: "Your SMTP settings work. You're ready to send demo websites!",
      html: `<p style="font-size:16px;line-height:1.6;color:#1f2937">Your SMTP settings work. You're ready to send demo websites!</p>`,
    });
    await createTransport(s).sendMail({
      from: s.mailFrom,
      to,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
    });
    return { ok: true, message: `Test email sent to ${to}.` };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Send failed." };
  }
}

export interface SendResult {
  ok: boolean;
  message: string;
  url?: string;
}

function optOutResult(business: { name: string }): SendResult {
  return {
    ok: false,
    message: `${business.name} has opted out of emails. Re-enable email on the business record to send again.`,
  };
}

/**
 * Send the demo-website email to a business. Generates the demo first if it doesn't exist.
 * Every attempt is written to email_logs and the activity timeline.
 */
export async function sendDemoEmail(businessId: number): Promise<SendResult> {
  const [business] = await db.select().from(businesses).where(eq(businesses.id, businessId));
  if (!business) return { ok: false, message: "Business not found." };
  if (!business.email.trim()) return { ok: false, message: `${business.name}: no email address.` };
  if (business.emailOptedOutAt) return optOutResult(business);

  const settings = await getSettings();
  let demo = await getDemoForBusiness(businessId);
  if (!demo) demo = (await generateDemo(businessId)).demo;

  const url = buildDemoUrl(demo.slug, await getBaseUrl(settings), settings);
  const mail = composeDemoEmail(business, url, settings);

  const log = async (status: "sent" | "failed", error = "", messageId = "") => {
    await db.insert(emailLogs).values({
      businessId,
      demoSiteId: demo!.id,
      toEmail: business.email,
      subject: mail.subject,
      body: mail.text,
      status,
      kind: "demo",
      error,
      messageId,
      trackingToken: mail.trackingToken,
    });
  };

  if (!isSmtpConfigured(settings)) {
    const error = "SMTP is not configured. Add your server details in Settings.";
    await log("failed", error);
    return { ok: false, message: error, url };
  }

  try {
    const info = await createTransport(settings).sendMail({
      from: settings.mailFrom,
      to: business.email,
      replyTo: settings.agencyEmail || undefined,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
      headers: mail.headers,
    });
    await log("sent", "", info.messageId ?? "");
    await db.insert(activities).values({
      businessId,
      type: "email",
      message: `Emailed demo link to ${business.email}.`,
    });
    if (business.status === "lead" || business.status === "demo_ready") {
      await db.update(businesses).set({ status: "contacted", updatedAt: new Date() }).where(eq(businesses.id, businessId));
    }
    return { ok: true, message: `Sent to ${business.email}.`, url };
  } catch (e) {
    const error = e instanceof Error ? e.message : "Unknown SMTP error";
    await log("failed", error);
    await db.insert(activities).values({
      businessId,
      type: "email",
      message: `Email to ${business.email} failed: ${error}`,
    });
    return { ok: false, message: `${business.name}: ${error}`, url };
  }
}

export async function sendLiveEmail(businessId: number): Promise<SendResult> {
  const [business] = await db.select().from(businesses).where(eq(businesses.id, businessId));
  if (!business) return { ok: false, message: "Business not found." };
  if (!business.email.trim()) return { ok: false, message: `${business.name}: no email address.` };
  if (business.emailOptedOutAt) return optOutResult(business);

  const settings = await getSettings();
  const demo = await getDemoForBusiness(businessId);
  if (!demo) return { ok: false, message: `${business.name}: no demo site.` };

  const url = await getDemoUrl(demo.slug);
  const mail = composeLiveEmail(business, url, settings);

  const log = async (status: "sent" | "failed", error = "", messageId = "") => {
    await db.insert(emailLogs).values({ businessId, demoSiteId: demo!.id, toEmail: business.email, subject: mail.subject, body: mail.text, status, kind: "live", error, messageId, trackingToken: mail.trackingToken });
  };

  if (!isSmtpConfigured(settings)) {
    const error = "SMTP is not configured.";
    await log("failed", error);
    return { ok: false, message: error, url };
  }
  try {
    const info = await createTransport(settings).sendMail({ from: settings.mailFrom, to: business.email, replyTo: settings.agencyEmail || undefined, subject: mail.subject, text: mail.text, html: mail.html, headers: mail.headers });
    await log("sent", "", info.messageId ?? "");
    await db.insert(activities).values({ businessId, type: "email", message: `Emailed live link to ${business.email}.` });
    return { ok: true, message: `Sent to ${business.email}.`, url };
  } catch (e) {
    const error = e instanceof Error ? e.message : "Unknown SMTP error";
    await log("failed", error);
    return { ok: false, message: `${business.name}: ${error}`, url };
  }
}

export async function sendChangesAppliedEmail(businessId: number): Promise<SendResult> {
  const [business] = await db.select().from(businesses).where(eq(businesses.id, businessId));
  if (!business) return { ok: false, message: "Business not found." };
  if (!business.email.trim()) return { ok: false, message: `${business.name}: no email address.` };
  if (business.emailOptedOutAt) return optOutResult(business);

  const settings = await getSettings();
  const demo = await getDemoForBusiness(businessId);
  if (!demo) return { ok: false, message: `${business.name}: no demo site.` };

  const url = await getDemoUrl(demo.slug);
  const mail = composeChangesEmail(business, url, settings);

  const log = async (status: "sent" | "failed", error = "", messageId = "") => {
    await db.insert(emailLogs).values({ businessId, demoSiteId: demo!.id, toEmail: business.email, subject: mail.subject, body: mail.text, status, kind: "changes", error, messageId, trackingToken: mail.trackingToken });
  };

  if (!isSmtpConfigured(settings)) {
    const error = "SMTP is not configured.";
    await log("failed", error);
    return { ok: false, message: error, url };
  }
  try {
    const info = await createTransport(settings).sendMail({ from: settings.mailFrom, to: business.email, replyTo: settings.agencyEmail || undefined, subject: mail.subject, text: mail.text, html: mail.html, headers: mail.headers });
    await log("sent", "", info.messageId ?? "");
    await db.insert(activities).values({ businessId, type: "email", message: `Emailed changes-applied notice to ${business.email}.` });
    return { ok: true, message: `Sent to ${business.email}.`, url };
  } catch (e) {
    const error = e instanceof Error ? e.message : "Unknown SMTP error";
    await log("failed", error);
    return { ok: false, message: `${business.name}: ${error}`, url };
  }
}

export async function sendFollowUpEmail(businessId: number): Promise<SendResult> {
  const [business] = await db.select().from(businesses).where(eq(businesses.id, businessId));
  if (!business) return { ok: false, message: "Business not found." };
  if (!business.email.trim()) return { ok: false, message: `${business.name}: no email address.` };
  if (business.emailOptedOutAt) return optOutResult(business);

  const settings = await getSettings();
  const max = Number(settings.followupMax) || 3;
  if ((business.followUpCount ?? 0) >= max) {
    return { ok: false, message: `${business.name}: max follow-ups reached.` };
  }

  const demo = await getDemoForBusiness(businessId);
  if (!demo) return { ok: false, message: `${business.name}: no demo site.` };

  const url = await getDemoUrl(demo.slug);
  const mail = composeFollowUpEmail(business, url, settings);

  const log = async (status: "sent" | "failed", error = "", messageId = "") => {
    await db.insert(emailLogs).values({ businessId, demoSiteId: demo!.id, toEmail: business.email, subject: mail.subject, body: mail.text, status, kind: "followup", error, messageId, trackingToken: mail.trackingToken });
  };

  if (!isSmtpConfigured(settings)) {
    const error = "SMTP is not configured.";
    await log("failed", error);
    return { ok: false, message: error, url };
  }
  try {
    const info = await createTransport(settings).sendMail({ from: settings.mailFrom, to: business.email, replyTo: settings.agencyEmail || undefined, subject: mail.subject, text: mail.text, html: mail.html, headers: mail.headers });
    await log("sent", "", info.messageId ?? "");
    await db.update(businesses).set({ lastFollowUpAt: new Date(), followUpCount: (business.followUpCount ?? 0) + 1, updatedAt: new Date() }).where(eq(businesses.id, businessId));
    await db.insert(activities).values({ businessId, type: "email", message: `Sent follow-up #${(business.followUpCount ?? 0) + 1} to ${business.email}.` });
    return { ok: true, message: `Sent to ${business.email}.`, url };
  } catch (e) {
    const error = e instanceof Error ? e.message : "Unknown SMTP error";
    await log("failed", error);
    return { ok: false, message: `${business.name}: ${error}`, url };
  }
}

export async function sendWonEmail(businessId: number): Promise<SendResult> {
  const [business] = await db.select().from(businesses).where(eq(businesses.id, businessId));
  if (!business) return { ok: false, message: "Business not found." };
  if (!business.email.trim()) return { ok: false, message: `${business.name}: no email address.` };
  if (business.emailOptedOutAt) return optOutResult(business);

  const settings = await getSettings();
  const demo = await getDemoForBusiness(businessId);
  const url = demo ? await getDemoUrl(demo.slug) : (settings.publicBaseUrl || process.env.PUBLIC_BASE_URL || "").replace(/\/+$/, "");
  const invoiceNumber = `INV-${new Date().getFullYear()}-${String(business.id).padStart(4, "0")}`;
  const modules = demo ? applyPatch(demo.model, demo.contentPatch).modules : null;
  const mail = composeWonEmail(business, url, settings, invoiceNumber, modules);

  const log = async (status: "sent" | "failed", error = "", messageId = "") => {
    await db.insert(emailLogs).values({
      businessId,
      demoSiteId: demo?.id ?? null,
      toEmail: business.email,
      subject: mail.subject,
      body: mail.text,
      status,
      kind: "won",
      error,
      messageId,
      trackingToken: mail.trackingToken,
    });
  };

  if (!isSmtpConfigured(settings)) {
    const error = "SMTP is not configured.";
    await log("failed", error);
    return { ok: false, message: error, url };
  }

  try {
    const [contract, invoice] = await Promise.all([
      generateContractPdf(business, settings, url, modules),
      generateInvoicePdf(business, settings, url, invoiceNumber, modules),
    ]);
    const safeName = business.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "client";
    const info = await createTransport(settings).sendMail({
      from: settings.mailFrom,
      to: business.email,
      replyTo: settings.agencyEmail || undefined,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
      headers: mail.headers,
      attachments: [
        { filename: `contract-${safeName}.pdf`, content: contract, contentType: "application/pdf" },
        { filename: `invoice-${safeName}.pdf`, content: invoice, contentType: "application/pdf" },
      ],
    });
    await log("sent", "", info.messageId ?? "");
    await db.insert(activities).values({
      businessId,
      type: "email",
      message: `Sent contract and invoice (${invoiceNumber}) to ${business.email}.`,
    });
    return { ok: true, message: `Sent to ${business.email}.`, url };
  } catch (e) {
    const error = e instanceof Error ? e.message : "Unknown SMTP error";
    await log("failed", error);
    return { ok: false, message: `${business.name}: ${error}`, url };
  }
}

export async function bulkFollowUp(businessIds: number[]): Promise<{ sent: number; failed: number; errors: string[] }> {
  let sent = 0;
  let failed = 0;
  const errors: string[] = [];
  for (const id of businessIds) {
    const res = await sendFollowUpEmail(id);
    if (res.ok) sent++;
    else { failed++; errors.push(res.message); }
  }
  return { sent, failed, errors };
}
