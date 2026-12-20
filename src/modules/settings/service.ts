import { revalidateTag, unstable_cache } from "next/cache";
import { db } from "@/db";
import { settings } from "@/db/schema";

export interface AppSettings {
  smtpHost: string;
  smtpPort: string;
  smtpUser: string;
  smtpPass: string;
  smtpSecure: boolean;
  mailFrom: string;
  agencyName: string;
  agencyEmail: string;
  agencyPhone: string;
  agencyWebsite: string;
  publicBaseUrl: string;
  sitesRootDomain: string;
  followupAfterDays: string;
  followupIntervalDays: string;
  followupMax: string;
  emailSubject: string;
  emailBody: string;
  followupEmailSubject: string;
  followupEmailBody: string;
  liveEmailSubject: string;
  liveEmailBody: string;
  changesEmailSubject: string;
  changesEmailBody: string;
  reviewEmailSubject: string;
  reviewEmailBody: string;
  wonEmailSubject: string;
  wonEmailBody: string;
  contractTemplate: string;
  invoiceTemplate: string;
}

export const DEFAULT_EMAIL_SUBJECT = "A free website for {{business}} — have a look";

export const DEFAULT_EMAIL_BODY = `Hi {{contact}},

I'm from {{agency}}. I noticed {{business}} could really stand out online, so I went ahead and built a free demo website for you using your business details.

Take a look here: {{link}}

It's fully mobile-friendly, fast, and set up for Google search (SEO) from day one. If you like it, we can put it live on your own domain and change anything you'd like — photos, wording, colours — in just a few days.

Just reply to this email and we'll take it from there.

Best wishes,
{{agency}}`;

export const DEFAULT_FOLLOWUP_EMAIL_SUBJECT = "Still thinking about {{business}}?";
export const DEFAULT_FOLLOWUP_EMAIL_BODY = `Hi {{contact}},

I wanted to follow up on the demo website we built for {{business}}. You can view it here:

{{link}}

If you have any questions or would like any changes, just reply to this email.

Best wishes,
{{agency}}`;

export const DEFAULT_LIVE_EMAIL_SUBJECT = "Your website is live — {{business}}";
export const DEFAULT_LIVE_EMAIL_BODY = `Hi {{contact}},

Great news — the website for {{business}} is now live:

{{link}}

If you'd like any changes, just reply to this email.

Best wishes,
{{agency}}`;

export const DEFAULT_CHANGES_EMAIL_SUBJECT = "Your website changes are live — {{business}}";
export const DEFAULT_CHANGES_EMAIL_BODY = `Hi {{contact}},

We've applied the changes you requested to the website for {{business}}. You can view the updated site here:

{{link}}

If anything still needs adjusting, just reply to this email.

Best wishes,
{{agency}}`;

export const DEFAULT_REVIEW_EMAIL_SUBJECT = "Please review your new website — {{business}}";
export const DEFAULT_REVIEW_EMAIL_BODY = `Hi {{contact}},

Your website for {{business}} is ready for review. Open this private link to approve it, request changes, or leave a comment:

{{link}}

This link is personal to you — please don't share it.

Best wishes,
{{agency}}`;

export const DEFAULT_WON_EMAIL_SUBJECT = "Your website and hosting — {{business}}";
export const DEFAULT_WON_EMAIL_BODY = `Hi {{contact}},

Congratulations — your website for {{business}} is ready to go live.

I've attached your contract and invoice for the website build and hosting.

Selected add-ons:
{{addons}}

Website build: {{base_price}}
Add-ons total: {{addons_total}}
Total: {{total}}

If you have any questions, just reply to this email.

Best wishes,
{{agency}}`;

export const DEFAULT_CONTRACT_TEMPLATE = `WEBSITE DESIGN AND HOSTING AGREEMENT

Client: {{business}}
Contact: {{contact}}
Agency: {{agency}}
Date: {{date}}

This agreement covers the design, build and hosting of the website for {{business}}.

Selected add-ons:
{{addons}}

Website build: {{base_price}}
Add-ons total: {{addons_total}}
Total: {{total}}

The client agrees to provide timely feedback, content and any required approvals. The agency will build the website described in the agreed scope and will host it on behalf of the client for as long as the hosting fee is paid.

Payment terms: [edit this template with your payment terms]

Signed: ______________________________

Date: ________________________________`;

export const DEFAULT_INVOICE_TEMPLATE = `INVOICE

Invoice number: {{invoiceNumber}}
Date: {{date}}

Bill to:
{{business}}
{{contact}}

From:
{{agency}}

Website design and build: {{base_price}}
Selected add-ons:
{{addons}}
Add-ons total: {{addons_total}}

Total: {{total}}

Payment terms: [edit this template with your payment terms]

Thank you for your business.`;

/** DB key -> env var fallback. */
const ENV_FALLBACK: Record<keyof AppSettings, string> = {
  smtpHost: "SMTP_HOST",
  smtpPort: "SMTP_PORT",
  smtpUser: "SMTP_USER",
  smtpPass: "SMTP_PASS",
  smtpSecure: "SMTP_SECURE",
  mailFrom: "MAIL_FROM",
  agencyName: "AGENCY_NAME",
  agencyEmail: "AGENCY_EMAIL",
  agencyPhone: "AGENCY_PHONE",
  agencyWebsite: "AGENCY_WEBSITE",
  publicBaseUrl: "PUBLIC_BASE_URL",
  sitesRootDomain: "SITES_ROOT_DOMAIN",
  followupAfterDays: "FOLLOWUP_AFTER_DAYS",
  followupIntervalDays: "FOLLOWUP_INTERVAL_DAYS",
  followupMax: "FOLLOWUP_MAX",
  emailSubject: "EMAIL_SUBJECT",
  emailBody: "EMAIL_BODY",
  followupEmailSubject: "FOLLOWUP_EMAIL_SUBJECT",
  followupEmailBody: "FOLLOWUP_EMAIL_BODY",
  liveEmailSubject: "LIVE_EMAIL_SUBJECT",
  liveEmailBody: "LIVE_EMAIL_BODY",
  changesEmailSubject: "CHANGES_EMAIL_SUBJECT",
  changesEmailBody: "CHANGES_EMAIL_BODY",
  reviewEmailSubject: "REVIEW_EMAIL_SUBJECT",
  reviewEmailBody: "REVIEW_EMAIL_BODY",
  wonEmailSubject: "WON_EMAIL_SUBJECT",
  wonEmailBody: "WON_EMAIL_BODY",
  contractTemplate: "CONTRACT_TEMPLATE",
  invoiceTemplate: "INVOICE_TEMPLATE",
};

const DEFAULTS: AppSettings = {
  smtpHost: "",
  smtpPort: "587",
  smtpUser: "",
  smtpPass: "",
  smtpSecure: false,
  mailFrom: "",
  agencyName: "Our web team",
  agencyEmail: "",
  agencyPhone: "",
  agencyWebsite: "",
  publicBaseUrl: "",
  sitesRootDomain: "",
  followupAfterDays: "6",
  followupIntervalDays: "4",
  followupMax: "3",
  emailSubject: DEFAULT_EMAIL_SUBJECT,
  emailBody: DEFAULT_EMAIL_BODY,
  followupEmailSubject: DEFAULT_FOLLOWUP_EMAIL_SUBJECT,
  followupEmailBody: DEFAULT_FOLLOWUP_EMAIL_BODY,
  liveEmailSubject: DEFAULT_LIVE_EMAIL_SUBJECT,
  liveEmailBody: DEFAULT_LIVE_EMAIL_BODY,
  changesEmailSubject: DEFAULT_CHANGES_EMAIL_SUBJECT,
  changesEmailBody: DEFAULT_CHANGES_EMAIL_BODY,
  reviewEmailSubject: DEFAULT_REVIEW_EMAIL_SUBJECT,
  reviewEmailBody: DEFAULT_REVIEW_EMAIL_BODY,
  wonEmailSubject: DEFAULT_WON_EMAIL_SUBJECT,
  wonEmailBody: DEFAULT_WON_EMAIL_BODY,
  contractTemplate: DEFAULT_CONTRACT_TEMPLATE,
  invoiceTemplate: DEFAULT_INVOICE_TEMPLATE,
};

async function getSettingsUncached(): Promise<AppSettings> {
  const rows = await db.select().from(settings);
  const stored = new Map(rows.map((r) => [r.key, r.value]));
  const out = { ...DEFAULTS } as Record<string, string | boolean>;
  for (const key of Object.keys(DEFAULTS) as (keyof AppSettings)[]) {
    const fromDb = stored.get(key);
    const fromEnv = process.env[ENV_FALLBACK[key]];
    const raw = fromDb !== undefined && fromDb !== "" ? fromDb : fromEnv;
    if (raw === undefined || raw === "") continue;
    out[key] = key === "smtpSecure" ? raw === "true" || raw === "1" : raw;
  }
  return out as unknown as AppSettings;
}

export async function saveSettings(patch: Partial<AppSettings>): Promise<void> {
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue;
    const v = typeof value === "boolean" ? String(value) : value;
    await db
      .insert(settings)
      .values({ key, value: v })
      .onConflictDoUpdate({ target: settings.key, set: { value: v } });
  }
  revalidateTag("settings", { expire: 0 });
}

export function isSmtpConfigured(s: AppSettings): boolean {
  return Boolean(s.smtpHost && s.mailFrom);
}

/** Cached settings (revalidated on saveSettings). */
export const getSettings = unstable_cache(
  getSettingsUncached,
  ["app-settings"],
  { revalidate: 60, tags: ["settings"] },
);
