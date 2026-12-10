import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { resolvePublicModel } from "@/modules/demos/content";
import { createDemoModuleToken } from "@/lib/demo-token";
import { getDemoBySlug, getDemoUrl } from "@/modules/demos/service";
import { getSettings } from "@/modules/settings/service";
import Site from "@/site-renderer/Site";
import ViewBeacon from "@/site-renderer/ViewBeacon";
import CustomizeDialog from "@/site-renderer/CustomizeDialog";
import ModulesEnhancer from "@/site-renderer/ModulesEnhancer";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const demo = await getDemoBySlug(slug);
  if (!demo) return { title: "Page not found", robots: { index: false, follow: false } };

  const m = resolvePublicModel(demo);
  const url = await getDemoUrl(slug);
  return {
    title: m.seo.title,
    description: m.seo.description,
    keywords: m.seo.keywords,
    applicationName: m.business.name,
    alternates: { canonical: url },
    // Hosted demo/published/live sites stay noindex until exported to external server.
    robots: { index: false, follow: false },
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
  const model = demo ? resolvePublicModel(demo) : undefined;
  return {
    width: "device-width",
    initialScale: 1,
    themeColor: model?.theme.primary ?? "#ffffff",
  };
}

export default async function DemoSitePage({ params }: Props) {
  const { slug } = await params;
  const demo = await getDemoBySlug(slug);
  if (!demo) notFound();
  const model = resolvePublicModel(demo);

  const [settings, url] = await Promise.all([getSettings(), getDemoUrl(slug)]);
  const showCustomize = demo.status === "demo" || demo.status === "published";
  return (
    <>
      <Site
        model={model}
        status={demo.status}
        url={url}
        agency={{ name: settings.agencyName, email: settings.agencyEmail, website: settings.agencyWebsite }}
      />
      <ViewBeacon slug={slug} />
      <ModulesEnhancer />
      {showCustomize && (
        <CustomizeDialog
          slug={slug}
          siteId={demo.id}
          initialModules={model.modules}
          token={createDemoModuleToken(demo.id, slug)}
        />
      )}
    </>
  );
}
