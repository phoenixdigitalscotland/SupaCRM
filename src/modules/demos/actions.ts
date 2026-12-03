"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { demoSites } from "@/db/schema";
import { revalidateTag } from "next/cache";
import { publishSite, goLiveSite, rollbackSite } from "./service";
import { applyModulePatch, normalizeModulePatch, normalizeModuleSelections } from "@/templates/modules";
import type { SiteContentPatch, SiteModulesPatch } from "@/templates/types";

async function siteIdForBusiness(businessId: number): Promise<number | null> {
  const [row] = await db.select({ id: demoSites.id }).from(demoSites).where(eq(demoSites.businessId, businessId));
  return row?.id ?? null;
}

export async function publishSiteForBusinessAction(businessId: number): Promise<ActionResult> {
  const siteId = await siteIdForBusiness(businessId);
  if (!siteId) return { ok: false, message: "No demo site yet." };
  return publishSiteAction(siteId);
}

export async function goLiveSiteForBusinessAction(businessId: number): Promise<ActionResult> {
  const siteId = await siteIdForBusiness(businessId);
  if (!siteId) return { ok: false, message: "No demo site yet." };
  return goLiveSiteAction(siteId);
}

export async function publishSiteAction(siteId: number): Promise<ActionResult> {
  try {
    await publishSite(siteId);
    revalidatePath("/", "layout");
    return { ok: true, message: "Site published." };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Could not publish." };
  }
}

export async function goLiveSiteAction(siteId: number): Promise<ActionResult> {
  try {
    await goLiveSite(siteId);
    revalidatePath("/", "layout");
    return { ok: true, message: "Site is live." };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Could not go live." };
  }
}

function sanitizePatch(input: unknown): SiteContentPatch {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const src = input as Record<string, unknown>;
  const out: SiteContentPatch = {};
  const modules = normalizeModulePatch(src.modules);
  if (modules) out.modules = modules;
  const str = (v: unknown, max = 500) => (typeof v === "string" ? v.slice(0, max) : undefined);
  const strArr = (v: unknown, maxItems = 20, maxLen = 300) =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, maxItems).map((x) => x.slice(0, maxLen)) : undefined;
  const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : undefined);

  const theme = obj(src.theme);
  if (theme) {
    out.theme = {};
    for (const k of ["primary","onPrimary","accent","bg","surface","text","muted","headingFont","bodyFont","radius"] as const) {
      const v = str(theme[k], 120);
      if (v !== undefined) (out.theme as any)[k] = v;
    }
  }
  const hero = obj(src.hero);
  if (hero) out.hero = { eyebrow: str(hero.eyebrow,120), headline: str(hero.headline,180), subheadline: str(hero.subheadline,400), image: str(hero.image,500), primaryCta: obj(hero.primaryCta) ? { label: str(obj(hero.primaryCta)!.label,80) ?? "", href: str(obj(hero.primaryCta)!.href,300) ?? "" } : undefined, secondaryCta: obj(hero.secondaryCta) ? { label: str(obj(hero.secondaryCta)!.label,80) ?? "", href: str(obj(hero.secondaryCta)!.href,300) ?? "" } : undefined } as any;
  const trust = strArr(src.trust, 12, 120); if (trust) out.trust = trust;
  const services = obj(src.services);
  if (services && Array.isArray(services.items)) out.services = { title: str(services.title,120) ?? "", intro: str(services.intro,400) ?? "", items: services.items.filter((i): i is Record<string,unknown> => !!i && typeof i === "object").slice(0,12).map((i) => ({ icon: str(i.icon,16) ?? "•", title: str(i.title,120) ?? "", description: str(i.description,400) ?? "" })) } as any;
  const about = obj(src.about);
  if (about) out.about = { title: str(about.title,160), body: strArr(about.body,8,800), highlights: strArr(about.highlights,12,180), image: str(about.image,500) } as any;
  const gallery = obj(src.gallery);
  if (gallery) out.gallery = { title: str(gallery.title,120) ?? "", images: strArr(gallery.images,24,500) ?? [] } as any;
  if (Array.isArray(src.testimonials)) out.testimonials = src.testimonials.filter((i): i is Record<string,unknown> => !!i && typeof i === "object").slice(0,12).map((i) => ({ quote: str(i.quote,500) ?? "", author: str(i.author,120) ?? "", role: str(i.role,120) })) as any;
  if (Array.isArray(src.faqs)) out.faqs = src.faqs.filter((i): i is Record<string,unknown> => !!i && typeof i === "object").slice(0,20).map((i) => ({ q: str(i.q,200) ?? "", a: str(i.a,800) ?? "" })) as any;
  const cta = obj(src.cta);
  if (cta) out.cta = { title: str(cta.title,160), body: str(cta.body,400), label: str(cta.label,80), href: str(cta.href,300) } as any;
  const hours = strArr(src.hours, 14, 120); if (hours) out.hours = hours;
  const seo = obj(src.seo);
  if (seo) out.seo = { title: str(seo.title,160), description: str(seo.description,300), keywords: strArr(seo.keywords,20,60) } as any;
  const business = obj(src.business);
  if (business) out.business = { name: str(business.name,160), categoryLabel: str(business.categoryLabel,120), contactName: str(business.contactName,120), email: str(business.email,190), phone: str(business.phone,80), website: str(business.website,300), street: str(business.street,200), city: str(business.city,120), region: str(business.region,120), postcode: str(business.postcode,40), country: str(business.country,80), fullAddress: str(business.fullAddress,400), facebook: str(business.facebook,300), instagram: str(business.instagram,300) } as any;
  return out;
}

export async function saveContentPatchAction(siteId: number, patch: SiteContentPatch): Promise<ActionResult> {
  try {
    const safePatch = sanitizePatch(patch);
    await db
      .update(demoSites)
      .set({ contentPatch: safePatch, contentVersion: ((await db.select({ v: demoSites.contentVersion }).from(demoSites).where(eq(demoSites.id, siteId)))[0]?.v ?? 0) + 1, updatedAt: new Date() })
      .where(eq(demoSites.id, siteId));
    revalidateTag("demos", { expire: 0 });
    return { ok: true, message: "Saved." };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Could not save." };
  }
}

export async function saveModulesPatchAction(
  siteId: number,
  modulesPatch: SiteModulesPatch,
): Promise<ActionResult> {
  try {
    const safe = normalizeModulePatch(modulesPatch);
    if (!safe) return { ok: true, message: "No changes." };

    const [row] = await db
      .select({ contentPatch: demoSites.contentPatch, contentVersion: demoSites.contentVersion })
      .from(demoSites)
      .where(eq(demoSites.id, siteId));
    if (!row) return { ok: false, message: "Site not found." };

    const existing = (row.contentPatch ?? {}) as SiteContentPatch;
    const mergedModules = applyModulePatch(
      { selections: normalizeModuleSelections(existing.modules?.selections) },
      safe,
    );
    const nextPatch: SiteContentPatch = { ...existing, modules: mergedModules };

    await db
      .update(demoSites)
      .set({ contentPatch: nextPatch, contentVersion: row.contentVersion + 1, updatedAt: new Date() })
      .where(eq(demoSites.id, siteId));
    revalidateTag("demos", { expire: 0 });
    return { ok: true, message: "Saved." };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Could not save." };
  }
}

export async function rollbackSiteAction(siteId: number, versionId: number): Promise<ActionResult> {
  try {
    await rollbackSite(siteId, versionId);
    revalidatePath("/", "layout");
    return { ok: true, message: "Rolled back." };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Could not roll back." };
  }
}