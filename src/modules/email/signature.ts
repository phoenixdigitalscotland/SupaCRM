import type { ComposedEmail } from "./compose";

/**
 * Static copy of the table in `email-signature.html`.
 *
 * The production Docker image only copies the standalone Next build, so the
 * root HTML file is kept as the editable source but cannot be read at runtime.
 */
export const EMAIL_SIGNATURE_HTML = `<table data-email-signature="1" cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse:collapse;font-family:Arial,Helvetica,sans-serif;color:#1B1033;max-width:520px">
  <tr>
    <td style="vertical-align:top;padding:0 16px 0 0;width:72px;">
      <a href="https://phoenixdigitalscotland.co.uk" target="_blank" style="text-decoration:none;display:block;">
        <img src="https://phoenixdigitalscotland.co.uk/assets/logo.png" width="64" height="64" alt="Phoenix Digital Scotland" style="display:block;width:64px;height:64px;border:0;outline:none;text-decoration:none;">
      </a>
    </td>
    <td style="vertical-align:top;padding:0 0 0 16px;border-left:3px solid #F97316;">
      <p style="margin:0 0 2px;font-size:17px;line-height:1.2;font-weight:700;color:#12071F;font-family:Arial,Helvetica,sans-serif;">
        Robbie Hayes
      </p>
      <p style="margin:0 0 10px;font-size:12px;line-height:1.4;color:#7C3AED;font-family:Arial,Helvetica,sans-serif;font-weight:600;letter-spacing:0.2px;">
        Founder &middot; Phoenix Digital Scotland
      </p>
      <p style="margin:0 0 10px;font-size:12px;line-height:1.6;color:#6C6478;font-family:Arial,Helvetica,sans-serif;">
        Websites, SEO &amp; AI agent automation for small UK businesses.
      </p>
      <table cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse:collapse;font-size:12px;line-height:1.8;font-family:Arial,Helvetica,sans-serif;color:#1B1033;">
        <tr>
          <td style="padding:0 8px 0 0;color:#F97316;font-weight:700;vertical-align:top;">&#x27B3;</td>
          <td style="padding:0;vertical-align:top;">
            <a href="mailto:hello@phoenixdigitalscotland.co.uk" style="color:#1B1033;text-decoration:none;">hello@phoenixdigitalscotland.co.uk</a>
          </td>
        </tr>
        <tr>
          <td style="padding:0 8px 0 0;color:#F97316;font-weight:700;vertical-align:top;">&#x27B3;</td>
          <td style="padding:0;vertical-align:top;">
            <a href="tel:+447743921266" style="color:#1B1033;text-decoration:none;">+44 7743 921266</a>
          </td>
        </tr>
        <tr>
          <td style="padding:0 8px 0 0;color:#F97316;font-weight:700;vertical-align:top;">&#x27B3;</td>
          <td style="padding:0;vertical-align:top;">
            <a href="https://phoenixdigitalscotland.co.uk" target="_blank" style="color:#7C3AED;text-decoration:none;font-weight:600;">phoenixdigitalscotland.co.uk</a>
          </td>
        </tr>
        <tr>
          <td style="padding:0 8px 0 0;color:#F97316;font-weight:700;vertical-align:top;">&#x27B3;</td>
          <td style="padding:0;vertical-align:top;">
            <a href="https://wa.me/447743921266" target="_blank" style="color:#1B1033;text-decoration:none;">WhatsApp</a>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>`;

export const EMAIL_SIGNATURE_TEXT = [
  "Robbie Hayes | Founder, Phoenix Digital Scotland",
  "Websites, SEO & AI agent automation for small UK businesses.",
  "hello@phoenixdigitalscotland.co.uk",
  "+44 7743 921266",
  "phoenixdigitalscotland.co.uk",
  "WhatsApp: https://wa.me/447743921266",
].join("\n");

/** Append the shared signature once, before any customer-facing opt-out footer. */
export function withEmailSignature(mail: ComposedEmail): ComposedEmail {
  if (mail.html.includes('data-email-signature="1"')) return mail;

  const signatureHtml = `<div style="margin-top:28px">${EMAIL_SIGNATURE_HTML}</div>`;
  const html = mail.html.includes("</body>")
    ? mail.html.replace("</body>", `${signatureHtml}\n</body>`)
    : `${mail.html}\n${signatureHtml}`;

  const text = mail.text.includes("Robbie Hayes | Founder, Phoenix Digital Scotland")
    ? mail.text
    : `${mail.text.trimEnd()}\n\n—\n${EMAIL_SIGNATURE_TEXT}`;

  return { ...mail, html, text };
}
