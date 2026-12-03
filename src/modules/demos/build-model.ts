import type { Business } from "@/db/schema";
import { fill, resolveImage } from "@/templates/helpers";
import { defaultSiteModules } from "@/templates/modules";
import type { ResolvedTemplate, ServiceItem, SiteModel } from "@/templates/types";

/**
 * Pure function: CRM business record + template  ->  fully resolved SiteModel.
 * No I/O in here, so it is trivial to unit test or extend with new CRM fields.
 */
export function buildSiteModel(
  business: Business,
  template: ResolvedTemplate,
  categoryLabel: string,
): SiteModel {
  const c = template.content;
  const city = business.city.trim();
  const vars = {
    name: business.name.trim(),
    city,
    inCity: city ? ` in ${city}` : "",
    category: categoryLabel.toLowerCase(),
    phone: business.phone.trim(),
  };
  const f = (s: string) => fill(s, vars);

  const phoneDigits = business.phone.replace(/[^\d+]/g, "");
  const tel = phoneDigits ? `tel:${phoneDigits}` : "";
  const mail = business.email ? `mailto:${business.email}` : "";
  const primaryHref = c.ctaType === "call" && tel ? tel : "#contact";

  const fullAddress = [business.address, business.city, business.region, business.postcode, business.country]
    .map((s) => s.trim())
    .filter(Boolean)
    .join(", ");

  const hours = business.hours
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const services = buildServices(business.services, c.services, f);

  const aboutBody = c.aboutBody.map(f);
  if (business.description.trim()) {
    aboutBody[0] = business.description.trim();
  }

  const title = buildTitle(vars.name, categoryLabel, city);
  const seoDescription = f(c.seoDescription).slice(0, 158);

  return {
    version: 1,
    layout: template.layout,
    theme: template.theme,
    schemaType: template.schemaType,
    modules: defaultSiteModules(),
    business: {
      name: vars.name,
      categoryLabel,
      contactName: business.contactName.trim(),
      email: business.email.trim(),
      phone: business.phone.trim(),
      website: business.website.trim(),
      street: business.address.trim(),
      city,
      region: business.region.trim(),
      postcode: business.postcode.trim(),
      country: business.country.trim(),
      fullAddress,
      facebook: business.facebook.trim(),
      instagram: business.instagram.trim(),
    },
    hero: {
      eyebrow: f(c.eyebrow),
      headline: f(c.headline),
      subheadline: business.tagline.trim() || f(c.subheadline),
      image: resolveImage(template.images.hero),
      primaryCta: { label: f(c.ctaPrimary), href: primaryHref },
      secondaryCta: c.ctaSecondary ? { label: f(c.ctaSecondary), href: "#services" } : undefined,
    },
    trust: c.trust.map(f),
    services: { title: f(c.servicesTitle), intro: f(c.servicesIntro), items: services },
    about: {
      title: f(c.aboutTitle),
      body: aboutBody,
      highlights: c.aboutHighlights.map(f),
      image: resolveImage(template.images.about),
    },
    gallery: {
      title: f(c.galleryTitle ?? "Gallery"),
      images: template.images.gallery.map(resolveImage),
    },
    testimonials: c.testimonials.map((t) => ({ ...t, quote: f(t.quote) })),
    faqs: c.faqs.map((x) => ({ q: f(x.q), a: f(x.a) })),
    cta: {
      title: f(c.ctaTitle),
      body: f(c.ctaBody),
      label: f(c.ctaLabel),
      href: tel || mail || "#contact",
    },
    hours: hours.length ? hours : c.hours,
    seo: {
      title,
      description: seoDescription,
      keywords: [
        vars.name,
        categoryLabel,
        city ? `${categoryLabel} ${city}` : "",
        ...services.slice(0, 5).map((s) => s.title),
      ].filter(Boolean),
    },
  };
}

function buildTitle(name: string, categoryLabel: string, city: string): string {
  const full = `${name} | ${categoryLabel}${city ? ` in ${city}` : ""}`;
  if (full.length <= 60) return full;
  const short = `${name}${city ? ` – ${city}` : ""}`;
  return short.slice(0, 60);
}

/** Merge CRM-provided service names with the template's rich defaults. */
function buildServices(
  custom: string[],
  defaults: ServiceItem[],
  f: (s: string) => string,
): ServiceItem[] {
  const names = custom.map((s) => s.trim()).filter(Boolean).slice(0, 9);
  if (names.length === 0) {
    return defaults.map((s) => ({ ...s, title: f(s.title), description: f(s.description) }));
  }
  return names.map((title, i) => {
    const lower = title.toLowerCase();
    const match = defaults.find((d) => {
      const dl = d.title.toLowerCase();
      return dl.includes(lower) || lower.includes(dl);
    });
    const fallback = defaults[i % defaults.length];
    return {
      icon: match?.icon ?? fallback.icon,
      title,
      description: f(match?.description ?? `Professional ${title.toLowerCase()} from {{name}} — friendly, reliable and tailored to you.`),
    };
  });
}
