import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { applyPatch } from "@/modules/demos/content";
import { getDemoBySlug, getDemoUrl } from "@/modules/demos/service";
import { getSettings } from "@/modules/settings/service";
import Site from "@/site-renderer/Site";
import ViewBeacon from "@/site-renderer/ViewBeacon";
import CustomizeDialog from "@/site-renderer/CustomizeDialog";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const demo = await getDemoBySlug(slug);
  if (!demo) return { title: "Page not found", robots: { index: false, follow: false } };

  const m = applyPatch(demo.status === "live" && demo.liveModel ? demo.liveModel : demo.model, demo.contentPatch);
  const url = await getDemoUrl(slug);
  const indexable = demo.status === "published";
  return {
    title: m.seo.title,
    description: m.seo.description,
    keywords: m.seo.keywords,
    applicationName: m.business.name,
    alternates: { canonical: url },
    // Demos stay out of search results until the site is published for real.
    robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
    openGraph: {
      type: "website",
      url,
      siteName: m.business.name,
      title: m.seo.title,
      description: m.seo.description,
      images: [{ url: m.hero.image, width: 1200, height: 630, alt: m.business.name }],
    },
    twitter: {
      card: "summary_large_image",
      title: m.seo.title,
      description: m.seo.description,
      images: [m.hero.image],
    },
  };
}

export async function generateViewport({ params }: Props): Promise<Viewport> {
  const { slug } = await params;
  const demo = await getDemoBySlug(slug);
  return {
    width: "device-width",
    initialScale: 1,
    themeColor: (demo?.status === "live" && demo?.liveModel ? demo.liveModel : demo?.model)?.theme.primary ?? "#ffffff",
  };
}

export default async function DemoSitePage({ params }: Props) {
  const { slug } = await params;
  const demo = await getDemoBySlug(slug);
  if (!demo) notFound();
  const baseModel = demo.status === "live" && demo.liveModel ? demo.liveModel : demo.model;
  const model = applyPatch(baseModel, demo.contentPatch);

  const [settings, url] = await Promise.all([getSettings(), getDemoUrl(slug)]);
  return (
    <>
      <Site
        model={model}
        status={demo.status}
        url={url}
        agency={{ name: settings.agencyName, email: settings.agencyEmail }}
      />
      <ViewBeacon slug={slug} />
      <CustomizeDialog slug={slug} />
    </>
  );
}
