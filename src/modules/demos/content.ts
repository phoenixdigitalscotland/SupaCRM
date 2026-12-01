import type { SiteContentPatch, SiteModel, Theme } from "@/templates/types";

function merge<T extends Record<string, unknown>>(base: T, patch?: Partial<T>): T {
  if (!patch) return base;
  const out: Record<string, unknown> = { ...base };
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue;
    const bv = base[k];
    if (v && typeof v === "object" && !Array.isArray(v) && bv && typeof bv === "object" && !Array.isArray(bv)) {
      out[k] = merge(bv as Record<string, unknown>, v as Record<string, unknown>);
    } else {
      out[k] = v;
    }
  }
  return out as T;
}

export function applyPatch(model: SiteModel, patch?: SiteContentPatch | null): SiteModel {
  if (!patch) return model;
  return {
    ...model,
    theme: merge(model.theme as any, patch.theme as any) as Theme,
    hero: merge(model.hero as any, patch.hero as any) as SiteModel["hero"],
    trust: patch.trust ?? model.trust,
    services: patch.services ?? model.services,
    about: merge(model.about as any, patch.about as any) as SiteModel["about"],
    gallery: patch.gallery ?? model.gallery,
    testimonials: patch.testimonials ?? model.testimonials,
    faqs: patch.faqs ?? model.faqs,
    cta: merge(model.cta as any, patch.cta as any) as SiteModel["cta"],
    hours: patch.hours ?? model.hours,
    seo: merge(model.seo as any, patch.seo as any) as SiteModel["seo"],
    business: merge(model.business as any, patch.business as any) as SiteModel["business"],
  };
}