import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { businesses, customizationRequests, demoSites } from "@/db/schema";

export async function listCustomizationRequests() {
  const rows = await db.select().from(customizationRequests).orderBy(desc(customizationRequests.createdAt));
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

export async function setCustomizationStatus(id: number, status: "pending" | "in_progress" | "done") {
  await db.update(customizationRequests).set({ status }).where(eq(customizationRequests.id, id));
}