import { eq } from "drizzle-orm";
import { revalidateTag } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import { db } from "@/db";
import { demoSites } from "@/db/schema";
import { applyModulePatch, normalizeModulePatch, normalizeModuleSelections } from "@/templates/modules";
import { resetReviewOnChange } from "@/modules/reviews/service";
import type { SiteContentPatch, SiteModulesPatch } from "@/templates/types";

/** Merge a module-only patch into contentPatch without replacing other edits. */
export async function saveModulesPatch(siteId: number, modulesPatch: SiteModulesPatch): Promise<ActionResult> {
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

    if (JSON.stringify(existing) === JSON.stringify(nextPatch)) {
      return { ok: true, message: "No changes." };
    }

    const nextVersion = row.contentVersion + 1;
    await db
      .update(demoSites)
      .set({ contentPatch: nextPatch, contentVersion: nextVersion, updatedAt: new Date() })
      .where(eq(demoSites.id, siteId));
    await resetReviewOnChange(siteId, nextVersion);
    revalidateTag("demos", { expire: 0 });
    return { ok: true, message: "Saved." };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Could not save." };
  }
}
