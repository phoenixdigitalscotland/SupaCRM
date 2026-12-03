import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/requests", "/settings", "/businesses", "/import", "/templates", "/outbox", "/export", "/sites/", "/review/"],
    },
  };
}