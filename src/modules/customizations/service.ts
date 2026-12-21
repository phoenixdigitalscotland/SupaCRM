import { eq } from "drizzle-orm";
import { db } from "@/db";
import { businesses, customizationRequests, demoSites, emailLogs } from "@/db/schema";
import { saveContentPatchAction } from "@/modules/demos/actions";
import { getBaseUrl } from "@/modules/demos/service";
import { composeChangesEmail } from "@/modules/email/compose";
import { getSettings, isSmtpConfigured } from "@/modules/settings/service";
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

  // Email the client about the applied changes (unless they opted out).
  try {
    const settings = await getSettings();
    const client = req.business;
    if (client?.email && !client.emailOptedOutAt && isSmtpConfigured(settings)) {
      const base = await getBaseUrl(settings);
      const url = `${base}/sites/${demo.slug}`;
      const mail = composeChangesEmail(client, url, settings);
      const transport = createTransport({
        host: settings.smtpHost,
        port: Number(settings.smtpPort) || 587,
        secure: settings.smtpSecure || Number(settings.smtpPort) === 465,
        auth: settings.smtpUser ? { user: settings.smtpUser, pass: settings.smtpPass } : undefined,
      });
      const info = await transport.sendMail({
        from: settings.mailFrom,
        to: client.email,
        replyTo: settings.agencyEmail || undefined,
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
        headers: mail.headers,
      });
      await db.insert(emailLogs).values({
        businessId: client.id,
        demoSiteId: demo.id,
        toEmail: client.email,
        subject: mail.subject,
        body: mail.text,
        status: "sent",
        kind: "changes",
        messageId: info.messageId ?? "",
        trackingToken: mail.trackingToken,
      });
    }
  } catch {
    // Client notification is best-effort; the change itself has already been saved.
  }

  return { ok: true };
}