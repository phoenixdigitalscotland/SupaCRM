"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { ReviewStatus } from "@/db/schema";

type Decision = "approved" | "changes_requested" | "comment";

const DECISION_META: Record<Decision, { title: string; hint: string; submit: string }> = {
  approved: {
    title: "Approve this website",
    hint: "We'll let the team know you're happy with the site.",
    submit: "Approve website",
  },
  changes_requested: {
    title: "Request changes",
    hint: "Tell us what you'd like changed and we'll update the site.",
    submit: "Send change request",
  },
  comment: {
    title: "Ask a question",
    hint: "Send the team a question about your website.",
    submit: "Send question",
  },
};

export default function ReviewBar({
  token,
  businessName,
  initialStatus,
  initialName,
  initialEmail,
  initialComment,
  reviewedAt,
}: {
  token: string;
  businessName: string;
  initialStatus: ReviewStatus;
  initialName: string;
  initialEmail: string;
  initialComment: string;
  reviewedAt: string | null;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<ReviewStatus>(initialStatus);
  const [open, setOpen] = useState(false);
  const [decision, setDecision] = useState<Decision>("approved");
  const [name, setName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);
  const [comment, setComment] = useState(initialComment);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function start(next: Decision) {
    setDecision(next);
    setError("");
    setSuccess("");
    if (next === "changes_requested" || next === "comment") {
      setComment("");
    }
    setOpen(true);
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setSuccess("");
    try {
      const res = await fetch(`/api/review/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, decision, comment, website_hp: "" }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string; status?: Decision };
      if (!res.ok || !data.ok) {
        setError(data.message || "Something went wrong. Please try again.");
        return;
      }
      if (data.status === "approved" || data.status === "changes_requested") {
        setStatus(data.status);
      }
      setSuccess(data.message || "Thanks — your response has been sent.");
      setOpen(false);
      router.refresh();
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const approved = status === "approved";
  const changesRequested = status === "changes_requested";
  const meta = DECISION_META[decision];

  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-[80] border-t border-slate-200 bg-white/95 shadow-[0_-8px_30px_rgba(15,23,42,0.12)] backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-indigo-600">
              Client review
              {approved && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold normal-case tracking-normal text-emerald-700">Approved</span>}
              {changesRequested && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold normal-case tracking-normal text-amber-800">Changes requested</span>}
            </p>
            <p className="mt-0.5 max-w-2xl text-sm text-slate-700">
              {approved
                ? `Thanks — ${businessName}'s website was approved${reviewedAt ? ` on ${reviewedAt}` : ""}.`
                : changesRequested
                  ? "Your change request is with the team. You can still approve the site or send another note."
                  : `Happy with ${businessName}'s website? Approve it, request changes, or ask a question.`}
            </p>
            {success && <p className="mt-1 text-xs font-medium text-emerald-700">{success}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => start("approved")}
              className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500"
            >
              {approved ? "Approve again" : "Approve website"}
            </button>
            <button
              type="button"
              onClick={() => start("changes_requested")}
              className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              Request changes
            </button>
            <button
              type="button"
              onClick={() => start("comment")}
              className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              Ask a question
            </button>
          </div>
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/50 p-4" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="review-dialog-title" className="max-h-[90vh] w-full max-w-lg overflow-auto rounded-xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h2 id="review-dialog-title" className="text-lg font-semibold text-slate-900">{meta.title}</h2>
                <p className="mt-1 text-sm text-slate-500">{meta.hint}</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600" aria-label="Close">
                ✕
              </button>
            </div>

            <form onSubmit={submit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-slate-700">Your name</span>
                  <input required value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200" />
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-slate-700">Email address</span>
                  <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200" />
                </label>
              </div>

              <label className="block text-sm">
                <span className="mb-1 block font-medium text-slate-700">
                  {decision === "approved" ? "Anything you'd like to add? (optional)" : "Your message"}
                </span>
                <textarea
                  required={decision !== "approved"}
                  rows={4}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={decision === "changes_requested" ? "Tell us what you'd like changed…" : decision === "comment" ? "What would you like to ask?" : "Optional note for the team"}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                />
              </label>

              <label className="hidden" aria-hidden="true">
                Website
                <input tabIndex={-1} autoComplete="off" onChange={() => undefined} />
              </label>

              {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60">
                  {submitting ? "Sending…" : meta.submit}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
