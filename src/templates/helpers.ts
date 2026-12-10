import type {
  CategoryDef,
  Faq,
  ImageRef,
  ServiceItem,
  Testimonial,
  TemplateContent,
  TemplateDefinition,
  Theme,
} from "./types";

/** Resolve a stock image reference into a URL. Numbers are Pexels photo ids. */
export function resolveImage(ref: ImageRef): string {
  if (typeof ref === "number") {
    return `https://images.pexels.com/photos/${ref}/pexels-photo-${ref}.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=1600&h=1000`;
  }
  return ref;
}

/** Re-size an image URL (works for Pexels; other hosts are returned untouched). */
export function sizedImage(url: string, w: number, h?: number): string {
  if (!url.includes("images.pexels.com")) return url;
  try {
    const u = new URL(url);
    u.searchParams.set("auto", "compress");
    u.searchParams.set("cs", "tinysrgb");
    u.searchParams.set("fit", "crop");
    u.searchParams.set("w", String(w));
    if (h) u.searchParams.set("h", String(h));
    else u.searchParams.delete("h");
    return u.toString();
  } catch {
    return url;
  }
}

const LIGHT: Omit<Theme, "primary" | "accent" | "headingFont" | "bodyFont"> = {
  onPrimary: "#ffffff",
  bg: "#ffffff",
  surface: "#f6f7f9",
  text: "#14181f",
  muted: "#5b6472",
  radius: "lg",
};

const DARK: Omit<Theme, "primary" | "accent" | "headingFont" | "bodyFont"> = {
  onPrimary: "#0b0b0c",
  bg: "#0d0f12",
  surface: "#171a1f",
  text: "#f4f5f7",
  muted: "#a3a9b4",
  radius: "md",
};

/** Build a theme quickly: `theme("#0f766e", "#f59e0b", "Inter", "Inter")`. */
export function lightTheme(
  primary: string,
  accent: string,
  headingFont: string,
  bodyFont = "Inter",
  extra: Partial<Theme> = {},
): Theme {
  return { ...LIGHT, primary, accent, headingFont, bodyFont, ...extra };
}

export function darkTheme(
  primary: string,
  accent: string,
  headingFont: string,
  bodyFont = "Inter",
  extra: Partial<Theme> = {},
): Theme {
  return { ...DARK, primary, accent, headingFont, bodyFont, ...extra };
}

export interface TemplateInput extends Omit<TemplateDefinition, "content"> {
  content: Partial<TemplateContent> &
    Pick<
      TemplateContent,
      "eyebrow" | "headline" | "subheadline" | "services" | "aboutBody" | "aboutHighlights" | "faqs" | "testimonials"
    >;
}

/**
 * Define a template. Anything omitted from `content` falls back to sensible defaults, so
 * a new template only needs the copy that makes it unique.
 *
 * Tokens available in all copy: {{name}} {{city}} {{inCity}} {{category}} {{phone}}
 */
export function defineTemplate(input: TemplateInput): TemplateDefinition {
  const c = input.content;
  const content: TemplateContent = {
    ctaPrimary: "Call us today",
    ctaType: "call",
    ctaSecondary: "See what we do",
    trust: ["Locally owned", "Friendly, expert team", "Customers love us"],
    servicesTitle: "What we do",
    servicesIntro: "Everything you need from {{name}}, delivered with care.",
    aboutTitle: "About {{name}}",
    galleryTitle: "A look inside",
    ctaTitle: "Ready to get started?",
    ctaBody: "Get in touch with {{name}} today — we'd love to hear from you.",
    ctaLabel: "Contact us",
    hours: ["Mon–Fri: 9:00am – 5:30pm", "Saturday: 10:00am – 2:00pm", "Sunday: Closed"],
    seoDescription:
      "{{name}} — trusted {{category}}{{inCity}}. See our services, opening hours and get in touch today.",
    ...c,
  };
  return { ...input, content };
}

/** Shorthand: svc(["wrench", "Title", "Description"], ...) */
export function svc(...rows: [string, string, string][]): ServiceItem[] {
  return rows.map(([icon, title, description]) => ({ icon, title, description }));
}

/** Shorthand: qa(["Question?", "Answer."], ...) */
export function qa(...rows: [string, string][]): Faq[] {
  return rows.map(([q, a]) => ({ q, a }));
}

/** Shorthand: reviews(["Quote", "Author", "Role"], ...) */
export function reviews(...rows: [string, string, string?][]): Testimonial[] {
  return rows.map(([quote, author, role]) => ({ quote, author, role }));
}

/** Shorthand for category lists. */
export function cat(slug: string, label: string, ...aliases: string[]): CategoryDef {
  return { slug, label, aliases };
}

/** Fill {{tokens}} in template copy. */
export function fill(text: string, vars: Record<string, string>): string {
  return text.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key: string) => vars[key] ?? "");
}

export function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "site"
  );
}
