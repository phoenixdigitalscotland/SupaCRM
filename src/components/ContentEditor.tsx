"use client";

import { useEffect, useRef, useState } from "react";
import type { SiteContentPatch, SiteModel } from "@/templates/types";
import { saveContentPatchAction } from "@/modules/demos/actions";
import { btn, Field, inputCls } from "./ui";

const FONTS = ["Inter", "Roboto", "Open Sans", "Lato", "Montserrat", "Poppins", "Playfair Display", "Lora", "Merriweather", "Oswald"];

function safeJson(v: unknown): string {
  try { return JSON.stringify(v ?? {}, null, 2); } catch { return ""; }
}

function parseJson(s: string): unknown {
  try { return JSON.parse(s); } catch { return undefined; }
}

export default function ContentEditor({
  siteId,
  model,
  initialPatch,
}: {
  siteId: number;
  model: SiteModel;
  initialPatch: SiteContentPatch | null;
}) {
  const [patch, setPatch] = useState<SiteContentPatch>(initialPatch ?? {});
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [error, setError] = useState("");

  // JSON textarea states
  const [servicesText, setServicesText] = useState(safeJson(initialPatch?.services ?? model.services));
  const [aboutText, setAboutText] = useState(safeJson(initialPatch?.about ?? model.about));
  const [galleryText, setGalleryText] = useState(safeJson(initialPatch?.gallery ?? model.gallery));
  const [testimonialsText, setTestimonialsText] = useState(safeJson(initialPatch?.testimonials ?? model.testimonials));
  const [faqsText, setFaqsText] = useState(safeJson(initialPatch?.faqs ?? model.faqs));
  const [trustText, setTrustText] = useState((initialPatch?.trust ?? model.trust).join("\n"));
  const [hoursText, setHoursText] = useState((initialPatch?.hours ?? model.hours).join("\n"));
  const [keywordsText, setKeywordsText] = useState((initialPatch?.seo?.keywords ?? model.seo.keywords).join("\n"));

  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Auto-save
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      setSaving(true);
      setError("");
      const res = await saveContentPatchAction(siteId, patch);
      setSaving(false);
      if (res.ok) setSavedAt(new Date());
      else setError(res.message);
    }, 1000);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [patch, siteId]);

  function setTheme<K extends keyof NonNullable<SiteContentPatch["theme"]>>(k: K, v: string) {
    setPatch((p) => ({ ...p, theme: { ...(p.theme ?? {}), [k]: v } }));
  }
  function setHero<K extends keyof NonNullable<SiteContentPatch["hero"]>>(k: K, v: string) {
    setPatch((p) => ({ ...p, hero: { ...(p.hero ?? {}), [k]: v } }));
  }
  function setCta<K extends keyof NonNullable<SiteContentPatch["cta"]>>(k: K, v: string) {
    setPatch((p) => ({ ...p, cta: { ...(p.cta ?? {}), [k]: v } }));
  }
  function setSeo<K extends keyof NonNullable<SiteContentPatch["seo"]>>(k: K, v: string) {
    setPatch((p) => ({ ...p, seo: { ...(p.seo ?? {}), [k]: v } }));
  }
  function setBusiness<K extends keyof NonNullable<SiteContentPatch["business"]>>(k: K, v: string) {
    setPatch((p) => ({ ...p, business: { ...(p.business ?? {}), [k]: v } }));
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-500">
          {saving ? "Saving…" : savedAt ? `Saved ${savedAt.toLocaleTimeString()}` : "Auto-save enabled"}
          {error && <span className="ml-2 text-red-600">{error}</span>}
        </p>
        <a href={`/sites/${model.business.name ? "" : ""}`} className="text-xs text-indigo-600 underline">View site</a>
      </div>

      <section className="space-y-3 rounded-lg border border-slate-200 p-4">
        <h3 className="font-semibold text-slate-900">Branding</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Primary color">
            <input type="color" value={patch.theme?.primary ?? model.theme.primary} onChange={(e) => setTheme("primary", e.target.value)} className="h-10 w-full cursor-pointer rounded-md border border-slate-300" />
          </Field>
          <Field label="Accent color">
            <input type="color" value={patch.theme?.accent ?? model.theme.accent} onChange={(e) => setTheme("accent", e.target.value)} className="h-10 w-full cursor-pointer rounded-md border border-slate-300" />
          </Field>
          <Field label="Background">
            <input type="color" value={patch.theme?.bg ?? model.theme.bg} onChange={(e) => setTheme("bg", e.target.value)} className="h-10 w-full cursor-pointer rounded-md border border-slate-300" />
          </Field>
          <Field label="Heading font">
            <select value={patch.theme?.headingFont ?? model.theme.headingFont} onChange={(e) => setTheme("headingFont", e.target.value)} className={inputCls}>
              {FONTS.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </Field>
          <Field label="Body font">
            <select value={patch.theme?.bodyFont ?? model.theme.bodyFont} onChange={(e) => setTheme("bodyFont", e.target.value)} className={inputCls}>
              {FONTS.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </Field>
          <Field label="Radius">
            <select value={patch.theme?.radius ?? model.theme.radius} onChange={(e) => setTheme("radius", e.target.value)} className={inputCls}>
              <option value="sm">sm</option><option value="md">md</option><option value="lg">lg</option><option value="xl">xl</option>
            </select>
          </Field>
        </div>
      </section>

      <section className="space-y-3 rounded-lg border border-slate-200 p-4">
        <h3 className="font-semibold text-slate-900">Hero</h3>
        <Field label="Eyebrow"><input value={patch.hero?.eyebrow ?? model.hero.eyebrow} onChange={(e) => setHero("eyebrow", e.target.value)} className={inputCls} /></Field>
        <Field label="Headline"><input value={patch.hero?.headline ?? model.hero.headline} onChange={(e) => setHero("headline", e.target.value)} className={inputCls} /></Field>
        <Field label="Subheadline"><textarea rows={2} value={patch.hero?.subheadline ?? model.hero.subheadline} onChange={(e) => setHero("subheadline", e.target.value)} className={inputCls} /></Field>
        <Field label="Hero image URL"><input value={patch.hero?.image ?? model.hero.image} onChange={(e) => setHero("image", e.target.value)} className={inputCls} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Primary CTA label"><input value={patch.hero?.primaryCta?.label ?? model.hero.primaryCta.label} onChange={(e) => setPatch((p) => ({ ...p, hero: { ...(p.hero ?? {}), primaryCta: { ...(p.hero?.primaryCta ?? model.hero.primaryCta), label: e.target.value } } }))} className={inputCls} /></Field>
          <Field label="Primary CTA href"><input value={patch.hero?.primaryCta?.href ?? model.hero.primaryCta.href} onChange={(e) => setPatch((p) => ({ ...p, hero: { ...(p.hero ?? {}), primaryCta: { ...(p.hero?.primaryCta ?? model.hero.primaryCta), href: e.target.value } } }))} className={inputCls} /></Field>
        </div>
      </section>

      <section className="space-y-3 rounded-lg border border-slate-200 p-4">
        <h3 className="font-semibold text-slate-900">Business info</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name"><input value={patch.business?.name ?? model.business.name} onChange={(e) => setBusiness("name", e.target.value)} className={inputCls} /></Field>

          <Field label="Phone"><input value={patch.business?.phone ?? model.business.phone} onChange={(e) => setBusiness("phone", e.target.value)} className={inputCls} /></Field>
          <Field label="Email"><input value={patch.business?.email ?? model.business.email} onChange={(e) => setBusiness("email", e.target.value)} className={inputCls} /></Field>
          <Field label="Website"><input value={patch.business?.website ?? model.business.website} onChange={(e) => setBusiness("website", e.target.value)} className={inputCls} /></Field>
        </div>

      </section>

      <section className="space-y-3 rounded-lg border border-slate-200 p-4">
        <h3 className="font-semibold text-slate-900">Services (JSON)</h3>
        <textarea rows={8} value={servicesText} onChange={(e) => { setServicesText(e.target.value); const v = parseJson(e.target.value); if (v !== undefined) setPatch((p) => ({ ...p, services: v as any })); }} className={inputCls + " font-mono text-xs"} />
      </section>

      <section className="space-y-3 rounded-lg border border-slate-200 p-4">
        <h3 className="font-semibold text-slate-900">About (JSON)</h3>
        <textarea rows={6} value={aboutText} onChange={(e) => { setAboutText(e.target.value); const v = parseJson(e.target.value); if (v !== undefined) setPatch((p) => ({ ...p, about: v as any })); }} className={inputCls + " font-mono text-xs"} />
      </section>

      <section className="space-y-3 rounded-lg border border-slate-200 p-4">
        <h3 className="font-semibold text-slate-900">Gallery (JSON)</h3>
        <textarea rows={4} value={galleryText} onChange={(e) => { setGalleryText(e.target.value); const v = parseJson(e.target.value); if (v !== undefined) setPatch((p) => ({ ...p, gallery: v as any })); }} className={inputCls + " font-mono text-xs"} />
      </section>

      <section className="space-y-3 rounded-lg border border-slate-200 p-4">
        <h3 className="font-semibold text-slate-900">Testimonials (JSON)</h3>
        <textarea rows={6} value={testimonialsText} onChange={(e) => { setTestimonialsText(e.target.value); const v = parseJson(e.target.value); if (v !== undefined) setPatch((p) => ({ ...p, testimonials: v as any })); }} className={inputCls + " font-mono text-xs"} />
      </section>

      <section className="space-y-3 rounded-lg border border-slate-200 p-4">
        <h3 className="font-semibold text-slate-900">FAQs (JSON)</h3>
        <textarea rows={6} value={faqsText} onChange={(e) => { setFaqsText(e.target.value); const v = parseJson(e.target.value); if (v !== undefined) setPatch((p) => ({ ...p, faqs: v as any })); }} className={inputCls + " font-mono text-xs"} />
      </section>

      <section className="space-y-3 rounded-lg border border-slate-200 p-4">
        <h3 className="font-semibold text-slate-900">CTA</h3>
        <Field label="Title"><input value={patch.cta?.title ?? model.cta.title} onChange={(e) => setCta("title", e.target.value)} className={inputCls} /></Field>
        <Field label="Body"><textarea rows={2} value={patch.cta?.body ?? model.cta.body} onChange={(e) => setCta("body", e.target.value)} className={inputCls} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Button label"><input value={patch.cta?.label ?? model.cta.label} onChange={(e) => setCta("label", e.target.value)} className={inputCls} /></Field>
          <Field label="Button href"><input value={patch.cta?.href ?? model.cta.href} onChange={(e) => setCta("href", e.target.value)} className={inputCls} /></Field>
        </div>
      </section>

      <section className="space-y-3 rounded-lg border border-slate-200 p-4">
        <h3 className="font-semibold text-slate-900">Trust items (one per line)</h3>
        <textarea rows={4} value={trustText} onChange={(e) => { setTrustText(e.target.value); setPatch((p) => ({ ...p, trust: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean) })); }} className={inputCls} />
      </section>

      <section className="space-y-3 rounded-lg border border-slate-200 p-4">
        <h3 className="font-semibold text-slate-900">Opening hours (one per line)</h3>
        <textarea rows={4} value={hoursText} onChange={(e) => { setHoursText(e.target.value); setPatch((p) => ({ ...p, hours: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean) })); }} className={inputCls} />
      </section>

      <section className="space-y-3 rounded-lg border border-slate-200 p-4">
        <h3 className="font-semibold text-slate-900">SEO</h3>
        <Field label="Title"><input value={patch.seo?.title ?? model.seo.title} onChange={(e) => setSeo("title", e.target.value)} className={inputCls} /></Field>
        <Field label="Description"><textarea rows={2} value={patch.seo?.description ?? model.seo.description} onChange={(e) => setSeo("description", e.target.value)} className={inputCls} /></Field>
        <Field label="Keywords (one per line)">
          <textarea rows={3} value={keywordsText} onChange={(e) => { setKeywordsText(e.target.value); setPatch((p) => ({ ...p, seo: { ...(p.seo ?? {}), keywords: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean) } })); }} className={inputCls} />
        </Field>
      </section>
    </div>
  );
}