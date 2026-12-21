import type { Business } from "@/db/schema";
import { getPublicBaseUrl } from "@/lib/env";
import { createEmailOpenToken } from "@/lib/email-open-token";
import { createUnsubscribeToken } from "@/lib/unsubscribe-token";
import type { AppSettings } from "@/modules/settings/service";
import type { ComposedEmail } from "./compose";
import { withEmailSignature } from "./signature";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function getUnsubscribeUrl(business: Business, settings: AppSettings): string {
  const base = (settings.publicBaseUrl || getPublicBaseUrl()).replace(/\/+$/, "");
  return `${base}/api/unsubscribe/${encodeURIComponent(createUnsubscribeToken(business.id))}`;
}

export function unsubscribeHeaders(business: Business, settings: AppSettings): Record<string, string> {
  return { "List-Unsubscribe": `<${getUnsubscribeUrl(business, settings)}>` };
}

export function getEmailOpenUrl(token: string, settings: AppSettings): string {
  const base = (settings.publicBaseUrl || getPublicBaseUrl()).replace(/\/+$/, "");
  return `${base}/api/email/open/${encodeURIComponent(token)}`;
}

/**
 * Append the shared signature and a GDPR-friendly opt-out footer to any
 * customer-facing email. Internal agency notifications must not use this.
 */
export function withCustomerEmailFooter(
  mail: ComposedEmail,
  business: Business,
  settings: AppSettings,
): ComposedEmail {
  const signed = withEmailSignature(mail);
  const trackingToken = createEmailOpenToken(business.id);
  const openUrl = getEmailOpenUrl(trackingToken, settings);
  const unsubscribeUrl = getUnsubscribeUrl(business, settings);
  const agency = settings.agencyName || "our team";
  const website = settings.agencyWebsite ? ` · ${settings.agencyWebsite}` : "";
  const email = settings.agencyEmail ? ` · ${settings.agencyEmail}` : "";

  const text = `${signed.text}\n\n—\nYou're receiving this because ${agency} built or manages a website for ${business.name}. If you no longer want these emails, unsubscribe here:\n${unsubscribeUrl}\n${agency}${website}${email}`;

  const footerHtml = `<div style="margin-top:28px;padding-top:16px;border-top:1px solid #e5e7eb;font-size:12px;line-height:1.6;color:#6b7280">
<p style="margin:0 0 10px">You're receiving this because ${esc(agency)} built or manages a website for ${esc(business.name)}.</p>
<p style="margin:0 0 10px"><a href="${esc(unsubscribeUrl)}" style="display:inline-block;background:#f3f4f6;color:#374151;text-decoration:none;font-weight:600;padding:9px 16px;border-radius:8px;border:1px solid #d1d5db">Unsubscribe from these emails</a></p>
<p style="margin:0;word-break:break-all">${esc(agency)}${esc(website)}${esc(email)}</p>
</div>
<img src="${esc(openUrl)}" width="1" height="1" alt="" style="display:none;width:1px;height:1px;border:0" />`;
  const html = signed.html.includes("</body>")
    ? signed.html.replace("</body>", `${footerHtml}\n</body>`)
    : `${signed.html}\n${footerHtml}`;

  return {
    ...signed,
    text,
    html,
    trackingToken,
    headers: { ...(signed.headers ?? {}), "List-Unsubscribe": `<${unsubscribeUrl}>` },
  };
}
