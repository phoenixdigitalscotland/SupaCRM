import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = process.env.PUBLIC_BASE_URL?.replace(/\/+$/, "") || "http://localhost:3000";
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/requests", "/settings", "/businesses", "/import", "/templates", "/outbox"] },
    sitemap: `${base}/sitemap.xml`,
  };
}