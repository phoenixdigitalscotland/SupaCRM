import { fill } from "@/templates/helpers";
import type { Business } from "@/db/schema";
import type { AppSettings } from "@/modules/settings/service";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export interface ComposedEmail {
  subject: string;
  text: string;
  html: string;
}

/** Turn the editable subject/body (with {{tokens}}) into a ready-to-send email. */
export function composeDemoEmail(
  business: Business,
  demoUrl: string,
  settings: AppSettings,
): ComposedEmail {
  const vars = {
    business: business.name,
    contact: business.contactName.trim().split(/\s+/)[0] || "there",
    agency: settings.agencyName,
    link: demoUrl,
    city: business.city,
  };
  const subject = fill(settings.emailSubject, vars);
  const text = fill(settings.emailBody, vars);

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
      if (p.includes(demoUrl)) {
        return (
          para +
          `<p style="margin:0 0 24px"><a href="${esc(demoUrl)}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;font-weight:600;padding:14px 26px;border-radius:10px;font-size:16px">View your demo website →</a></p>`
        );
      }
      return para;
    })
    .join("");

  const html = `<!doctype html><html><body style="margin:0;background:#f3f4f6;padding:24px 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:14px;padding:32px;border:1px solid #e5e7eb">
${body}
<hr style="border:none;border-top:1px solid #e5e7eb;margin:28px 0 16px" />
<p style="margin:0;font-size:12px;line-height:1.5;color:#6b7280">You're receiving this because we built a demo website for ${esc(business.name)}. If you'd rather not hear from us, just reply with “no thanks” and we won't contact you again.</p>
</div></body></html>`;

  return { subject, text: `${text}\n\n—\nReply "no thanks" and we won't contact you again.`, html };
}

export function composeLiveEmail(business: Business, liveUrl: string, settings: AppSettings): ComposedEmail {
  const subject = `Your website is live — ${business.name}`;
  const text = `Hi ${business.contactName || "there"},\n\nGreat news — your website is now live at ${liveUrl}.\n\nIf you'd like any changes, just reply and we'll update it.\n\nBest,\n${settings.agencyName}`;
  const html = `<p>${esc(text).replace(/\n/g, "<br/>")}</p>`;
  return { subject, text, html };
}

export function composeChangesEmail(business: Business, liveUrl: string, settings: AppSettings): ComposedEmail {
  const subject = `We've applied your requested changes — ${business.name}`;
  const text = `Hi ${business.contactName || "there"},\n\nWe've applied the customization changes you requested. View your updated site at ${liveUrl}.\n\nBest,\n${settings.agencyName}`;
  const html = `<p>${esc(text).replace(/\n/g, "<br/>")}</p>`;
  return { subject, text, html };
}

export function composeFollowUpEmail(business: Business, demoUrl: string, settings: AppSettings): ComposedEmail {
  const subject = `Just checking in — ${business.name}`;
  const text = `Hi ${business.contactName || "there"},\n\nI wanted to follow up on the demo website we built for you: ${demoUrl}\n\nIf you have any questions or would like changes, just reply.\n\nBest,\n${settings.agencyName}`;
  const html = `<p>${esc(text).replace(/\n/g, "<br/>")}</p>`;
  return { subject, text, html };
}

export function composeReviewRequestEmail(
  business: Business,
  reviewUrl: string,
  settings: AppSettings,
): ComposedEmail {
  const subject = `Please review your new website — ${business.name}`;
  const text = `Hi ${business.contactName || "there"},\n\nYour website is ready for review. Open this private link to see it and let us know what you think:\n\n${reviewUrl}\n\nYou can approve the site, request changes, or ask us a question. This link is personal to you — please don't share it.\n\nBest,\n${settings.agencyName}`;
  const html = `<p>Hi ${esc(business.contactName || "there")},</p>
<p>Your website is ready for review. Open this private link to see it and let us know what you think:</p>
<p style="margin:24px 0"><a href="${esc(reviewUrl)}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;font-weight:600;padding:14px 26px;border-radius:10px;font-size:16px">Review your website →</a></p>
<p>You can approve the site, request changes, or ask us a question. This link is personal to you — please don't share it.</p>
<p>Best,<br/>${esc(settings.agencyName)}</p>`;
  return { subject, text, html };
}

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
  return { subject, text, html };
}
