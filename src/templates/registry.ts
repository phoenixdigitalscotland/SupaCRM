/**
 * Template registry — the ONE place built-in templates are registered.
 *
 * To add a new template:
 *   1. Create `src/templates/definitions/<name>.ts` exporting a `defineTemplate({...})`
 *      (copy any existing file as a starting point).
 *   2. Import it below and add it to BUILTIN_TEMPLATES.
 *   3. Open Templates in the CRM — its categories are seeded automatically and you can
 *      re-link any category to it from the UI.
 */
import { barPub, bakery, cafe, restaurant } from "./definitions/food";
import {
  barber,
  beautySpa,
  gym,
  hairSalon,
  yoga,
} from "./definitions/beauty-fitness";
import {
  cleaning,
  construction,
  electrician,
  hvac,
  landscaping,
  plumber,
  roofing,
} from "./definitions/trades";
import {
  accounting,
  general,
  lawFirm,
  photographer,
  realEstate,
} from "./definitions/professional";
import {
  autoRepair,
  dentist,
  florist,
  healthClinic,
  petServices,
} from "./definitions/local";
import type {
  ResolvedTemplate,
  TemplateDefinition,
  TemplateOverrides,
} from "./types";

export const BUILTIN_TEMPLATES: TemplateDefinition[] = [
  restaurant,
  cafe,
  bakery,
  barPub,
  hairSalon,
  barber,
  beautySpa,
  gym,
  yoga,
  plumber,
  electrician,
  hvac,
  roofing,
  landscaping,
  cleaning,
  construction,
  autoRepair,
  dentist,
  healthClinic,
  realEstate,
  lawFirm,
  accounting,
  photographer,
  florist,
  petServices,
  general,
];

export const FALLBACK_TEMPLATE_ID = "general";
export const FALLBACK_CATEGORY_SLUG = "general";

export function getBuiltinTemplate(id: string): TemplateDefinition | undefined {
  return BUILTIN_TEMPLATES.find((t) => t.id === id);
}

/** Every category declared by built-in templates, with its default template id. */
export function builtinCategories() {
  return BUILTIN_TEMPLATES.flatMap((t) =>
    t.categories.map((c) => ({
      slug: c.slug,
      label: c.label,
      aliases: c.aliases ?? [],
      templateId: t.id,
    })),
  );
}

export function applyOverrides(
  base: TemplateDefinition,
  overrides: TemplateOverrides,
  meta: { id: string; name: string; description: string },
): ResolvedTemplate {
  return {
    ...base,
    ...meta,
    custom: true,
    baseTemplateId: base.id,
    categories: [],
    layout: overrides.layout ?? base.layout,
    theme: { ...base.theme, ...overrides.theme },
    images: {
      ...base.images,
      hero: overrides.heroImage?.trim() ? overrides.heroImage.trim() : base.images.hero,
    },
    content: {
      ...base.content,
      eyebrow: overrides.eyebrow?.trim() || base.content.eyebrow,
      headline: overrides.headline?.trim() || base.content.headline,
      subheadline: overrides.subheadline?.trim() || base.content.subheadline,
      ctaPrimary: overrides.ctaPrimary?.trim() || base.content.ctaPrimary,
    },
  };
}
