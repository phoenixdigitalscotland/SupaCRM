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
}

export const DEFAULT_EMAIL_SUBJECT = "A free website for {{business}} — have a look";

export const DEFAULT_EMAIL_BODY = `Hi {{contact}},

I'm from {{agency}}. I noticed {{business}} could really stand out online, so I went ahead and built a free demo website for you using your business details.

Take a look here: {{link}}

It's fully mobile-friendly, fast, and set up for Google search (SEO) from day one. If you like it, we can put it live on your own domain and change anything you'd like — photos, wording, colours — in just a few days.

Just reply to this email and we'll take it from there.

Best wishes,
{{agency}}`;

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
