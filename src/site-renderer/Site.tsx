import type { CSSProperties } from "react";
import type { SiteModel } from "@/templates/types";
import "./site.css";
import {
  About,
  Contact,
  CtaBand,
  DemoBar,
  Faqs,
  Footer,
  Gallery,
  Header,
  Hero,
  Services,
  StickyBar,
  Testimonials,
  TrustStrip,
} from "./sections";
import { ModulesBand } from "./ModulesBand";
import { fontsHref, themeStyle } from "./theme";

function isDark(hex: string): boolean {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const lum = 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
  return lum < 110;
}

/** schema.org structured data for local SEO (LocalBusiness + FAQPage). */
export function buildJsonLd(m: SiteModel, url: string) {
  const b = m.business;
  const local: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": m.schemaType,
    name: b.name,
    description: m.seo.description,
    url,
    image: m.hero.image,
    ...(b.phone ? { telephone: b.phone } : {}),
    ...(b.email ? { email: b.email } : {}),
    ...(b.fullAddress
      ? {
          address: {
            "@type": "PostalAddress",
            streetAddress: b.street,
            addressLocality: b.city,
            addressRegion: b.region,
            postalCode: b.postcode,
            addressCountry: b.country,
          },
        }
      : {}),
    sameAs: [b.facebook, b.instagram].filter((s) => /^https?:\/\//.test(s)),
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: m.services.title,
      itemListElement: m.services.items.map((s) => ({
        "@type": "Offer",
        itemOffered: { "@type": "Service", name: s.title, description: s.description },
      })),
    },
  };
  const faq = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: m.faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
  return [local, faq];
}

const safeJson = (v: unknown) => JSON.stringify(v).replace(/</g, "\\u003c");

function customFontCss(m: SiteModel): string {
  const name = (m.theme.customFontName || "").replace(/['"\\]/g, "").trim();
  const data = m.theme.customFontData || "";
  if (!name || !data) return "";
  const isData = data.startsWith("data:font/");
  const isAsset = data.startsWith("assets/fonts/");
  if (!isData && !isAsset) return "";
  const fmt = (isData ? data : data.toLowerCase()).includes("woff2") ? "woff2"
    : (isData ? data : data.toLowerCase()).includes(".woff") || (isData && (data.startsWith("data:font/woff;") || data.startsWith("data:font/woff;base64"))) ? "woff"
    : (isData ? data : data.toLowerCase()).includes("otf") ? "opentype" : "truetype";
  return `@font-face{font-family:'${name}';src:url('${data}') format('${fmt}');font-display:swap;}`;
}

export default function Site({
  model: m,
  status,
  url,
  agency,
  renderMode = "web",
  showDemoBar = true,
}: {
  model: SiteModel;
  status: "demo" | "published" | "live" | "archived";
  url: string;
  agency: { name: string; email: string; website?: string };
  renderMode?: "web" | "export";
  showDemoBar?: boolean;
}) {
  const style = { ...themeStyle(m.theme), colorScheme: isDark(m.theme.bg) ? "dark" : "light" } as CSSProperties;
  const exportMode = renderMode === "export";
  return (
    <div className={`s-root s-layout-${m.layout}`} style={style}>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link rel="preconnect" href="https://images.pexels.com" crossOrigin="anonymous" />
      {fontsHref(m.theme) ? <link rel="stylesheet" href={fontsHref(m.theme)} /> : null}
      {customFontCss(m) ? <style dangerouslySetInnerHTML={{ __html: customFontCss(m) }} /> : null}
      <a className="s-skip" href="#main">Skip to content</a>
      {showDemoBar && status === "demo" && <DemoBar m={m} agency={agency} exportMode={exportMode} />}
      <Header m={m} />
      <main id="main">
        <Hero m={m} exportMode={exportMode} />
        <TrustStrip m={m} />
        <Services m={m} />
        <About m={m} exportMode={exportMode} />
        <Gallery m={m} exportMode={exportMode} />
        <Testimonials m={m} />
        <Faqs m={m} />
        <ModulesBand m={m} exportMode={exportMode} />
        <CtaBand m={m} />
        <Contact m={m} exportMode={exportMode} />
      </main>
      <Footer m={m} agency={agency} />
      <StickyBar m={m} />
      {buildJsonLd(m, url).map((ld, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJson(ld) }} />
      ))}
      {exportMode && (
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){document.querySelectorAll('.s-mobile-details a[href]').forEach(function(a){a.addEventListener('click',function(){var d=a.closest('details'); if(d) d.open=false;});});})();`,
          }}
        />
      )}
    </div>
  );
}
