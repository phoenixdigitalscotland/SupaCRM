import { eq, sql } from "drizzle-orm";
import { revalidateTag, unstable_cache } from "next/cache";
import { headers } from "next/headers";
import { db } from "@/db";
import { activities, businesses, demoSites, siteVersions, type DemoSite } from "@/db/schema";
import { getSettings, type AppSettings } from "@/modules/settings/service";
import { applyPatch, resolveDraftModel } from "@/modules/demos/content";
import { getTemplate, templateForCategory } from "@/modules/templates/service";
import { slugify } from "@/templates/helpers";
import { buildSiteModel } from "./build-model";

/** Public base URL of this app (settings -> env -> incoming request host). */
export async function getBaseUrl(settings?: AppSettings): Promise<string> {
  const s = settings ?? (await getSettings());
  if (s.publicBaseUrl) return s.publicBaseUrl.replace(/\/+$/, "");
  try {
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host");
    if (host) {
      const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
      return `${proto}://${host}`;
    }
  } catch {
    /* not in a request context */
  }
  return "http://localhost:3000";
}

/**
 * Link for a demo site. With SITES_ROOT_DOMAIN set (wildcard DNS) every demo gets its
 * own subdomain (https://acme-plumbing-x7k2.example.com); otherwise /sites/<slug>.
 */
export function buildDemoUrl(slug: string, baseUrl: string, settings: AppSettings): string {
  if (settings.sitesRootDomain) {
    const proto = baseUrl.startsWith("http://") ? "http" : "https";
    return `${proto}://${slug}.${settings.sitesRootDomain.replace(/^\.+/, "")}`;
  }
  return `${baseUrl}/sites/${slug}`;
}

export async function getDemoUrl(slug: string): Promise<string> {
  const settings = await getSettings();
  return buildDemoUrl(slug, await getBaseUrl(settings), settings);
}

async function uniqueSlug(name: string): Promise<string> {
  for (let i = 0; i < 6; i++) {
    const slug = `${slugify(name).slice(0, 40)}-${Math.random().toString(36).slice(2, 6)}`;
    const [hit] = await db.select({ id: demoSites.id }).from(demoSites).where(eq(demoSites.slug, slug));
    if (!hit) return slug;
  }
  return `${slugify(name)}-${Date.now().toString(36)}`;
}

export async function getDemoForBusiness(businessId: number): Promise<DemoSite | undefined> {
  const [row] = await db.select().from(demoSites).where(eq(demoSites.businessId, businessId));
  return row;
}

async function getDemoBySlugUncached(slug: string): Promise<DemoSite | undefined> {
  const [row] = await db.select().from(demoSites).where(eq(demoSites.slug, slug));
  return row;
}

export const getDemoBySlug = unstable_cache(
  getDemoBySlugUncached,
  ["demo-by-slug"],
  { revalidate: 300, tags: ["demos"] },
);

/**
 * Generate (or regenerate) the demo site for a business. The slug — and therefore the
 * link already sent to the customer — stays the same when regenerating.
 */
export async function generateDemo(
  businessId: number,
  opts: { templateId?: string } = {},
): Promise<{ demo: DemoSite; url: string; created: boolean }> {
  const [business] = await db.select().from(businesses).where(eq(businesses.id, businessId));
  if (!business) throw new Error("Business not found");

  const byCategory = await templateForCategory(business.category);
  const chosen = opts.templateId ? await getTemplate(opts.templateId) : undefined;
  const template = chosen ?? byCategory.template;
  const existing = await getDemoForBusiness(businessId);
  const baseModel = buildSiteModel(business, template, byCategory.categoryLabel);
  const model = existing?.contentPatch ? applyPatch(baseModel, existing.contentPatch) : baseModel;

  let demo: DemoSite;
  if (existing) {
    [demo] = await db
      .update(demoSites)
      .set({ templateId: template.id, model, updatedAt: new Date() })
      .where(eq(demoSites.id, existing.id))
      .returning();
  } else {
    [demo] = await db
      .insert(demoSites)
      .values({ businessId, slug: await uniqueSlug(business.name), templateId: template.id, model })
      .returning();
  }

  if (business.status === "lead") {
    await db
      .update(businesses)
      .set({ status: "demo_ready", updatedAt: new Date() })
      .where(eq(businesses.id, businessId));
  }
  await db.insert(activities).values({
    businessId,
    type: "demo",
    message: `${existing ? "Regenerated" : "Generated"} demo website using “${template.name}”.`,
  });

  revalidateTag("demos", { expire: 0 });
  return { demo, url: await getDemoUrl(demo.slug), created: !existing };
}

// --- Buffered view counting -------------------------------------------------
// Instead of writing to Postgres on every single page view, accumulate counts
// in memory and flush them in batches. This removes the per-view write from the
// request hot path and cuts DB write load by orders of magnitude.
const VIEW_FLUSH_INTERVAL_MS = 10_000;
const VIEW_FLUSH_THRESHOLD = 50;

const viewBuffer = new Map<string, number>();
let viewFlushTimer: ReturnType<typeof setTimeout> | null = null;
let viewFlushing = false;

async function flushViews(): Promise<void> {
  if (viewFlushing || viewBuffer.size === 0) return;
  viewFlushing = true;
  const entries = [...viewBuffer.entries()];
  viewBuffer.clear();
  if (viewFlushTimer) {
    clearTimeout(viewFlushTimer);
    viewFlushTimer = null;
  }
  try {
    await Promise.allSettled(
      entries.map(([slug, count]) =>
        db
          .update(demoSites)
          .set({ views: sql`${demoSites.views} + ${count}`, lastViewedAt: new Date() })
          .where(eq(demoSites.slug, slug)),
      ),
    );
  } finally {
    viewFlushing = false;
    if (viewBuffer.size > 0) scheduleViewFlush();
  }
}

function scheduleViewFlush(): void {
  if (viewFlushTimer) return;
  viewFlushTimer = setTimeout(() => {
    viewFlushTimer = null;
    void flushViews();
  }, VIEW_FLUSH_INTERVAL_MS);
}

export function recordView(slug: string): void {
  viewBuffer.set(slug, (viewBuffer.get(slug) ?? 0) + 1);
  const total = [...viewBuffer.values()].reduce((a, b) => a + b, 0);
  if (total >= VIEW_FLUSH_THRESHOLD) {
    void flushViews();
  } else {
    scheduleViewFlush();
  }
}

export async function flushPendingViews(): Promise<void> {
  await flushViews();
}

if (typeof process !== "undefined") {
  const shutdown = async () => {
    await flushViews();
    process.exit(0);
  };
  process.on("SIGTERM", () => {
    void shutdown();
  });
  process.on("SIGINT", () => {
    void shutdown();
  });
  process.on("beforeExit", () => {
    void flushViews();
  });
}

export async function setDemoStatus(businessId: number, status: "demo" | "published" | "live" | "archived") {
  await db.update(demoSites).set({ status, updatedAt: new Date() }).where(eq(demoSites.businessId, businessId));
  await db.insert(activities).values({
    businessId,
    type: "demo",
    message: `Site status changed to ${status}.`,
  });
  revalidateTag("demos", { expire: 0 });
}

export async function publishSite(siteId: number): Promise<void> {
  const [site] = await db.select().from(demoSites).where(eq(demoSites.id, siteId));
  if (!site) throw new Error("Site not found");
  const resolved = resolveDraftModel(site);
  await db.insert(siteVersions).values({ siteId, model: resolved, contentPatch: site.contentPatch, label: "published" });
  await db
    .update(demoSites)
    .set({
      model: resolved,
      contentPatch: null,
      contentVersion: site.contentVersion + 1,
      status: "published",
      publishedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(demoSites.id, siteId));
  await db.insert(activities).values({ businessId: site.businessId, type: "demo", message: "Site snapshot published." });
  revalidateTag("demos", { expire: 0 });
}

export async function goLiveSite(siteId: number): Promise<void> {
  const [site] = await db.select().from(demoSites).where(eq(demoSites.id, siteId));
  if (!site) throw new Error("Site not found");
  const resolved = resolveDraftModel(site);
  await db.insert(siteVersions).values({ siteId, model: resolved, contentPatch: site.contentPatch, label: "live" });
  await db
    .update(demoSites)
    .set({
      model: resolved,
      liveModel: resolved,
      contentPatch: null,
      contentVersion: site.contentVersion + 1,
      status: "live",
      wentLiveAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(demoSites.id, siteId));
  const [biz] = await db.select().from(businesses).where(eq(businesses.id, site.businessId));
  if (biz && biz.status !== "won" && biz.status !== "lost") {
    await db.update(businesses).set({ status: "won", updatedAt: new Date() }).where(eq(businesses.id, site.businessId));
  }
  await db.insert(activities).values({ businessId: site.businessId, type: "demo", message: "Site marked as LIVE." });
  revalidateTag("demos", { expire: 0 });
}

export async function rollbackSite(siteId: number, versionId: number): Promise<void> {
  const [version] = await db.select().from(siteVersions).where(eq(siteVersions.id, versionId));
  if (!version || version.siteId !== siteId) throw new Error("Version not found");
  const [site] = await db.select({ businessId: demoSites.businessId }).from(demoSites).where(eq(demoSites.id, siteId));
  await db
    .update(demoSites)
    .set({ model: version.model, contentPatch: version.contentPatch ?? null, updatedAt: new Date() })
    .where(eq(demoSites.id, siteId));
  if (site) {
    await db.insert(activities).values({ businessId: site.businessId, type: "demo", message: `Rolled back to version ${versionId}.` });
  }
  revalidateTag("demos", { expire: 0 });
}
