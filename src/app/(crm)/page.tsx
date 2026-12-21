import Link from "next/link";
import { BUSINESS_STATUSES } from "@/db/schema";
import EmailStatus from "@/components/EmailStatus";
import { btn, Card, fmtDate, PageHeader, Stat, STATUS_META } from "@/components/ui";
import { getDashboard } from "@/modules/dashboard/service";
import { listCategories } from "@/modules/templates/service";
import { getSettings, isSmtpConfigured } from "@/modules/settings/service";

export default async function DashboardPage() {
  const [d, cats, settings] = await Promise.all([getDashboard(), listCategories(), getSettings()]);
  const label = (slug: string) => cats.find((c) => c.slug === slug)?.label ?? slug;
  const smtp = isSmtpConfigured(settings);
  const max = Math.max(1, ...d.pipeline.map((p) => p.count));

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Add businesses, generate a tailored demo website for each, and email the link — all from here."
        actions={
          <>
            <Link href="/import" className={btn.secondary}>Import list</Link>
            <Link href="/businesses/new" className={btn.primary}>+ Add business</Link>
          </>
        }
      />

      {!smtp && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <strong>Email isn&apos;t connected yet.</strong> Demo sites work already, but add your SMTP details in{" "}
          <Link href="/settings" className="font-semibold underline">Settings</Link> to start sending outreach emails.
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Businesses" value={d.total} />
        <Stat label="Demo sites live" value={d.demos} />
        <Stat
          label="Emails sent"
          value={d.sent}
          hint={[d.opened ? `${d.opened} opened` : "", d.failed ? `${d.failed} failed` : ""].filter(Boolean).join(" · ") || undefined}
        />
        <Stat label="Demo views" value={d.views} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Pipeline">
          <ul className="space-y-3">
            {BUSINESS_STATUSES.map((s) => {
              const n = d.pipeline.find((p) => p.status === s)?.count ?? 0;
              return (
                <li key={s}>
                  <Link href={`/businesses?status=${s}`} className="block">
                    <div className="mb-1 flex justify-between text-sm">
                      <span className="font-medium text-slate-700">{STATUS_META[s].label}</span>
                      <span className="text-slate-500">{n}</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100">
                      <div className="h-2 rounded-full bg-indigo-500" style={{ width: `${(n / max) * 100}%` }} />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>

        <Card title="Top categories">
          {d.byCategory.length === 0 ? (
            <p className="text-sm text-slate-500">No businesses yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {d.byCategory.map((c) => (
                <li key={c.category} className="flex items-center justify-between py-2 text-sm">
                  <Link href={`/businesses?category=${c.category}`} className="font-medium text-slate-700 hover:text-indigo-600">
                    {label(c.category)}
                  </Link>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">{c.count}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Most viewed demos">
          {d.topDemos.length === 0 ? (
            <p className="text-sm text-slate-500">Generate a demo to see views here.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {d.topDemos.map((t) => (
                <li key={t.slug} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <Link href={`/businesses/${t.businessId}`} className="truncate font-medium text-slate-700 hover:text-indigo-600">{t.name}</Link>
                  <span className="shrink-0 text-slate-500">{t.views} views</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Recent emails" action={<Link href="/outbox" className="text-sm font-medium text-indigo-600">View all</Link>}>
          {d.recentEmails.length === 0 ? (
            <p className="text-sm text-slate-500">Nothing sent yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {d.recentEmails.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <div className="min-w-0">
                    <Link href={`/businesses/${e.businessId}`} className="block truncate font-medium text-slate-700 hover:text-indigo-600">{e.name}</Link>
                    <span className="block truncate text-xs text-slate-500">{e.toEmail} · {fmtDate(e.createdAt)}</span>
                  </div>
                  <div className="shrink-0"><EmailStatus status={e.status} openedAt={e.openedAt} openCount={e.openCount} /></div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
