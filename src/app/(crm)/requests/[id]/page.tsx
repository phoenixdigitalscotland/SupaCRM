import { notFound } from "next/navigation";
import { getCustomizationRequest } from "@/modules/customizations/service";
import { PageHeader, Card } from "@/components/ui";
import { applyCustomizationAction, setCustomizationStatusAction, toggleFeatureDoneAction } from "@/modules/customizations/actions";
import Link from "next/link";

export default async function RequestDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const requestId = Number(id);
  if (!Number.isInteger(requestId)) notFound();
  const req = await getCustomizationRequest(requestId);
  if (!req) notFound();

  return (
    <>
      <PageHeader title={`Customization request #${req.id}`} description={req.business?.name ?? req.demo?.slug ?? ""} />
      <div className="mb-4">
        <Link href="/requests" className="text-sm text-indigo-600 underline">← Back to requests</Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Request details">
          <div className="space-y-2 text-sm">
            <div><span className="font-medium">Status:</span> {req.status}</div>
            <div><span className="font-medium">Demo:</span> {req.demo?.slug}</div>
            <div><span className="font-medium">Business:</span> {req.business?.name}</div>
            {req.logoUrl && <div><span className="font-medium">Logo:</span> {req.logoUrl.startsWith("data:") ? "uploaded" : req.logoUrl}</div>}
            {req.primaryColor && <div><span className="font-medium">Primary color:</span> {req.primaryColor}</div>}
            {req.accentColor && <div><span className="font-medium">Accent color:</span> {req.accentColor}</div>}
            {req.headingFont && <div><span className="font-medium">Heading font:</span> {req.headingFont}</div>}
            {req.bodyFont && <div><span className="font-medium">Body font:</span> {req.bodyFont}</div>}
            {req.features?.length ? <div><span className="font-medium">Features:</span> {req.features.join(", ")}</div> : null}
            {req.extraRequest && <div><span className="font-medium">Extra:</span> {req.extraRequest}</div>}
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {(["pending", "in_progress", "done"] as const).map((s) => (
              <form key={s} action={async () => { "use server"; await setCustomizationStatusAction(req.id, s); }}>
                <button type="submit" className="rounded-md border border-slate-300 px-3 py-1 text-xs hover:bg-slate-50">
                  Mark {s}
                </button>
              </form>
            ))}
          </div>
        </Card>

        <Card title="Feature checklist">
          {req.features?.length ? (
            <ul className="space-y-2">
              {req.features.map((f) => (
                <li key={f} className="flex items-center justify-between">
                  <span className="text-sm">{f}</span>
                  <form action={async () => { "use server"; await toggleFeatureDoneAction(req.id, f, !(req.featuresDone ?? []).includes(f)); }}>
                    <button type="submit" className="text-xs text-indigo-600 underline">
                      {(req.featuresDone ?? []).includes(f) ? "Done ✓" : "Mark done"}
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">No features requested.</p>
          )}
        </Card>
      </div>

      <div className="mt-6">
        <Card title="Apply to site (review & edit)">
          <form action={async (fd: FormData) => {
            "use server";
            await applyCustomizationAction(req.id, {
              logoUrl: String(fd.get("logoUrl") ?? ""),
              primaryColor: String(fd.get("primaryColor") ?? ""),
              accentColor: String(fd.get("accentColor") ?? ""),
              headingFont: String(fd.get("headingFont") ?? ""),
              bodyFont: String(fd.get("bodyFont") ?? ""),
            });
          }} className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">Logo URL</span>
              <input name="logoUrl" defaultValue={req.logoUrl} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">Primary color</span>
              <input name="primaryColor" type="text" defaultValue={req.primaryColor} placeholder="#4f46e5" className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">Accent color</span>
              <input name="accentColor" type="text" defaultValue={req.accentColor} placeholder="#06b6d4" className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">Heading font</span>
              <input name="headingFont" defaultValue={req.headingFont} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">Body font</span>
              <input name="bodyFont" defaultValue={req.bodyFont} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </label>
            <div className="sm:col-span-2">
              <button type="submit" className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500">
                Apply to site
              </button>
            </div>
          </form>
        </Card>
      </div>
    </>
  );
}