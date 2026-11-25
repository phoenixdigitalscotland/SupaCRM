"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import type { BusinessStatus } from "@/db/schema";
import { bulkDeleteAction } from "@/modules/businesses/actions";
import { bulkOutreachAction, generateDemoAction, sendDemoEmailAction } from "@/modules/outreach/actions";
import ActionButton from "./ActionButton";
import CopyButton from "./CopyButton";
import { btn, fmtDate, StatusBadge } from "./ui";

export interface Row {
  id: number;
  name: string;
  city: string;
  contactName: string;
  email: string;
  category: string;
  categoryLabel: string;
  status: BusinessStatus;
  demoUrl: string | null;
  demoViews: number;
  demoStatus: string | null;
  emailsSent: number;
  lastEmailAt: Date | null;
}

export default function BusinessTable({ rows }: { rows: Row[] }) {
  const [selected, setSelected] = useState<number[]>([]);
  const [message, setMessage] = useState<{ ok: boolean; text: string; details: string[] } | null>(null);
  const [pending, start] = useTransition();

  const allSelected = rows.length > 0 && selected.length === rows.length;
  const toggle = (id: number) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const runBulk = (mode: "generate" | "send") => {
    if (mode === "send" && !window.confirm(`Email demo links to ${selected.length} business(es)?`)) return;
    start(async () => {
      const r = await bulkOutreachAction(selected, mode);
      setMessage({ ok: r.ok, text: r.message, details: r.details });
      if (r.ok) setSelected([]);
    });
  };

  return (
    <div>
      {selected.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3">
          <span className="mr-2 text-sm font-semibold text-indigo-900">{selected.length} selected</span>
          <button className={btn.small} disabled={pending} onClick={() => runBulk("generate")}>
            {pending ? "Working…" : "Generate demos"}
          </button>
          <button className={btn.primary + " !py-1.5 !text-xs"} disabled={pending} onClick={() => runBulk("send")}>
            {pending ? "Working…" : "Generate & email demos"}
          </button>
          <button
            className={btn.danger + " !py-1.5 !text-xs"}
            disabled={pending}
            onClick={() => {
              if (!window.confirm(`Delete ${selected.length} business(es)? This also removes their demo sites.`)) return;
              start(async () => {
                const r = await bulkDeleteAction(selected);
                setMessage({ ok: r.ok, text: r.message, details: [] });
                setSelected([]);
              });
            }}
          >
            Delete
          </button>
        </div>
      )}
      {message && (
        <div className={`mb-3 rounded-xl px-4 py-3 text-sm ${message.ok ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"}`}>
          <p className="font-medium">{message.text}</p>
          {message.details.length > 0 && (
            <ul className="mt-1 list-disc pl-5 text-xs">
              {message.details.map((d, i) => <li key={i}>{d}</li>)}
            </ul>
          )}
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[56rem] text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="w-10 px-4 py-3">
                <input
                  type="checkbox"
                  aria-label="Select all"
                  checked={allSelected}
                  onChange={() => setSelected(allSelected ? [] : rows.map((r) => r.id))}
                />
              </th>
              <th className="px-3 py-3">Business</th>
              <th className="px-3 py-3">Category</th>
              <th className="px-3 py-3">Status</th>
              <th className="px-3 py-3">Demo site</th>
              <th className="px-3 py-3">Emailed</th>
              <th className="px-3 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                  No businesses found. <Link href="/businesses/new" className="font-semibold text-indigo-600">Add one</Link> or{" "}
                  <Link href="/import" className="font-semibold text-indigo-600">import a list</Link>.
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.id} className="align-top hover:bg-slate-50/60">
                <td className="px-4 py-3">
                  <input type="checkbox" aria-label={`Select ${r.name}`} checked={selected.includes(r.id)} onChange={() => toggle(r.id)} />
                </td>
                <td className="px-3 py-3">
                  <Link href={`/businesses/${r.id}`} className="font-semibold text-slate-900 hover:text-indigo-600">{r.name}</Link>
                  <div className="text-xs text-slate-500">
                    {[r.city, r.email || "no email"].filter(Boolean).join(" · ")}
                  </div>
                </td>
                <td className="px-3 py-3 text-slate-600">{r.categoryLabel}</td>
                <td className="px-3 py-3"><StatusBadge status={r.status} /></td>
                <td className="px-3 py-3">
                  {r.demoUrl ? (
                    <div className="space-y-1">
                      <a href={r.demoUrl} target="_blank" rel="noreferrer" className="font-medium text-indigo-600 hover:underline">
                        Open site ↗
                      </a>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span>{r.demoViews} views</span>
                        <CopyButton text={r.demoUrl} className="font-semibold text-slate-600 hover:text-indigo-600" />
                      </div>
                    </div>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td>
                <td className="px-3 py-3 text-xs text-slate-500">
                  {r.emailsSent > 0 ? <>{r.emailsSent}× · {fmtDate(r.lastEmailAt)}</> : "—"}
                </td>
                <td className="px-3 py-3">
                  <div className="flex flex-wrap justify-end gap-2">
                    <ActionButton
                      className={btn.small}
                      label={r.demoUrl ? "Regenerate" : "Generate site"}
                      action={generateDemoAction.bind(null, r.id, undefined)}
                    />
                    <ActionButton
                      className={btn.small}
                      label="Email"
                      pendingLabel="Sending…"
                      confirm={r.emailsSent > 0 ? "You've already emailed this business. Send again?" : undefined}
                      action={sendDemoEmailAction.bind(null, r.id)}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
