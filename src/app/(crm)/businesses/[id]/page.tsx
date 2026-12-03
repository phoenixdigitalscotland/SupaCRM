import Link from "next/link";
import { notFound } from "next/navigation";
import BusinessForm from "@/components/BusinessForm";
import ConfirmButton from "@/components/ConfirmButton";
import DemoPanel from "@/components/DemoPanel";
import ReviewPanel from "@/components/ReviewPanel";
import { btn, Card, fmtDate, inputCls, PageHeader, STATUS_META, StatusBadge } from "@/components/ui";
import { BUSINESS_STATUSES } from "@/db/schema";
import { addNoteAction, deleteBusinessAction, setStatusAction } from "@/modules/businesses/actions";
import { sendFollowUpAction, sendLiveEmailAction, sendChangesAppliedEmailAction } from "@/modules/outreach/actions";
import { getBusiness } from "@/modules/businesses/service";
import { getDemoUrl } from "@/modules/demos/service";
import { getReviewUrl, listSiteReviews } from "@/modules/reviews/service";
import { listCategories, listTemplates, templateForCategory } from "@/modules/templates/service";

export default async function BusinessDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const businessId = Number(id);
  if (!Number.isInteger(businessId)) notFound();
  const data = await getBusiness(businessId);
  if (!data) notFound();
  const { business, demo, emails, timeline } = data;

  const [cats, templates, def] = await Promise.all([
    listCategories(),
    listTemplates(),
    templateForCategory(business.category),
  ]);
  const url = demo ? await getDemoUrl(demo.slug) : null;
  const reviewUrl = demo ? await getReviewUrl(demo.id, demo.slug) : null;
  const reviews = demo ? await listSiteReviews(demo.id) : [];
  const sentCount = emails.filter((e) => e.status === "sent").length;

  return (
    <>
      <PageHeader
        title={business.name}
        description={[cats.find((c) => c.slug === business.category)?.label, business.city].filter(Boolean).join(" · ")}
        actions={
          <>
            <StatusBadge status={business.status} />
            <Link href="/businesses" className={btn.secondary}>← All businesses</Link>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <Card title="Business details">
            <BusinessForm business={business} categories={cats} />
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Demo website" description={demo ? `Built with “${templates.find((t) => t.id === demo.templateId)?.name ?? demo.templateId}” · ${demo.views} views` : undefined}>
            <div className="flex justify-end">
              <Link href={`/businesses/${business.id}/content`} className={btn.secondary}>Edit site content</Link>
            </div>
            <DemoPanel
              businessId={business.id}
              url={url}
              published={demo?.status === "published"}
              hasEmail={Boolean(business.email)}
              alreadyEmailed={sentCount > 0}
              templates={templates.map((t) => ({ id: t.id, name: t.name }))}
              currentTemplateId={demo?.templateId ?? null}
              defaultTemplateId={def.template.id}
            />
          </Card>

          <Card title="Client review" description="Send a private magic link so the client can approve the site or request changes.">
            {demo ? (
              <ReviewPanel
                businessId={business.id}
                reviewUrl={reviewUrl}
                hasEmail={Boolean(business.email)}
                status={demo.reviewStatus}
                reviewRequestedAt={demo.reviewRequestedAt}
                reviewedAt={demo.reviewedAt}
                reviewerName={demo.reviewerName}
                reviewerEmail={demo.reviewerEmail}
                reviewComment={demo.reviewComment}
                reviews={reviews}
              />
            ) : (
              <p className="text-sm text-slate-500">Generate a demo site before requesting a client review.</p>
            )}
          </Card>

          <Card title="Pipeline status">
            <form action={setStatusAction} className="flex gap-2">
              <input type="hidden" name="id" value={business.id} />
              <select name="status" defaultValue={business.status} className={inputCls} aria-label="Status">
                {BUSINESS_STATUSES.map((s) => <option key={s} value={s}>{STATUS_META[s].label}</option>)}
              </select>
              <button className={btn.secondary} type="submit">Update</button>
            </form>
          </Card>

          <Card title="Lifecycle emails">
            <div className="flex flex-wrap gap-2">
              <form action={async () => { "use server"; await sendLiveEmailAction(business.id); }}>
                <button className={btn.secondary} type="submit">Send live email</button>
              </form>
              <form action={async () => { "use server"; await sendChangesAppliedEmailAction(business.id); }}>
                <button className={btn.secondary} type="submit">Send changes applied</button>
              </form>
              <form action={async () => { "use server"; await sendFollowUpAction(business.id); }}>
                <button className={btn.secondary} type="submit">Send follow-up</button>
              </form>
            </div>
          </Card>

          <Card title="Emails sent">
            {emails.length === 0 ? (
              <p className="text-sm text-slate-500">No emails yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100 text-sm">
                {emails.map((e) => (
                  <li key={e.id} className="py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium text-slate-800">{e.subject}</span>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${e.status === "sent" ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"}`}>{e.status}</span>
                    </div>
                    <div className="text-xs text-slate-500">{e.toEmail} · {fmtDate(e.createdAt)}</div>
                    {e.error && <div className="mt-1 text-xs text-red-600">{e.error}</div>}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Activity">
            <form action={addNoteAction} className="mb-4 flex gap-2">
              <input type="hidden" name="id" value={business.id} />
              <input name="message" className={inputCls} placeholder="Add a note (e.g. called, left voicemail)…" aria-label="Note" />
              <button className={btn.secondary} type="submit">Add</button>
            </form>
            <ol className="space-y-3 border-l border-slate-200 pl-4">
              {timeline.map((a) => (
                <li key={a.id} className="relative text-sm">
                  <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-indigo-400" aria-hidden="true" />
                  <p className="text-slate-800">{a.message}</p>
                  <p className="text-xs text-slate-500">{fmtDate(a.createdAt)}</p>
                </li>
              ))}
            </ol>
          </Card>

          <form action={deleteBusinessAction}>
            <input type="hidden" name="id" value={business.id} />
            <ConfirmButton className={btn.danger} message={`Delete ${business.name} and its demo site? This cannot be undone.`}>
              Delete business
            </ConfirmButton>
          </form>
        </div>
      </div>
    </>
  );
}
