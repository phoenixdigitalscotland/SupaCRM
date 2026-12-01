import Link from "next/link";
import { listCustomizationRequests } from "@/modules/customizations/service";
import { PageHeader, Card } from "@/components/ui";

export default async function RequestsPage() {
  const requests = await listCustomizationRequests();
  return (
    <>
      <PageHeader title="Customization requests" description="Branding and feature requests submitted from demo sites." />
      <Card>
        {requests.length === 0 ? (
          <p className="text-sm text-slate-500">No requests yet.</p>
        ) : (
          <div className="space-y-4">
            {requests.map((r) => (
              <div key={r.id} className="rounded-lg border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <Link href={`/requests/${r.id}`} className="font-medium text-slate-900 underline">{r.business?.name ?? r.demo?.slug ?? `Request #${r.id}`}</Link>
                    <div className="text-xs text-slate-500">{new Date(r.createdAt).toLocaleString()}</div>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">{r.status}</span>
                </div>
                <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                  {r.logoUrl && <div><span className="font-medium">Logo:</span> {r.logoUrl.startsWith("data:") ? "uploaded" : r.logoUrl}</div>}
                  {r.primaryColor && <div><span className="font-medium">Primary:</span> {r.primaryColor}</div>}
                  {r.accentColor && <div><span className="font-medium">Accent:</span> {r.accentColor}</div>}
                  {r.headingFont && <div><span className="font-medium">Heading font:</span> {r.headingFont}</div>}
                  {r.bodyFont && <div><span className="font-medium">Body font:</span> {r.bodyFont}</div>}
                  {r.features?.length ? <div className="sm:col-span-2"><span className="font-medium">Features:</span> {r.features.join(", ")}</div> : null}
                  {r.extraRequest && <div className="sm:col-span-2"><span className="font-medium">Extra:</span> {r.extraRequest}</div>}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}