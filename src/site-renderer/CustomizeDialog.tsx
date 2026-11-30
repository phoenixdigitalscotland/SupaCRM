"use client";

import { useEffect, useRef, useState } from "react";

const FEATURES = [
  { id: "booking", label: "Booking system" },
  { id: "payments", label: "Payments / checkout" },
  { id: "quote-generator", label: "Dynamic quote generator" },
  { id: "chatbot", label: "Chatbot" },
  { id: "contact-form", label: "Contact form" },
  { id: "gallery", label: "Photo gallery" },
  { id: "testimonials", label: "Testimonials" },
  { id: "faq", label: "FAQ section" },
  { id: "blog", label: "Blog" },
  { id: "newsletter", label: "Newsletter signup" },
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

export default function CustomizeDialog({ slug }: { slug: string }) {
  const [open, setOpen] = useState(false);
  const [logoUrl, setLogoUrl] = useState("");
  const [primaryColor, setPrimaryColor] = useState("");
  const [accentColor, setAccentColor] = useState("");
  const [headingFont, setHeadingFont] = useState("");
  const [bodyFont, setBodyFont] = useState("");
  const [features, setFeatures] = useState<string[]>([]);
  const [extraRequest, setExtraRequest] = useState("");
  const [status, setStatus] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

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

  // Live preview
  useEffect(() => {
    const root = document.querySelector(".s-root") as HTMLElement | null;
    if (!root) return;
    if (primaryColor) root.style.setProperty("--s-primary", primaryColor);
    if (accentColor) root.style.setProperty("--s-accent", accentColor);
    if (headingFont) root.style.setProperty("--s-heading", `"${headingFont}", ui-sans-serif, system-ui, sans-serif`);
    if (bodyFont) root.style.setProperty("--s-body", `"${bodyFont}", ui-sans-serif, system-ui, sans-serif`);

    // Logo preview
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

  // Load Google Fonts for selected fonts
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

  function toggleFeature(id: string) {
    setFeatures((prev) => (prev.includes(id) ? prev.filter((f) => f !== id) : [...prev, id]));
  }

  async function submit() {
    setSubmitting(true);
    setStatus("");
    try {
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
          features,
          extraRequest,
          website_hp: "",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setStatus(data.message || "Failed to submit.");
        return;
      }
      setStatus("Request saved. We'll review and implement your changes.");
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
          <div className="max-h-[90vh] w-full max-w-2xl overflow-auto rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Customize your website</h2>
              <button type="button" onClick={() => setOpen(false)} className="text-slate-500 hover:text-slate-700">✕</button>
            </div>

            <div className="space-y-4">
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
                  <button type="button" onClick={() => fileRef.current?.click()} className="rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50">
                    Upload
                  </button>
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
                <label className="block text-sm font-medium text-slate-700">Add functionality</label>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {FEATURES.map((f) => (
                    <label key={f.id} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={features.includes(f.id)} onChange={() => toggleFeature(f.id)} />
                      {f.label}
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">Anything else you'd like?</label>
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
                  onClick={submit}
                  disabled={submitting}
                  className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
                >
                  {submitting ? "Sending…" : "Submit request"}
                </button>
                <button type="button" onClick={() => setOpen(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50">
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