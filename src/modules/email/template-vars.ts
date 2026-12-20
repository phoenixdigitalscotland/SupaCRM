import type { Business } from "@/db/schema";
import type { AppSettings } from "@/modules/settings/service";

export interface TemplateVarOptions {
  link?: string;
  invoiceNumber?: string;
}

/** Placeholder values available to every editable lifecycle email/document template. */
export function templateVars(
  business: Business,
  settings: AppSettings,
  opts: TemplateVarOptions = {},
): Record<string, string> {
  const contact = business.contactName.trim().split(/\s+/)[0] || "there";
  const date = new Date().toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const link = opts.link ?? "";
  return {
    business: business.name,
    contact,
    agency: settings.agencyName || "our team",
    agencyEmail: settings.agencyEmail || "",
    agencyWebsite: settings.agencyWebsite || "",
    city: business.city,
    link,
    url: link,
    date,
    invoiceNumber: opts.invoiceNumber ?? "",
  };
}
