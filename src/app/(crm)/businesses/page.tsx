import Link from "next/link";
import BusinessTable, { type Row } from "@/components/BusinessTable";
import { btn, inputCls, PageHeader, STATUS_META } from "@/components/ui";
import { BUSINESS_STATUSES } from "@/db/schema";
import { listBusinesses } from "@/modules/businesses/service";
import { buildDemoUrl, getBaseUrl } from "@/modules/demos/service";
import { getSettings } from "@/modules/settings/service";
import { listCategories } from "@/modules/templates/service";

type SP = Promise<{ q?: string; category?: string; status?: string; page?: string }>;

export default async function BusinessesPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const page = Number(sp.page) || 1;
  const [result, cats, settings] = await Promise.all([
    listBusinesses({ q: sp.q?.trim(), category: sp.category, status: sp.status, page }),
    listCategories(),
    getSettings(),
  ]);
  const base = await getBaseUrl(settings);
  const label = (slug: string) => cats.find((c) => c.slug === slug)?.label ?? slug;

  const rows: Row[] = result.items.map((b) => ({
    id: b.id,
    name: b.name,
    city: b.city,
    contactName: b.contactName,
    email: b.email,
    category: b.category,
    categoryLabel: label(b.category),
    status: b.status,
    demoUrl: b.demoSlug ? buildDemoUrl(b.demoSlug, base, settings) : null,
    demoViews: b.demoViews,
    demoStatus: b.demoStatus,
    emailsSent: b.emailsSent,
    lastEmailAt: b.lastEmailAt,
  }));

  const qs = (p: number) => {
    const u = new URLSearchParams();
    if (sp.q) u.set("q", sp.q);
    if (sp.category) u.set("category", sp.category);
    if (sp.status) u.set("status", sp.status);
    u.set("page", String(p));
    return `/businesses?${u.toString()}`;
  };

  return (
    <>
      <PageHeader
        title="Businesses"
        description={`${result.total} business${result.total === 1 ? "" : "es"} in your CRM.`}
        actions={
          <>
            <Link href="/import" className={btn.secondary}>Import</Link>
            <Link href="/businesses/new" className={btn.primary}>+ Add business</Link>
          </>
        }
      />

      <form className="mb-4 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto]" method="get">
        <input name="q" defaultValue={sp.q} placeholder="Search name, email, city…" className={inputCls} aria-label="Search" />
        <select name="category" defaultValue={sp.category ?? ""} className={inputCls} aria-label="Category">
          <option value="">All categories</option>
          {cats.map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}
        </select>
        <select name="status" defaultValue={sp.status ?? ""} className={inputCls} aria-label="Status">
          <option value="">All statuses</option>
          {BUSINESS_STATUSES.map((s) => <option key={s} value={s}>{STATUS_META[s].label}</option>)}
        </select>
        <button className={btn.secondary} type="submit">Filter</button>
      </form>

      <BusinessTable rows={rows} />

      {result.pages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm text-slate-600">
          <span>Page {result.page} of {result.pages}</span>
          <div className="flex gap-2">
            {result.page > 1 && <Link className={btn.secondary} href={qs(result.page - 1)}>← Previous</Link>}
            {result.page < result.pages && <Link className={btn.secondary} href={qs(result.page + 1)}>Next →</Link>}
          </div>
        </div>
      )}
    </>
  );
}
