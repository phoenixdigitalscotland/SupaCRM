"use client";

import { useState, useTransition, type FormEvent } from "react";
import { analyzeImportAction, importAction, type ImportActionResult } from "@/modules/businesses/actions";
import type {
  DuplicateAction,
  ImportDecisions,
  ImportPreview,
  ImportPreviewRow,
} from "@/modules/businesses/service";
import { btn, inputCls, Notice } from "./ui";

const SAMPLE = `name,category,email,phone,city,contact
Riverside Plumbing,Plumber,sam@riverside-plumbing.co.uk,0117 496 0123,Bristol,Sam
Bella Vita Trattoria,Restaurant,info@bellavita.example,020 7946 0958,London,Maria
Glow Hair Studio,Hairdresser,hello@glowhair.example,0161 496 0111,Manchester,Priya`;

const ACTIONS: { value: DuplicateAction; label: string; hint: string }[] = [
  { value: "skip", label: "Skip this row", hint: "Leave the existing business unchanged." },
  { value: "update_fill", label: "Fill empty fields", hint: "Add only missing details; keep existing values." },
  { value: "update_overwrite", label: "Overwrite imported fields", hint: "Replace recognised fields, including clearing blanks." },
  { value: "create_new", label: "Add as new", hint: "Create a second business record anyway." },
];

const IN_FILE_ACTIONS = ACTIONS.filter((a) => a.value === "skip" || a.value === "create_new");

const REASON_LABEL: Record<NonNullable<ImportPreviewRow["match"]>["reason"], string> = {
  email: "matching email address",
  name_city: "matching name and town/city",
  name_website: "matching name and website",
  name: "matching business name",
  in_file: "another row in this file",
};

export default function ImportForm() {
  const [text, setText] = useState("");
  const [reviewedText, setReviewedText] = useState<string | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [decisions, setDecisions] = useState<ImportDecisions>({});
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportActionResult | null>(null);
  const [reviewing, startReview] = useTransition();
  const [importing, startImport] = useTransition();

  const stale = Boolean(preview && reviewedText !== text);

  function onReview(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setReviewError(null);
    setResult(null);
    startReview(async () => {
      const fd = new FormData();
      fd.set("csv", text);
      const res = await analyzeImportAction(fd);
      if (!res.ok || !res.preview) {
        setPreview(null);
        setReviewedText(null);
        setReviewError(res.message);
        return;
      }
      setPreview(res.preview);
      setReviewedText(text);
      setDecisions({});
    });
  }

  function onConfirm() {
    setReviewError(null);
    setResult(null);
    const fd = new FormData();
    fd.set("csv", text);
    fd.set("decisions", JSON.stringify(decisions));
    startImport(async () => {
      const res = await importAction(fd);
      setResult(res);
      if (res.ok) {
        setPreview(null);
        setReviewedText(null);
        setDecisions({});
        setText("");
      }
    });
  }

  function chooseEmail(row: ImportPreviewRow, email: string) {
    setDecisions((prev) => ({ ...prev, [row.index]: { ...prev[row.index], email } }));
  }

  function chooseAction(row: ImportPreviewRow, action: DuplicateAction) {
    setDecisions((prev) => ({ ...prev, [row.index]: { ...prev[row.index], action } }));
  }

  const emailFor = (row: ImportPreviewRow) => decisions[row.index]?.email ?? row.selectedEmail;
  const actionFor = (row: ImportPreviewRow): DuplicateAction => decisions[row.index]?.action ?? "skip";

  return (
    <div className="space-y-6">
      <form onSubmit={onReview} className="space-y-4">
        <div>
          <label htmlFor="csv-file" className="mb-1 block text-sm font-medium text-slate-700">Upload a CSV file</label>
          <input
            id="csv-file"
            type="file"
            accept=".csv,.tsv,.txt,text/csv"
            className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) setText(await f.text());
            }}
          />
        </div>
        <div>
          <div className="mb-1 flex items-center justify-between">
            <label htmlFor="csv" className="text-sm font-medium text-slate-700">…or paste rows</label>
            <button type="button" className="text-xs font-semibold text-indigo-600" onClick={() => setText(SAMPLE)}>
              Insert example
            </button>
          </div>
          <textarea
            id="csv"
            name="csv"
            rows={10}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className={`${inputCls} font-mono text-xs`}
            placeholder="name,category,email,phone,city"
          />
        </div>
        <button className={btn.secondary} disabled={reviewing || !text.trim()} type="submit">
          {reviewing ? "Checking…" : "Review import"}
        </button>
      </form>

      {reviewError && <Notice ok={false}>{reviewError}</Notice>}

      {preview && (
        <div className="space-y-4 border-t border-slate-200 pt-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Review before importing</h2>
            <p className="mt-1 text-sm text-slate-600">
              {preview.attentionRows.length === 0
                ? `No conflicts found. ${preview.autoImportRows} row(s) are ready to import.`
                : `${preview.attentionRows.length} row(s) need your decision. ${preview.autoImportRows} row(s) will import automatically.`}
              {preview.skippedRows > 0 && ` ${preview.skippedRows} row(s) are missing a business name and will be skipped.`}
            </p>
          </div>

          {stale && (
            <Notice ok={false}>The CSV changed after this review. Run “Review import” again before confirming.</Notice>
          )}

          {preview.attentionRows.length > 0 && (
            <ol className="space-y-4">
              {preview.attentionRows.map((row) => {
                const options = row.match?.reason === "in_file" ? IN_FILE_ACTIONS : ACTIONS;
                return (
                  <li key={row.index} className="rounded-lg border border-slate-200 bg-white p-4 text-sm">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-semibold text-slate-900">Row {row.line}: {row.name}</p>
                      {row.match && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                          Possible duplicate
                        </span>
                      )}
                    </div>

                    {row.warnings.map((warning, i) => (
                      <p key={i} className="mt-1 text-xs text-amber-700">{warning}</p>
                    ))}

                    {row.emailCandidates.length > 1 && (
                      <fieldset className="mt-4">
                        <legend className="mb-2 font-medium text-slate-700">Which email should we use?</legend>
                        <div className="flex flex-wrap gap-x-4 gap-y-2">
                          {row.emailCandidates.map((email) => (
                            <label key={email} className="flex items-center gap-1.5 text-slate-700">
                              <input
                                type="radio"
                                name={`email-${row.index}`}
                                checked={emailFor(row) === email}
                                onChange={() => chooseEmail(row, email)}
                              />
                              <span className={row.invalidEmails.includes(email) ? "text-red-600 line-through" : ""}>
                                {email}
                              </span>
                            </label>
                          ))}
                          <label className="flex items-center gap-1.5 text-slate-700">
                            <input
                              type="radio"
                              name={`email-${row.index}`}
                              checked={emailFor(row) === ""}
                              onChange={() => chooseEmail(row, "")}
                            />
                            No email
                          </label>
                        </div>
                      </fieldset>
                    )}

                    {row.match && (
                      <fieldset className="mt-4 rounded-lg bg-slate-50 p-3">
                        <legend className="font-medium text-slate-700">What should happen?</legend>
                        <p className="mb-3 text-xs text-slate-600">
                          {row.match.reason === "in_file"
                            ? `Already listed as “${row.match.name}” in this file (${REASON_LABEL[row.match.reason]}).`
                            : `Matches “${row.match.name}”${row.match.businessId ? ` (#${row.match.businessId})` : ""} in the CRM — ${REASON_LABEL[row.match.reason]}.`}
                        </p>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {options.map((option) => (
                            <label
                              key={option.value}
                              className={`flex cursor-pointer gap-2 rounded-md border p-2 ${actionFor(row) === option.value ? "border-indigo-400 bg-indigo-50" : "border-slate-200 bg-white"}`}
                            >
                              <input
                                type="radio"
                                name={`action-${row.index}`}
                                checked={actionFor(row) === option.value}
                                onChange={() => chooseAction(row, option.value)}
                                className="mt-0.5"
                              />
                              <span>
                                <span className="block font-medium text-slate-800">{option.label}</span>
                                <span className="block text-xs text-slate-500">{option.hint}</span>
                              </span>
                            </label>
                          ))}
                        </div>
                      </fieldset>
                    )}
                  </li>
                );
              })}
            </ol>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button className={btn.primary} type="button" onClick={onConfirm} disabled={stale || importing}>
              {importing ? "Importing…" : "Confirm import"}
            </button>
            <button
              className={btn.secondary}
              type="button"
              onClick={() => { setPreview(null); setReviewedText(null); setDecisions({}); }}
              disabled={importing}
            >
              Start again
            </button>
          </div>
        </div>
      )}

      {result && (
        <div className="space-y-2">
          <Notice ok={result.ok}>{result.message}</Notice>
          {result.warnings && result.warnings.length > 0 && (
            <ul className="list-disc space-y-1 rounded-lg bg-amber-50 p-3 pl-7 text-xs text-amber-900">
              {result.warnings.map((w, i) => <li key={i}>{w}</li>)}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
