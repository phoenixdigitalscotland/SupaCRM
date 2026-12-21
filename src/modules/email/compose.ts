import { fill } from "@/templates/helpers";
import type { Business } from "@/db/schema";
import {
  DEFAULT_CHANGES_EMAIL_BODY,
  DEFAULT_CHANGES_EMAIL_SUBJECT,
  DEFAULT_EMAIL_BODY,
  DEFAULT_EMAIL_SUBJECT,
  DEFAULT_FOLLOWUP_EMAIL_BODY,
  DEFAULT_FOLLOWUP_EMAIL_SUBJECT,
  DEFAULT_LIVE_EMAIL_BODY,
  DEFAULT_LIVE_EMAIL_SUBJECT,
  DEFAULT_REVIEW_EMAIL_BODY,
  DEFAULT_REVIEW_EMAIL_SUBJECT,
  DEFAULT_WON_EMAIL_BODY,
  DEFAULT_WON_EMAIL_SUBJECT,
  type AppSettings,
} from "@/modules/settings/service";
import { withCustomerEmailFooter } from "./footer";
import { withEmailSignature } from "./signature";
import { templateVars } from "./template-vars";
import type { SiteModules } from "@/templates/types";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export interface ComposedEmail {
  subject: string;
  text: string;
  html: string;
  headers?: Record<string, string>;
  /** Signed token persisted on the email log so opens can be attributed. */
  trackingToken?: string;
}

function htmlFromText(text: string, link?: string): string {
  const paragraphs = text.split(/\n{2,}/);
  const body = paragraphs
    .map((p) => {
      const safe = esc(p)
        .replace(/\n/g, "<br />")
        .replace(
          /(https?:\/\/[^\s<]+)/g,
          (u) => `<a href="${u}" style="color:#4f46e5;word-break:break-all">${u}</a>`,
        );
      const para = `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#1f2937">${safe}</p>`;
      if (link && p.includes(link)) {
        return (
          para +
          `<p style="margin:0 0 24px"><a href="${esc(link)}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;font-weight:600;padding:14px 26px;border-radius:10px;font-size:16px">Open link →</a></p>`
        );
      }
      return para;
    })
    .join("");

  return `<!doctype html><html><body style="margin:0;background:#f3f4f6;padding:24px 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:14px;padding:32px;border:1px solid #e5e7eb">
${body}
</div></body></html>`;
}

function renderTemplateEmail(
  business: Business,
  settings: AppSettings,
  subjectTemplate: string,
  bodyTemplate: string,
  fallbackSubject: string,
  fallbackBody: string,
  link: string,
  extraVars: Record<string, string> = {},
  modules?: SiteModules | null,
): ComposedEmail {
  const vars = { ...templateVars(business, settings, { link, modules }), ...extraVars };
  const subject = fill(subjectTemplate || fallbackSubject, vars);
  const text = fill(bodyTemplate || fallbackBody, vars);
  return withCustomerEmailFooter(
    { subject, text, html: htmlFromText(text, link) },
    business,
    settings,
  );
}

/** Initial demo outreach (the template previously stored in Settings). */
export function composeDemoEmail(
  business: Business,
  demoUrl: string,
  settings: AppSettings,
): ComposedEmail {
  return renderTemplateEmail(
    business,
    settings,
    settings.emailSubject,
    settings.emailBody,
    DEFAULT_EMAIL_SUBJECT,
    DEFAULT_EMAIL_BODY,
    demoUrl,
  );
}

export function composeLiveEmail(
  business: Business,
  liveUrl: string,
  settings: AppSettings,
): ComposedEmail {
  return renderTemplateEmail(
    business,
    settings,
    settings.liveEmailSubject,
    settings.liveEmailBody,
    DEFAULT_LIVE_EMAIL_SUBJECT,
    DEFAULT_LIVE_EMAIL_BODY,
    liveUrl,
  );
}

export function composeChangesEmail(
  business: Business,
  liveUrl: string,
  settings: AppSettings,
): ComposedEmail {
  return renderTemplateEmail(
    business,
    settings,
    settings.changesEmailSubject,
    settings.changesEmailBody,
    DEFAULT_CHANGES_EMAIL_SUBJECT,
    DEFAULT_CHANGES_EMAIL_BODY,
    liveUrl,
  );
}

export function composeFollowUpEmail(
  business: Business,
  demoUrl: string,
  settings: AppSettings,
): ComposedEmail {
  return renderTemplateEmail(
    business,
    settings,
    settings.followupEmailSubject,
    settings.followupEmailBody,
    DEFAULT_FOLLOWUP_EMAIL_SUBJECT,
    DEFAULT_FOLLOWUP_EMAIL_BODY,
    demoUrl,
  );
}

export function composeReviewRequestEmail(
  business: Business,
  reviewUrl: string,
  settings: AppSettings,
): ComposedEmail {
  return renderTemplateEmail(
    business,
    settings,
    settings.reviewEmailSubject,
    settings.reviewEmailBody,
    DEFAULT_REVIEW_EMAIL_SUBJECT,
    DEFAULT_REVIEW_EMAIL_BODY,
    reviewUrl,
  );
}

export function composeWonEmail(
  business: Business,
  liveUrl: string,
  settings: AppSettings,
  invoiceNumber: string,
  modules?: SiteModules | null,
): ComposedEmail {
  return renderTemplateEmail(
    business,
    settings,
    settings.wonEmailSubject,
    settings.wonEmailBody,
    DEFAULT_WON_EMAIL_SUBJECT,
    DEFAULT_WON_EMAIL_BODY,
    liveUrl,
    { invoiceNumber },
    modules,
  );
}

/** Internal agency notification — deliberately no unsubscribe footer. */
export function composeReviewNoticeEmail(
  business: Business,
  decision: "approved" | "changes_requested" | "comment",
  reviewerName: string,
  reviewerEmail: string,
  comment: string,
  reviewUrl: string,
  settings: AppSettings,
): ComposedEmail {
  const label =
    decision === "approved"
      ? "approved the website"
      : decision === "changes_requested"
        ? "requested changes"
        : "left a comment";
  const subject = `${business.name}: client ${label}`;
  const text = `${reviewerName} <${reviewerEmail}> ${label} for ${business.name}.\n\n${comment ? `Comment:\n${comment}\n\n` : ""}Review page: ${reviewUrl}\n\n— ${settings.agencyName}`;
  const html = `<p><strong>${esc(reviewerName)}</strong> &lt;${esc(reviewerEmail)}&gt; ${esc(label)} for <strong>${esc(business.name)}</strong>.</p>
${comment ? `<blockquote style="margin:16px 0;padding:12px 16px;border-left:3px solid #4f46e5;background:#f8fafc;color:#1f2937">${esc(comment).replace(/\n/g, "<br/>")}</blockquote>` : ""}
<p><a href="${esc(reviewUrl)}">Open the review page</a></p>
<p style="color:#6b7280;font-size:12px">Notification from ${esc(settings.agencyName)}.</p>`;
  return withEmailSignature({ subject, text, html });
}
