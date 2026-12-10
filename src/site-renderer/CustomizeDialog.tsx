"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { SiteModules, SiteModulesPatch } from "@/templates/types";
import { MODULE_CATALOGUE } from "@/templates/modules";

const CORE_FEATURES = [
  { id: "contact-form", label: "Contact form (core)" },
  { id: "gallery", label: "Photo gallery (core)" },
  { id: "testimonials", label: "Testimonials (core)" },
  { id: "faq", label: "FAQ section (core)" },
];

const FONTS = [
  "Inter",
  "Roboto",
  "Open Sans",
  "Lato",
  "Montserrat",
  "Poppins",
  "Playfair Display",
  "Lora",
  "Merriweather",
  "Oswald",
];

type Props = {
  slug: string;
  siteId: number;
  initialModules: SiteModules;
  token: string;
};

function csvLabel(key: string): string {
  return key.toLowerCase().includes("price") ? " (key:value, comma separated)" : " (comma separated)";
}

export default function CustomizeDialog({ slug, siteId, initialModules, token }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [logoUrl, setLogoUrl] = useState("");
  const [primaryColor, setPrimaryColor] = useState("");
  const [accentColor, setAccentColor] = useState("");
  const [headingFont, setHeadingFont] = useState("");
  const [bodyFont, setBodyFont] = useState("");
  const [coreFeatures, setCoreFeatures] = useState<string[]>([]);
  const [extraRequest, setExtraRequest] = useState("");
  const [status, setStatus] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [modules, setModules] = useState<SiteModules>(initialModules);
  const [moduleStatus, setModuleStatus] = useState("");
  const [savingModules, setSavingModules] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pendingPatch = useRef<SiteModulesPatch>({ selections: [] });
  const lastSaved = useRef(JSON.stringify(initialModules));

  const moduleDefs = useMemo(() => MODULE_CATALOGUE.filter((m) => !m.hidden), []);

  function handleFile(file: File | null) {
    if (!file) return;
    if (file.size > 500 * 1024) {
      setStatus("Logo must be under 500KB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setLogoUrl(String(reader.result || ""));
    reader.readAsDataURL(file);
  }

  // Live preview for branding
  useEffect(() => {
    const root = document.querySelector(".s-root") as HTMLElement | null;
    if (!root) return;
    if (primaryColor) root.style.setProperty("--s-primary", primaryColor);
    if (accentColor) root.style.setProperty("--s-accent", accentColor);
    if (headingFont) root.style.setProperty("--s-heading", `"${headingFont}", ui-sans-serif, system-ui, sans-serif`);
    if (bodyFont) root.style.setProperty("--s-body", `"${bodyFont}", ui-sans-serif, system-ui, sans-serif`);

    const mark = root.querySelector(".s-logo-mark") as HTMLElement | null;
    if (mark) {
      if (logoUrl) {
        mark.innerHTML = `<img src="${logoUrl}" alt="logo" style="height:1.4em;width:auto;object-fit:contain;display:block;" />`;
        mark.style.background = "transparent";
      } else {
        mark.textContent = (mark.dataset.letter || mark.textContent || "").charAt(0).toUpperCase();
      }
    }
  }, [primaryColor, accentColor, headingFont, bodyFont, logoUrl]);

  useEffect(() => {
    const fonts = [headingFont, bodyFont].filter(Boolean);
    if (!fonts.length) return;
    const id = "customize-fonts";
    let link = document.getElementById(id) as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement("link");
      link.id = id;
      link.rel = "stylesheet";
      document.head.appendChild(link);
    }
    const fam = (name: string) => `family=${name.replace(/ /g, "+")}:wght@400;500;600;700`;
    const parts = [...new Set(fonts)].map(fam);
    link.href = `https://fonts.googleapis.com/css2?${parts.join("&")}&display=swap`;
  }, [headingFont, bodyFont]);

  function toggleCoreFeature(id: string) {
    setCoreFeatures((prev) => (prev.includes(id) ? prev.filter((f) => f !== id) : [...prev, id]));
  }

  function mergeModulePatches(a: SiteModulesPatch, b: SiteModulesPatch): SiteModulesPatch {
    const byId = new Map<string, NonNullable<SiteModulesPatch["selections"]>[number]>();
    for (const selection of [...(a.selections ?? []), ...(b.selections ?? [])]) {
      const existing = byId.get(selection.id) ?? { id: selection.id };
      byId.set(selection.id, {
        ...existing,
        ...selection,
        options: selection.options ? { ...(existing.options ?? {}), ...selection.options } : existing.options,
      });
    }
    return { selections: [...byId.values()] };
  }

  function queueModuleSave(patch: SiteModulesPatch, nextModules: SiteModules) {
    pendingPatch.current = mergeModulePatches(pendingPatch.current, patch);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    setModuleStatus("Saving...");
    saveTimer.current = setTimeout(async () => {
      const payload = pendingPatch.current;
      pendingPatch.current = { selections: [] };
      setSavingModules(true);
      try {
        const res = await fetch("/api/site-modules", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ siteId, slug, token, modules: payload }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          setModuleStatus(data.message || "Could not save modules.");
          return;
        }
        lastSaved.current = JSON.stringify(nextModules);
        setModuleStatus("Saved.");
        router.refresh();
      } catch {
        setModuleStatus("Network error saving modules.");
      } finally {
        setSavingModules(false);
      }
    }, 700);
  }

  function updateModule(id: string, patch: Partial<{ enabled: boolean; order: number; options: Record<string, unknown> }>) {
    setModules((prev) => {
      const nextSelections = prev.selections.map((s) =>
        s.id === id
          ? {
              ...s,
              ...patch,
              options: patch.options ? { ...s.options, ...patch.options as any } : s.options,
            }
          : s,
      );
      const next = { selections: nextSelections };
      const serialized = JSON.stringify(next);
      if (serialized !== lastSaved.current) {
        queueModuleSave({ selections: [{ id: id as any, ...patch }] as any }, next);
      }
      return next;
    });
  }

  async function submitRequest() {
    setSubmitting(true);
    setStatus("");
    try {
      const selectedModules = modules.selections.filter((s) => s.enabled).map((s) => s.id);
      const res = await fetch("/api/customize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          logoUrl,
          primaryColor,
          accentColor,
          headingFont,
          bodyFont,
          features: [...coreFeatures, ...selectedModules],
          extraRequest,
          website_hp: "",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setStatus(data.message || "Failed to submit.");
        return;
      }
      setStatus("Request saved. We'll review and implement your branding/content changes.");
    } catch {
      setStatus("Network error.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-4 right-4 z-50 rounded-full bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-lg hover:bg-indigo-500"
      >
        Customize this site
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-auto rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Customize your website</h2>
              <button type="button" onClick={() => setOpen(false)} className="text-slate-500 hover:text-slate-700">✕</button>
            </div>

            <div className="space-y-6">
              <section className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">Add-on modules (autosave)</h3>
                <p className="text-xs text-slate-500">Module toggles and options save automatically and update the demo preview.</p>
                {moduleStatus && <p className="text-xs text-indigo-600">{savingModules ? "Saving..." : moduleStatus}</p>}
                <div className="space-y-3">
                  {modules.selections
                    .slice()
                    .sort((a, b) => a.order - b.order)
                    .map((selection) => {
                      const def = moduleDefs.find((m) => m.id === selection.id);
                      if (!def) return null;
                      return (
                        <div key={selection.id} className="rounded-lg border border-slate-200 p-3">
                          <label className="flex items-center gap-2 text-sm font-medium">
                            <input
                              type="checkbox"
                              checked={selection.enabled}
                              onChange={(e) => updateModule(selection.id, { enabled: e.target.checked })}
                            />
                            <span>{def.icon} {def.label}</span>
                          </label>
                          <p className="mt-1 text-xs text-slate-500">{def.description}</p>
                          {selection.enabled && (
                            <div className="mt-3 grid gap-2 sm:grid-cols-2">
                              {def.options.map((opt) => {
                                const value = selection.options[opt.key] ?? opt.default;
                                if (opt.type === "boolean") {
                                  return (
                                    <label key={opt.key} className="flex items-center gap-2 text-xs">
                                      <input
                                        type="checkbox"
                                        checked={Boolean(value)}
                                        onChange={(e) => updateModule(selection.id, { options: { [opt.key]: e.target.checked } })}
                                      />
                                      {opt.label}
                                    </label>
                                  );
                                }
                                if (opt.type === "select") {
                                  return (
                                    <label key={opt.key} className="block text-xs">
                                      <span className="mb-1 block text-slate-600">{opt.label}</span>
                                      <select
                                        value={String(value)}
                                        onChange={(e) => updateModule(selection.id, { options: { [opt.key]: e.target.value } })}
                                        className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                                      >
                                        {(opt.choices ?? []).map((c) => <option key={c} value={c}>{c}</option>)}
                                      </select>
                                    </label>
                                  );
                                }
                                if (opt.type === "number") {
                                  return (
                                    <label key={opt.key} className="block text-xs">
                                      <span className="mb-1 block text-slate-600">{opt.label}</span>
                                      <input
                                        type="number"
                                        value={Number(value)}
                                        min={opt.min}
                                        max={opt.max}
                                        onChange={(e) => updateModule(selection.id, { options: { [opt.key]: Number(e.target.value) } })}
                                        className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                                      />
                                    </label>
                                  );
                                }
                                const isLong = opt.type === "textarea" || opt.type === "csv";
                                const LabelTag = isLong ? "textarea" : "input";
                                return (
                                  <label key={opt.key} className={`block text-xs ${isLong ? "sm:col-span-2" : ""}`}>
                                    <span className="mb-1 block text-slate-600">{opt.label}{opt.type === "csv" ? csvLabel(opt.key) : ""}</span>
                                    <LabelTag
                                      {...(!isLong ? { type: "text" } : { rows: 2 })}
                                      value={String(value)}
                                      maxLength={opt.maxLength}
                                      onChange={(e: any) => updateModule(selection.id, { options: { [opt.key]: e.target.value } })}
                                      className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                                    />
                                  </label>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              </section>

              <section className="space-y-4 border-t border-slate-200 pt-4">
                <h3 className="text-sm font-semibold text-slate-900">Branding / request (submit for review)</h3>
                <div>
                  <label className="block text-sm font-medium text-slate-700">Logo</label>
                  <div className="mt-1 flex gap-2">
                    <input
                      type="url"
                      value={logoUrl.startsWith("data:") ? "" : logoUrl}
                      onChange={(e) => setLogoUrl(e.target.value)}
                      placeholder="https://.../logo.png"
                      className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
                    />
                    <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleFile(e.target.files?.[0] ?? null)} />
                    <button type="button" onClick={() => fileRef.current?.click()} className="rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50">Upload</button>
                  </div>
                  {logoUrl && <img src={logoUrl} alt="logo preview" className="mt-2 h-10 w-auto object-contain" />}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-sm font-medium text-slate-700">Primary color</label>
                    <input type="color" value={primaryColor || "#4f46e5"} onChange={(e) => setPrimaryColor(e.target.value)} className="mt-1 h-10 w-full cursor-pointer rounded-md border border-slate-300" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700">Accent color</label>
                    <input type="color" value={accentColor || "#06b6d4"} onChange={(e) => setAccentColor(e.target.value)} className="mt-1 h-10 w-full cursor-pointer rounded-md border border-slate-300" />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-sm font-medium text-slate-700">Heading font</label>
                    <select value={headingFont} onChange={(e) => setHeadingFont(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
                      <option value="">Default</option>
                      {FONTS.map((f) => <option key={f} value={f}>{f}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700">Body font</label>
                    <select value={bodyFont} onChange={(e) => setBodyFont(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
                      <option value="">Default</option>
                      {FONTS.map((f) => <option key={f} value={f}>{f}</option>)}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700">Core section requests</label>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {CORE_FEATURES.map((f) => (
                      <label key={f.id} className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={coreFeatures.includes(f.id)} onChange={() => toggleCoreFeature(f.id)} />
                        {f.label}
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700">Anything else you&apos;d like?</label>
                  <textarea
                    value={extraRequest}
                    onChange={(e) => setExtraRequest(e.target.value)}
                    rows={4}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                    placeholder="Describe any custom features or changes..."
                  />
                </div>

                {status && <p className="text-sm text-indigo-600">{status}</p>}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={submitRequest}
                    disabled={submitting}
                    className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
                  >
                    {submitting ? "Sending…" : "Submit request"}
                  </button>
                  <button type="button" onClick={() => setOpen(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50">
                    Close
                  </button>
                </div>
              </section>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
