"use client";

import { useActionState, useState } from "react";
import { importAction } from "@/modules/businesses/actions";
import { btn, inputCls, Notice } from "./ui";

const SAMPLE = `name,category,email,phone,city,contact
Riverside Plumbing,Plumber,sam@riverside-plumbing.co.uk,0117 496 0123,Bristol,Sam
Bella Vita Trattoria,Restaurant,info@bellavita.example,020 7946 0958,London,Maria
Glow Hair Studio,Hairdresser,hello@glowhair.example,0161 496 0111,Manchester,Priya`;

export default function ImportForm() {
  const [state, action, pending] = useActionState(importAction, null);
  const [text, setText] = useState("");

  return (
    <form action={action} className="space-y-4">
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
      <div className="flex flex-wrap items-center gap-3">
        <button className={btn.primary} disabled={pending} type="submit">{pending ? "Importing…" : "Import businesses"}</button>
        {state && <Notice ok={state.ok}>{state.message}</Notice>}
      </div>
      {state?.warnings && state.warnings.length > 0 && (
        <ul className="list-disc space-y-1 rounded-lg bg-amber-50 p-3 pl-7 text-xs text-amber-900">
          {state.warnings.map((w, i) => <li key={i}>{w}</li>)}
        </ul>
      )}
    </form>
  );
}
