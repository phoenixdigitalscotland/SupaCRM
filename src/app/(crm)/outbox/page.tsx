import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import EmailStatus from "@/components/EmailStatus";
import { Card, fmtDate, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { businesses, emailLogs } from "@/db/schema";

export default async function OutboxPage() {
  const rows = await db
    .select({
      id: emailLogs.id,
      businessId: emailLogs.businessId,
      name: businesses.name,
      toEmail: emailLogs.toEmail,
      subject: emailLogs.subject,
      status: emailLogs.status,
      kind: emailLogs.kind,
      error: emailLogs.error,
      openedAt: emailLogs.openedAt,
      openCount: emailLogs.openCount,
      createdAt: emailLogs.createdAt,
    })
    .from(emailLogs)
    .innerJoin(businesses, eq(businesses.id, emailLogs.businessId))
    .orderBy(desc(emailLogs.createdAt))
    .limit(200);

  return (
    <>
      <PageHeader title="Outbox" description="Every outreach email, with delivery status. Failed sends show the SMTP error." />
      <Card className="overflow-hidden !p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Business</th>
                <th className="px-3 py-3">To</th>
                <th className="px-3 py-3">Subject</th>
                <th className="px-3 py-3">Type</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Opened</th>
                <th className="px-3 py-3">When</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-500">No emails sent yet.</td></tr>
              )}
              {rows.map((r) => (
                <tr key={r.id} className="align-top">
                  <td className="px-4 py-3 font-medium"><Link href={`/businesses/${r.businessId}`} className="hover:text-indigo-600">{r.name}</Link></td>
                  <td className="px-3 py-3 text-slate-600">{r.toEmail}</td>
                  <td className="px-3 py-3 text-slate-600">{r.subject}</td>
                  <td className="px-3 py-3 text-xs text-slate-500">{r.kind ?? "demo"}</td>
                  <td className="px-3 py-3">
                    <EmailStatus status={r.status} openedAt={r.openedAt} openCount={r.openCount} />
                    {r.error && <div className="mt-1 max-w-xs text-xs text-red-600">{r.error}</div>}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-xs text-slate-500">
                    {r.openedAt ? fmtDate(r.openedAt) : "—"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-xs text-slate-500">{fmtDate(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
