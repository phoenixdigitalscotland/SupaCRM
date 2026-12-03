import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  // Hosted demo/published/live sites are intentionally noindexed until exported
  // to the external PHP server. Keep sitemap empty to avoid accidental indexing.
  return [];
}