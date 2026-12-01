import Link from "next/link";
import { db } from "@/db";
import { businesses, demoSites } from "@/db/schema";
import { eq } from "drizzle-orm";
import { PageHeader, Card } from "@/components/ui";

export default async function ExportPage() {
  const rows = await db
    .select({ slug: demoSites.slug, status: demoSites.status, businessName: businesses.name, businessId: businesses.id })
    .from(demoSites)
    .innerJoin(businesses, eq(businesses.id, demoSites.businessId))
    .orderBy(businesses.name);

  return (
    <>
      <PageHeader title="Export sites" description="Download a finalized site as a ZIP for your PHP server." />
      <Card>
        {rows.length === 0 ? (
          <p className="text-sm text-slate-500">No sites yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {rows.map((r) => (
              <li key={r.slug} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <div className="font-medium text-slate-900">{r.businessName}</div>
                  <div className="text-xs text-slate-500">{r.slug} · {r.status}</div>
                </div>
                <div className="flex gap-2">
                  <a href={`/api/export/${r.slug}?bundleImages=1`} className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500">
                    Download ZIP (bundled images)
                  </a>
                  <a href={`/api/export/${r.slug}`} className="rounded-md border border-slate-300 px-3 py-1.5 text-xs hover:bg-slate-50">
                    Download ZIP (remote images)
                  </a>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}