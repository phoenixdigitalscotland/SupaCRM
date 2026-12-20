import type { ReviewStatus, SiteReview } from "@/db/schema";
import { requestReviewAction } from "@/modules/reviews/actions";
import ActionButton from "./ActionButton";
import CopyButton from "./CopyButton";
import { btn, fmtDate } from "./ui";

const STATUS_META: Record<ReviewStatus, { label: string; cls: string; description: string }> = {
  not_requested: {
    label: "Not requested",
    cls: "bg-slate-100 text-slate-700",
    description: "Send the client a private link to review this website.",
  },
  pending: {
    label: "Awaiting client review",
    cls: "bg-amber-100 text-amber-800",
    description: "The client has a review link and can approve, request changes, or ask a question.",
  },
  approved: {
    label: "Approved",
    cls: "bg-emerald-100 text-emerald-700",
    description: "The client approved the current version of the site.",
  },
  changes_requested: {
    label: "Changes requested",
    cls: "bg-rose-100 text-rose-700",
    description: "The client asked for changes. A customization request was created automatically.",
  },
};

const DECISION_LABEL: Record<SiteReview["decision"], string> = {
  approved: "Approved",
  changes_requested: "Requested changes",
  comment: "Asked a question",
};

export default function ReviewPanel({
  businessId,
  reviewUrl,
  hasEmail,
  optedOut,
  status,
  reviewRequestedAt,
  reviewedAt,
  reviewerName,
  reviewerEmail,
  reviewComment,
  reviews,
}: {
  businessId: number;
  reviewUrl: string | null;
  hasEmail: boolean;
  optedOut: boolean;
  status: ReviewStatus;
  reviewRequestedAt: Date | null;
  reviewedAt: Date | null;
  reviewerName: string;
  reviewerEmail: string;
  reviewComment: string;
  reviews: SiteReview[];
}) {
  const meta = STATUS_META[status];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${meta.cls}`}>{meta.label}</span>
        {status === "pending" && reviewRequestedAt && <span className="text-xs text-slate-500">Sent {fmtDate(reviewRequestedAt)}</span>}
        {status === "approved" && reviewedAt && <span className="text-xs text-slate-500">Reviewed {fmtDate(reviewedAt)}</span>}
      </div>
      <p className="text-sm text-slate-600">{meta.description}</p>

      {reviewUrl ? (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Private review link</p>
          <p className="mt-1 break-all text-xs text-slate-700">{reviewUrl}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <CopyButton text={reviewUrl} className={btn.small} />
            <a href={reviewUrl} target="_blank" rel="noreferrer" className={btn.small}>Open ↗</a>
          </div>
        </div>
      ) : (
        <p className="text-sm text-slate-500">Generate a demo site before requesting a review.</p>
      )}

      {reviewUrl && (
        <div className="flex flex-wrap gap-2">
          <ActionButton
            className={btn.primary}
            label={status === "pending" ? "Resend review email" : "Send review request"}
            pendingLabel="Sending…"
            action={requestReviewAction.bind(null, businessId)}
            disabled={optedOut}
            title={optedOut ? "Re-enable email on the business record first." : undefined}
          />
        </div>
      )}
      {!hasEmail && reviewUrl && <p className="text-xs text-amber-700">Add an email address to email the review link, or copy the link and send it yourself.</p>}
      {optedOut && reviewUrl && <p className="text-xs text-red-600">This business opted out of emails. Copy the link and send it yourself, or re-enable email on the business record.</p>}

      {(status === "approved" || status === "changes_requested") && (
        <div className="rounded-lg border border-slate-200 p-3 text-sm">
          <p className="font-medium text-slate-800">
            {reviewerName || "Client"}{reviewerEmail ? ` <${reviewerEmail}>` : ""}
          </p>
          {reviewComment && <p className="mt-1 whitespace-pre-wrap text-slate-600">{reviewComment}</p>}
        </div>
      )}

      {reviews.length > 0 && (
        <details className="rounded-lg border border-slate-200 p-3">
          <summary className="cursor-pointer text-sm font-medium text-slate-700">Review history ({reviews.length})</summary>
          <ol className="mt-3 space-y-3">
            {reviews.map((r) => (
              <li key={r.id} className="border-l-2 border-slate-200 pl-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-slate-800">{DECISION_LABEL[r.decision]}</span>
                  <span className="text-xs text-slate-500">{fmtDate(r.createdAt)}</span>
                </div>
                <div className="text-xs text-slate-500">{r.reviewerName}{r.reviewerEmail ? ` <${r.reviewerEmail}>` : ""} · v{r.contentVersion}</div>
                {r.comment && <p className="mt-1 whitespace-pre-wrap text-slate-600">{r.comment}</p>}
              </li>
            ))}
          </ol>
        </details>
      )}

      <p className="text-xs text-slate-500">
        Links expire after 30 days. If the site changes after approval, the review status resets automatically so the client can approve the new version.
      </p>
    </div>
  );
}
