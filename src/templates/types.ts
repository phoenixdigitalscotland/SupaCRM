/**
 * Core template contracts.
 *
 *  TemplateDefinition  -> authored (in code, or as a DB "variant"). Contains copy with
 *                         {{tokens}} and stock-image references.
 *  SiteModel           -> produced by `buildSiteModel(business, template)`. A fully
 *                         resolved, self-contained snapshot that the renderer draws.
 */

export type LayoutId = "classic" | "split" | "bold" | "elegant";

export const LAYOUTS: { id: LayoutId; label: string; description: string }[] = [
  { id: "classic", label: "Classic", description: "Full-bleed photo hero, card grid, friendly and trustworthy." },
  { id: "split", label: "Split", description: "Modern two-column hero with rounded imagery, clean and crisp." },
  { id: "bold", label: "Bold", description: "Dark, high-contrast with big type and numbered services." },
  { id: "elegant", label: "Elegant", description: "Airy, centred, serif-led layout for premium services." },
];

export interface Theme {
  primary: string;
  onPrimary: string;
  accent: string;
  bg: string;
  surface: string;
  text: string;
  muted: string;
  headingFont: string;
  bodyFont: string;
  radius: "sm" | "md" | "lg" | "xl";
  /** Optional custom uploaded font (data URL). Used when heading/body font is "Custom". */
  customFontName?: string;
  customFontData?: string;
}

export interface CategoryDef {
  slug: string;
  label: string;
  /** Extra words used to match CSV imports ("hairdresser" -> hair-salon). */
  aliases?: string[];
}

/** A stock image: a Pexels photo id, or any absolute image URL. */
export type ImageRef = number | string;

export interface ServiceItem {
  icon: string;
  title: string;
  description: string;
}

export interface Testimonial {
  quote: string;
  author: string;
  role?: string;
}

export interface Faq {
  q: string;
  a: string;
}

export interface TemplateContent {
  eyebrow: string;
  headline: string;
  subheadline: string;
  ctaPrimary: string;
  /** "call" -> tel: link when a phone exists, otherwise jumps to #contact. */
  ctaType: "call" | "contact";
  ctaSecondary?: string;
  trust: string[];
  servicesTitle: string;
  servicesIntro: string;
  services: ServiceItem[];
  aboutTitle: string;
  aboutBody: string[];
  aboutHighlights: string[];
  galleryTitle?: string;
  testimonials: Testimonial[];
  faqs: Faq[];
  ctaTitle: string;
  ctaBody: string;
  ctaLabel: string;
  hours: string[];
  seoDescription: string;
}

export interface TemplateDefinition {
  id: string;
  name: string;
  description: string;
  /** Emoji shown in the CRM. */
  icon: string;
  layout: LayoutId;
  theme: Theme;
  /** schema.org type used for JSON-LD (LocalBusiness, Restaurant, Dentist, ...). */
  schemaType: string;
  /** Categories this template is linked to by default. */
  categories: CategoryDef[];
  images: { hero: ImageRef; about: ImageRef; gallery: ImageRef[] };
  content: TemplateContent;
}

/** What a DB-stored template variant may override on top of its base template. */
export interface TemplateOverrides {
  layout?: LayoutId;
  theme?: Partial<Theme>;
  heroImage?: string;
  eyebrow?: string;
  headline?: string;
  subheadline?: string;
  ctaPrimary?: string;
}

export interface ResolvedTemplate extends TemplateDefinition {
  /** True when this template is a DB-stored variant. */
  custom: boolean;
  baseTemplateId?: string;
}

/* ------------------------------------------------------------------ */

/**
 * Add-on module contract.
 *
 * Core sections are fixed in every template. Enabled add-ons each render as
 * their own ordered section before the CTA/contact area. Module options are limited to
 * simple typed fields so they can be sanitized and passed to PHP exports safely.
 */
export type ModuleId =
  | "booking"
  | "payments"
  | "quote-generator"
  | "chatbot"
  | "advanced-forms"
  | "blog"
  | "newsletter";

export type ModuleOptionValue = string | number | boolean;

export interface ModuleOptionDefinition {
  key: string;
  label: string;
  type: "text" | "textarea" | "number" | "boolean" | "select" | "csv";
  default: ModuleOptionValue;
  required?: boolean;
  min?: number;
  max?: number;
  choices?: string[];
  maxLength?: number;
  helper?: string;
}

export interface ModuleDefinition {
  id: ModuleId;
  label: string;
  description: string;
  icon: string;
  defaultEnabled: boolean;
  /** When true, module is kept for compatibility but hidden from add-on pickers. */
  hidden?: boolean;
  options: ModuleOptionDefinition[];
}

export interface ModuleSelection {
  id: ModuleId;
  enabled: boolean;
  order: number;
  options: Record<string, ModuleOptionValue>;
}

export interface ModuleSelectionPatch {
  id: ModuleId;
  enabled?: boolean;
  order?: number;
  /** Null resets a single option to its catalogue default. */
  options?: Record<string, ModuleOptionValue | null>;
}

export interface SiteModules {
  selections: ModuleSelection[];
}

export interface SiteModulesPatch {
  /** Sparse upsert list keyed by module id; omitted modules keep their current state. */
  selections?: ModuleSelectionPatch[];
}

/* ------------------------------------------------------------------ */

export interface SiteModel {
  version: 1;
  layout: LayoutId;
  theme: Theme;
  schemaType: string;
  modules: SiteModules;
  business: {
    name: string;
    categoryLabel: string;
    contactName: string;
    email: string;
    phone: string;
    website: string;
    street: string;
    city: string;
    region: string;
    postcode: string;
    country: string;
    fullAddress: string;
    facebook: string;
    instagram: string;
  };
  hero: {
    eyebrow: string;
    headline: string;
    subheadline: string;
    image: string;
    primaryCta: { label: string; href: string };
    secondaryCta?: { label: string; href: string };
  };
  trust: string[];
  services: { title: string; intro: string; items: ServiceItem[] };
  about: { title: string; body: string[]; highlights: string[]; image: string };
  gallery: { title: string; images: string[] };
  testimonials: Testimonial[];
  faqs: Faq[];
  cta: { title: string; body: string; label: string; href: string };
  hours: string[];
  seo: { title: string; description: string; keywords: string[] };
}

export interface SiteContentPatch {
  modules?: SiteModulesPatch;
  theme?: Partial<Theme>;
  hero?: Partial<SiteModel["hero"]>;
  trust?: string[];
  services?: SiteModel["services"];
  about?: Partial<SiteModel["about"]>;
  gallery?: SiteModel["gallery"];
  testimonials?: SiteModel["testimonials"];
  faqs?: SiteModel["faqs"];
  cta?: Partial<SiteModel["cta"]>;
  hours?: string[];
  seo?: Partial<SiteModel["seo"]>;
  business?: Partial<SiteModel["business"]>;
  contentVersion?: number;
}
