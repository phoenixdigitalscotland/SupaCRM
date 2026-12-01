"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { demoSites } from "@/db/schema";
import { revalidateTag } from "next/cache";
import { publishSite, goLiveSite, rollbackSite } from "./service";
import type { SiteContentPatch } from "@/templates/types";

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

export async function saveContentPatchAction(siteId: number, patch: SiteContentPatch): Promise<ActionResult> {
  try {
    await db
      .update(demoSites)
      .set({ contentPatch: patch, contentVersion: ((await db.select({ v: demoSites.contentVersion }).from(demoSites).where(eq(demoSites.id, siteId)))[0]?.v ?? 0) + 1, updatedAt: new Date() })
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