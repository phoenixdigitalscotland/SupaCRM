import { eq } from "drizzle-orm";
import { db } from "@/db";
import { businesses, customizationRequests, demoSites } from "@/db/schema";
import { saveContentPatchAction } from "@/modules/demos/actions";
import { getSettings } from "@/modules/settings/service";
import { applyModulePatch, isModuleId, normalizeModuleSelections } from "@/templates/modules";
import type { SiteContentPatch } from "@/templates/types";
import { createTransport } from "nodemailer";

export async function listCustomizationRequests() {
  const rows = await db.select().from(customizationRequests).orderBy(customizationRequests.createdAt);
  const demos = await db.select().from(demoSites);
  const biz = await db.select().from(businesses);
  const demoMap = new Map(demos.map((d) => [d.id, d]));
  const bizMap = new Map(biz.map((b) => [b.id, b]));
  return rows.map((r) => ({
    ...r,
    demo: r.demoSiteId ? demoMap.get(r.demoSiteId) : undefined,
    business: r.businessId ? bizMap.get(r.businessId) : undefined,
  }));
}

export async function getCustomizationRequest(id: number) {
  const [row] = await db.select().from(customizationRequests).where(eq(customizationRequests.id, id));
  if (!row) return null;
  const [demo] = row.demoSiteId ? await db.select().from(demoSites).where(eq(demoSites.id, row.demoSiteId)) : [undefined];
  const [business] = row.businessId ? await db.select().from(businesses).where(eq(businesses.id, row.businessId)) : [undefined];
  return { ...row, demo, business };
}

export async function setCustomizationStatus(id: number, status: "pending" | "in_progress" | "done") {
  await db.update(customizationRequests).set({ status }).where(eq(customizationRequests.id, id));
}

export async function toggleFeatureDone(id: number, feature: string, done: boolean) {
  const [row] = await db.select().from(customizationRequests).where(eq(customizationRequests.id, id));
  if (!row) return;
  const doneList = new Set(row.featuresDone ?? []);
  if (done) doneList.add(feature);
  else doneList.delete(feature);
  await db.update(customizationRequests).set({ featuresDone: [...doneList] }).where(eq(customizationRequests.id, id));
}

export async function applyCustomizationRequest(
  id: number,
  overrides?: {
    logoUrl?: string;
    primaryColor?: string;
    accentColor?: string;
    headingFont?: string;
    bodyFont?: string;
  },
) {
  const req = await getCustomizationRequest(id);
  if (!req || !req.demo) throw new Error("Request not found");

  const demo = req.demo;
  const patch = demo.contentPatch ?? {};
  const requestedModules = req.features.filter(isModuleId).map((id) => ({ id, enabled: true }));
  const nextPatch: SiteContentPatch = {
    ...patch,
    modules: applyModulePatch(
      { selections: normalizeModuleSelections(patch.modules?.selections) },
      { selections: requestedModules },
    ),
    theme: {
      ...(patch.theme ?? {}),
      ...(overrides?.primaryColor ? { primary: overrides.primaryColor } : req.primaryColor ? { primary: req.primaryColor } : {}),
      ...(overrides?.accentColor ? { accent: overrides.accentColor } : req.accentColor ? { accent: req.accentColor } : {}),
      ...(overrides?.headingFont ? { headingFont: overrides.headingFont } : req.headingFont ? { headingFont: req.headingFont } : {}),
      ...(overrides?.bodyFont ? { bodyFont: overrides.bodyFont } : req.bodyFont ? { bodyFont: req.bodyFont } : {}),
    },
    business: {
      ...(patch.business ?? {}),
      ...((overrides?.logoUrl || req.logoUrl) ? { logoUrl: overrides?.logoUrl || req.logoUrl } : {}),
    },
  };

  // Save through the standard patch path so module/field sanitization and
  // contentVersion/demos revalidation stay consistent.
  const saved = await saveContentPatchAction(demo.id, nextPatch);
  if (!saved.ok) throw new Error(saved.message);

  // Mark request done
  await db
    .update(customizationRequests)
    .set({ status: "done", appliedAt: new Date(), featuresDone: req.features })
    .where(eq(customizationRequests.id, id));

  // Email client/agency
  try {
    const settings = await getSettings();
    if (settings.smtpHost && settings.mailFrom && req.business?.email) {
      const transport = createTransport({
        host: settings.smtpHost,
        port: Number(settings.smtpPort) || 587,
        secure: settings.smtpSecure,
        auth: settings.smtpUser ? { user: settings.smtpUser, pass: settings.smtpPass } : undefined,
      });
      await transport.sendMail({
        from: settings.mailFrom,
        to: req.business.email,
        subject: `Your website changes are live`,
        text: `Hi ${req.business.contactName || req.business.name},\n\nThe customization changes you requested have been applied to your demo site.\n\nView it here: ${process.env.PUBLIC_BASE_URL || "http://localhost:3000"}/sites/${req.demo?.slug}\n\nBest regards,\n${settings.agencyName}`,
      });
    }
  } catch {
    // ignore
  }

  return { ok: true };
}