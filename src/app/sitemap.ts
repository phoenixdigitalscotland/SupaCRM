import type { MetadataRoute } from "next";
import { db } from "@/db";
import { demoSites } from "@/db/schema";
import { ne } from "drizzle-orm";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const sites = await db
    .select({ slug: demoSites.slug, updatedAt: demoSites.updatedAt, status: demoSites.status })
    .from(demoSites)
    .where(ne(demoSites.status, "demo"));

  const base = process.env.PUBLIC_BASE_URL?.replace(/\/+$/, "") || "http://localhost:3000";
  return sites.map((s) => ({
    url: `${base}/sites/${s.slug}`,
    lastModified: s.updatedAt,
    changeFrequency: "weekly",
    priority: s.status === "live" ? 0.9 : 0.6,
  }));
}