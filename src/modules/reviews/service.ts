import { desc, eq } from "drizzle-orm";
import nodemailer from "nodemailer";
import { db } from "@/db";
import {
  activities,
  businesses,
  customizationRequests,
  demoSites,
  emailLogs,
  siteReviews,
  type Business,
  type DemoSite,
  type SiteReviewDecision,
} from "@/db/schema";
import { resolveDraftModel } from "@/modules/demos/content";
import { getBaseUrl } from "@/modules/demos/service";
import { getSettings, isSmtpConfigured, type AppSettings } from "@/modules/settings/service";
import { composeReviewNoticeEmail, composeReviewRequestEmail } from "@/modules/email/compose";
import { createReviewToken, readReviewToken } from "@/lib/review-token";
import type { SiteModel } from "@/templates/types";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ReviewSite {
  site: DemoSite;
  business: Business;
  model: SiteModel;
}

export interface ReviewSubmission {
  name?: unknown;
  email?: unknown;
  decision?: unknown;
  comment?: unknown;
}

function transport(s: AppSettings) {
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

export async function getReviewUrl(siteId: number, slug: string): Promise<string> {
  const base = await getBaseUrl();
  return `${base}/review/${createReviewToken(siteId, slug)}`;
}

/** Load the site a review token points at. Returns null for invalid/expired tokens. */
export async function getReviewSiteByToken(token: unknown): Promise<ReviewSite | null> {
  const decoded = readReviewToken(token);
  if (!decoded) return null;
  const [site] = await db.select().from(demoSites).where(eq(demoSites.id, decoded.siteId));
  if (!site || site.slug !== decoded.slug) return null;
  const [business] = await db.select().from(businesses).where(eq(businesses.id, site.businessId));
  if (!business) return null;
  return { site, business, model: resolveDraftModel(site) };
}

export async function listSiteReviews(siteId: number) {
  return db
    .select()
    .from(siteReviews)
    .where(eq(siteReviews.siteId, siteId))
    .orderBy(desc(siteReviews.createdAt))
    .limit(25);
}

/**
 * Reset a previous client decision when the site changes. A pending review keeps
 * its link but tracks the new content version, while an approved/change-requested
 * site returns to "awaiting review".
 */
export async function resetReviewOnChange(siteId: number, contentVersion: number): Promise<void> {
  const [site] = await db
    .select({ businessId: demoSites.businessId, reviewStatus: demoSites.reviewStatus })
    .from(demoSites)
    .where(eq(demoSites.id, siteId));
  if (!site || site.reviewStatus === "not_requested") return;

  if (site.reviewStatus === "approved" || site.reviewStatus === "changes_requested") {
    await db
      .update(demoSites)
      .set({
        reviewStatus: "pending",
        reviewVersion: contentVersion,
        reviewedAt: null,
        reviewerName: "",
        reviewerEmail: "",
        reviewComment: "",
        updatedAt: new Date(),
      })
      .where(eq(demoSites.id, siteId));
    await db.insert(activities).values({
      businessId: site.businessId,
      type: "review",
      message: "Site changed after the last client review — approval reset and a fresh review is needed.",
    });
    return;
  }

  // Pending: keep the same request but point it at the current content version.
  await db.update(demoSites).set({ reviewVersion: contentVersion }).where(eq(demoSites.id, siteId));
}

async function logReviewEmail(
  site: DemoSite,
  toEmail: string,
  subject: string,
  body: string,
  status: "sent" | "failed",
  error = "",
  messageId = "",
  trackingToken = "",
): Promise<void> {
  await db.insert(emailLogs).values({
    businessId: site.businessId,
    demoSiteId: site.id,
    toEmail,
    subject,
    body,
    status,
    kind: "review",
    error,
    messageId,
    trackingToken: trackingToken || null,
  });
}

async function emailAgencyReviewNotice(
  site: DemoSite,
  business: Business,
  decision: SiteReviewDecision,
  reviewerName: string,
  reviewerEmail: string,
  comment: string,
  reviewUrl: string,
): Promise<void> {
  try {
    const settings = await getSettings();
    const mail = composeReviewNoticeEmail(
      business,
      decision,
      reviewerName,
      reviewerEmail,
      comment,
      reviewUrl,
      settings,
    );
    const to = settings.agencyEmail || settings.mailFrom;
    if (!to || !isSmtpConfigured(settings)) {
      await logReviewEmail(site, to || reviewerEmail, mail.subject, mail.text, "failed", "SMTP is not configured.");
      return;
    }
    const info = await transport(settings).sendMail({
      from: settings.mailFrom,
      to,
      replyTo: reviewerEmail || undefined,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
    });
    await logReviewEmail(site, to, mail.subject, mail.text, "sent", "", info.messageId ?? "");
  } catch (e) {
    const error = e instanceof Error ? e.message : "Unknown SMTP error";
    await logReviewEmail(site, reviewerEmail, "Client review notification", "", "failed", error);
  }
}

export interface ReviewRequestResult {
  ok: boolean;
  message: string;
  url?: string;
}

/**
 * Create (or refresh) a review request. Optionally email the client the magic link.
 * The link is always returned so the agency can copy it if email isn't available.
 */
export async function requestReview(siteId: number, opts: { sendEmail?: boolean } = {}): Promise<ReviewRequestResult> {
  const [site] = await db.select().from(demoSites).where(eq(demoSites.id, siteId));
  if (!site) return { ok: false, message: "Site not found." };
  const [business] = await db.select().from(businesses).where(eq(businesses.id, site.businessId));
  if (!business) return { ok: false, message: "Business not found." };

  const url = await getReviewUrl(site.id, site.slug);
  await db
    .update(demoSites)
    .set({
      reviewStatus: "pending",
      reviewRequestedAt: new Date(),
      reviewedAt: null,
      reviewerName: "",
      reviewerEmail: "",
      reviewComment: "",
      reviewVersion: site.contentVersion,
      updatedAt: new Date(),
    })
    .where(eq(demoSites.id, site.id));

  if (!opts.sendEmail) {
    await db.insert(activities).values({
      businessId: site.businessId,
      type: "review",
      message: "Client review link created.",
    });
    return { ok: true, message: "Review link ready to copy.", url };
  }

  const settings = await getSettings();
  const sendTo = business.email.trim();

  if (!sendTo || !EMAIL_RE.test(sendTo)) {
    await db.insert(activities).values({
      businessId: site.businessId,
      type: "review",
      message: "Review link created, but the business has no valid email address.",
    });
    return { ok: false, message: "Review link created, but this business has no valid email address. Copy the link instead.", url };
  }

  if (business.emailOptedOutAt) {
    await db.insert(activities).values({
      businessId: site.businessId,
      type: "review",
      message: "Review link created, but the business has opted out of emails. Copy the link instead.",
    });
    return { ok: false, message: "Review link created, but this business has opted out of emails. Copy the link instead.", url };
  }

  const mail = composeReviewRequestEmail(business, url, settings);
  if (!isSmtpConfigured(settings)) {
    await logReviewEmail(site, sendTo, mail.subject, mail.text, "failed", "SMTP is not configured.");
    await db.insert(activities).values({
      businessId: site.businessId,
      type: "review",
      message: "Review link created, but SMTP is not configured.",
    });
    return { ok: false, message: "Review link created, but SMTP is not configured. Copy the link instead.", url };
  }

  try {
    const info = await transport(settings).sendMail({
      from: settings.mailFrom,
      to: sendTo,
      replyTo: settings.agencyEmail || undefined,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
      headers: mail.headers,
    });
    await logReviewEmail(site, sendTo, mail.subject, mail.text, "sent", "", info.messageId ?? "", mail.trackingToken);
    await db.insert(activities).values({
      businessId: site.businessId,
      type: "review",
      message: `Sent client review request to ${sendTo}.`,
    });
    return { ok: true, message: `Review request sent to ${sendTo}.`, url };
  } catch (e) {
    const error = e instanceof Error ? e.message : "Unknown SMTP error";
    await logReviewEmail(site, sendTo, mail.subject, mail.text, "failed", error);
    await db.insert(activities).values({
      businessId: site.businessId,
      type: "review",
      message: `Review request email failed: ${error}`,
    });
    return { ok: false, message: `Review link created, but the email failed: ${error}`, url };
  }
}

export interface SubmitReviewResult {
  ok: boolean;
  message: string;
  status?: "approved" | "changes_requested" | "comment";
}

/** Record a client decision/comment and notify the agency. */
export async function submitReview(token: unknown, input: ReviewSubmission): Promise<SubmitReviewResult> {
  const found = await getReviewSiteByToken(token);
  if (!found) return { ok: false, message: "This review link is invalid or has expired." };
  const { site, business } = found;

  const name = String(input.name ?? "").trim().slice(0, 120);
  const email = String(input.email ?? "").trim().toLowerCase().slice(0, 190);
  const comment = String(input.comment ?? "").trim().slice(0, 4_000);
  const decision = String(input.decision ?? "") as SiteReviewDecision;

  if (!name) return { ok: false, message: "Please add your name." };
  if (!EMAIL_RE.test(email)) return { ok: false, message: "Please add a valid email address." };
  if (decision !== "approved" && decision !== "changes_requested" && decision !== "comment") {
    return { ok: false, message: "Choose approve, request changes, or ask a question." };
  }
  if (decision !== "approved" && !comment) {
    return { ok: false, message: decision === "changes_requested" ? "Please describe the changes you'd like." : "Please add your question or comment." };
  }

  const now = new Date();
  const reviewUrl = await getReviewUrl(site.id, site.slug);

  await db.insert(siteReviews).values({
    siteId: site.id,
    contentVersion: site.contentVersion,
    decision,
    reviewerName: name,
    reviewerEmail: email,
    comment,
  });

  if (decision === "approved") {
    await db
      .update(demoSites)
      .set({
        reviewStatus: "approved",
        reviewedAt: now,
        reviewerName: name,
        reviewerEmail: email,
        reviewComment: comment,
        reviewVersion: site.contentVersion,
        updatedAt: now,
      })
      .where(eq(demoSites.id, site.id));
  } else if (decision === "changes_requested") {
    await db
      .update(demoSites)
      .set({
        reviewStatus: "changes_requested",
        reviewedAt: now,
        reviewerName: name,
        reviewerEmail: email,
        reviewComment: comment,
        reviewVersion: site.contentVersion,
        updatedAt: now,
      })
      .where(eq(demoSites.id, site.id));

    await db.insert(customizationRequests).values({
      demoSiteId: site.id,
      businessId: site.businessId,
      features: [],
      extraRequest: `Client review (${name} <${email}>):\n${comment}`,
      status: "pending",
    });

    if (business.status !== "won" && business.status !== "lost") {
      await db.update(businesses).set({ status: "replied", updatedAt: now }).where(eq(businesses.id, business.id));
    }
  }

  const label =
    decision === "approved"
      ? "approved the website"
      : decision === "changes_requested"
        ? "requested changes"
        : "left a comment";
  await db.insert(activities).values({
    businessId: site.businessId,
    type: "review",
    message: `${name} ${label}.`,
  });

  await emailAgencyReviewNotice(site, business, decision, name, email, comment, reviewUrl);

  return {
    ok: true,
    message:
      decision === "approved"
        ? "Thanks — your approval has been sent to the team."
        : decision === "changes_requested"
          ? "Thanks — your change request has been sent to the team."
          : "Thanks — your question has been sent to the team.",
    status: decision,
  };
}
