"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { SiteModules, SiteModulesPatch } from "@/templates/types";
import { addonPriceGbp, formatGbp, MODULE_CATALOGUE } from "@/templates/modules";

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

function fontCssName(name: string): string {
  return name.replace(/['"\\]/g, "").trim();
}

export default function CustomizeDialog({ slug, siteId, initialModules, token }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [logoUrl, setLogoUrl] = useState("");
  const [primaryColor, setPrimaryColor] = useState("");
  const [accentColor, setAccentColor] = useState("");
  const [headingFont, setHeadingFont] = useState("");
  const [bodyFont, setBodyFont] = useState("");
  const [customFontName, setCustomFontName] = useState("");
  const [customFontData, setCustomFontData] = useState("");
  const [customFontLicense, setCustomFontLicense] = useState(false);
  const [extraRequest, setExtraRequest] = useState("");
  const [status, setStatus] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [modules, setModules] = useState<SiteModules>(initialModules);
  const [moduleStatus, setModuleStatus] = useState("");
  const [savingModules, setSavingModules] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const fontRef = useRef<HTMLInputElement>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pendingPatch = useRef<SiteModulesPatch>({ selections: [] });
  const lastSaved = useRef(JSON.stringify(initialModules));

  const moduleDefs = useMemo(() => MODULE_CATALOGUE.filter((m) => !m.hidden), []);

  useEffect(() => {
    const handler = () => setOpen(true);
    window.addEventListener("open-customize-dialog", handler as EventListener);
    return () => window.removeEventListener("open-customize-dialog", handler as EventListener);
  }, []);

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

  function handleFontFile(file: File | null) {
    if (!file) return;
    const ok = /\.(woff2?|ttf|otf)$/i.test(file.name);
    if (!ok) {
      setStatus("Custom font must be a .woff2, .woff, .ttf, or .otf file.");
      return;
    }
    if (file.size > 1024 * 1024) {
      setStatus("Custom font must be under 1MB.");
      return;
    }
    const name = file.name.replace(/\.(woff2?|ttf|otf)$/i, "").replace(/[-_]+/g, " ").trim() || "Custom Font";
    const reader = new FileReader();
    reader.onload = () => {
      setCustomFontName(name);
      setCustomFontData(String(reader.result || ""));
      setStatus("");
    };
    reader.readAsDataURL(file);
  }

  const resolvedHeadingFont = headingFont === "__custom__" ? customFontName : headingFont;
  const resolvedBodyFont = bodyFont === "__custom__" ? customFontName : bodyFont;

  // Live preview for branding
  useEffect(() => {
    const root = document.querySelector(".s-root") as HTMLElement | null;
    if (!root) return;
    if (primaryColor) root.style.setProperty("--s-primary", primaryColor);
    if (accentColor) root.style.setProperty("--s-accent", accentColor);
    if (resolvedHeadingFont) root.style.setProperty("--s-heading", `"${fontCssName(resolvedHeadingFont)}", ui-sans-serif, system-ui, sans-serif`);
    if (resolvedBodyFont) root.style.setProperty("--s-body", `"${fontCssName(resolvedBodyFont)}", ui-sans-serif, system-ui, sans-serif`);

    const mark = root.querySelector(".s-logo-mark") as HTMLElement | null;
    if (mark) {
      if (logoUrl) {
        mark.innerHTML = `<img src="${logoUrl}" alt="logo" style="height:1.4em;width:auto;object-fit:contain;display:block;" />`;
        mark.style.background = "transparent";
      } else {
        mark.textContent = (mark.dataset.letter || mark.textContent || "").charAt(0).toUpperCase();
      }
    }
  }, [primaryColor, accentColor, resolvedHeadingFont, resolvedBodyFont, logoUrl]);

  useEffect(() => {
    const googleFonts = [resolvedHeadingFont, resolvedBodyFont].filter((f) => f && FONTS.includes(f));
    const id = "customize-fonts";
    let link = document.getElementById(id) as HTMLLinkElement | null;
    if (!googleFonts.length) {
      if (link) link.remove();
      return;
    }
    if (!link) {
      link = document.createElement("link");
      link.id = id;
      link.rel = "stylesheet";
      document.head.appendChild(link);
    }
    const fam = (name: string) => `family=${name.replace(/ /g, "+")}:wght@400;500;600;700`;
    const parts = [...new Set(googleFonts)].map(fam);
    link.href = `https://fonts.googleapis.com/css2?${parts.join("&")}&display=swap`;
  }, [resolvedHeadingFont, resolvedBodyFont]);

  useEffect(() => {
    if (!customFontData || !customFontName) return;
    const id = "customize-custom-font";
    let style = document.getElementById(id) as HTMLStyleElement | null;
    if (!style) {
      style = document.createElement("style");
      style.id = id;
      document.head.appendChild(style);
    }
    const safe = fontCssName(customFontName);
    const fmt = customFontData.startsWith("data:font/woff2") ? "woff2" : customFontData.startsWith("data:font/woff") ? "woff" : customFontData.startsWith("data:font/otf") || customFontData.includes("opentype") ? "opentype" : "truetype";
    style.textContent = `@font-face{font-family:'${safe}';src:url('${customFontData}') format('${fmt}');font-display:swap;}`;
  }, [customFontData, customFontName]);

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
              options: patch.options ? { ...s.options, ...(patch.options as any) } : s.options,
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

  async function saveThemeToSite(): Promise<boolean> {
    const theme: Record<string, string> = {};
    if (primaryColor) theme.primary = primaryColor;
    if (accentColor) theme.accent = accentColor;
    if (resolvedHeadingFont) theme.headingFont = resolvedHeadingFont;
    if (resolvedBodyFont) theme.bodyFont = resolvedBodyFont;
    const usesCustom = headingFont === "__custom__" || bodyFont === "__custom__";
    if (usesCustom) {
      if (!customFontData || !customFontName || !customFontLicense) return false;
      theme.customFontName = customFontName;
      theme.customFontData = customFontData;
    }
    if (Object.keys(theme).length === 0) return true;
    try {
      const res = await fetch("/api/site-theme", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId, slug, token, theme }),
      });
      const data = await res.json();
      return Boolean(res.ok && data.ok);
    } catch {
      return false;
    }
  }

  async function submitRequest(mode: "request" | "ready_for_content") {
    const usesCustom = headingFont === "__custom__" || bodyFont === "__custom__";
    if (usesCustom) {
      if (!customFontData || !customFontName) {
        setStatus("Please upload a custom font file, or choose a standard font.");
        return;
      }
      if (!customFontLicense) {
        setStatus("Please confirm you have the required font license before submitting.");
        return;
      }
    }
    setSubmitting(true);
    setStatus("");
    try {
      const themeSaved = await saveThemeToSite();
      if (!themeSaved) {
        setStatus("Could not save theme/font changes. Please check the font license checkbox and try again.");
        setSubmitting(false);
        return;
      }
      const selectedModules = modules.selections.filter((s) => s.enabled).map((s) => s.id);
      const finalExtra = mode === "ready_for_content"
        ? `${extraRequest.trim() ? extraRequest.trim() + "\n\n" : ""}[Client action] I’m happy with the design and ready to move onto content customisation.`
        : extraRequest;
      const res = await fetch("/api/customize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          logoUrl,
          primaryColor,
          accentColor,
          headingFont: resolvedHeadingFont,
          bodyFont: resolvedBodyFont,
          customFontName: usesCustom ? customFontName : "",
          customFontData: usesCustom ? customFontData : "",
          customFontLicenseConfirmed: usesCustom ? customFontLicense : false,
          features: selectedModules,
          extraRequest: finalExtra,
          readyForContent: mode === "ready_for_content",
          website_hp: "",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setStatus(data.message || "Failed to submit.");
        return;
      }
      setStatus(mode === "ready_for_content"
        ? "Thanks — we’ve been notified you’re ready for content customisation."
        : "Request saved. We'll review and implement your branding/content changes.");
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
        className="s-customize-launch"
        aria-label="Customize this website"
      >
        <span className="s-customize-launch-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
        </span>
        <span className="s-customize-launch-text">
          <strong>Customise this website</strong>
          <small>Colours, logo, fonts & add-ons</small>
        </span>
      </button>

      {open && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">Customize your website</h2>
                <p className="mt-1 text-sm text-slate-500">Make it yours, then send your request or move to content customisation.</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="rounded-md border border-slate-200 px-3 py-2 text-slate-500 hover:bg-slate-50 hover:text-slate-700">Close</button>
            </div>

            <div className="space-y-6">
              <section className="space-y-4">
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
                      <option value="__custom__">Custom font (upload)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700">Body font</label>
                    <select value={bodyFont} onChange={(e) => setBodyFont(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
                      <option value="">Default</option>
                      {FONTS.map((f) => <option key={f} value={f}>{f}</option>)}
                      <option value="__custom__">Custom font (upload)</option>
                    </select>
                  </div>
                </div>

                {(headingFont === "__custom__" || bodyFont === "__custom__") && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
                    <label className="block text-sm font-medium text-slate-800">Custom font file</label>
                    <p className="mt-1 text-xs text-slate-600">Upload a .woff2, .woff, .ttf, or .otf file (max 1MB). The font will be previewed on this demo and included in the export when used.</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <input ref={fontRef} type="file" accept=".woff2,.woff,.ttf,.otf,font/woff2,font/woff,font/ttf,font/otf" className="hidden" onChange={(e) => handleFontFile(e.target.files?.[0] ?? null)} />
                      <button type="button" onClick={() => fontRef.current?.click()} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-50">Upload font</button>
                      {customFontName && <span className="text-sm text-slate-700">Selected: <strong>{customFontName}</strong></span>}
                    </div>
                    <label className="mt-3 flex items-start gap-2 text-sm text-slate-700">
                      <input type="checkbox" checked={customFontLicense} onChange={(e) => setCustomFontLicense(e.target.checked)} className="mt-0.5" />
                      <span>I confirm that I have the required license to use this font for the required purposes.</span>
                    </label>
                  </div>
                )}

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
              </section>

              <section className="space-y-3 border-t border-slate-200 pt-5">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Add-on sections (autosave)</h3>
                  <p className="text-xs text-slate-500">Module toggles and options save automatically and update the demo preview.</p>
                </div>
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
                            <span>{def.label} <span className="ml-1 text-xs font-semibold text-emerald-700">+{formatGbp(addonPriceGbp(def.id))}</span></span>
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

              {status && <p className="text-sm text-indigo-700">{status}</p>}

              <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => submitRequest("request")}
                  disabled={submitting}
                  className="rounded-md bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
                >
                  {submitting ? "Sending…" : "Submit request"}
                </button>
                <button
                  type="button"
                  onClick={() => submitRequest("ready_for_content")}
                  disabled={submitting}
                  className="rounded-md bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
                >
                  {submitting ? "Sending…" : "I’m happy — move to content customisation"}
                </button>
                <button type="button" onClick={() => setOpen(false)} className="rounded-md border border-slate-300 px-4 py-2.5 text-sm hover:bg-slate-50">
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
