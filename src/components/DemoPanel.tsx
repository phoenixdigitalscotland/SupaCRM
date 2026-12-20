"use client";

import { useState } from "react";
import { generateDemoAction, sendDemoEmailAction, setDemoStatusAction } from "@/modules/outreach/actions";
import { publishSiteForBusinessAction, goLiveSiteForBusinessAction } from "@/modules/demos/actions";
import ActionButton from "./ActionButton";
import CopyButton from "./CopyButton";
import { btn, inputCls } from "./ui";

export default function DemoPanel({
  businessId,
  url,
  published,
  hasEmail,
  optedOut,
  alreadyEmailed,
  templates,
  currentTemplateId,
  defaultTemplateId,
}: {
  businessId: number;
  url: string | null;
  published: boolean;
  hasEmail: boolean;
  optedOut: boolean;
  alreadyEmailed: boolean;
  templates: { id: string; name: string }[];
  currentTemplateId: string | null;
  defaultTemplateId: string;
}) {
  const [templateId, setTemplateId] = useState(currentTemplateId ?? defaultTemplateId);

  return (
    <div className="space-y-4">
      {url ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Live demo link</p>
          <a href={url} target="_blank" rel="noreferrer" className="mt-1 block break-all text-sm font-medium text-emerald-900 underline">
            {url}
          </a>
          <div className="mt-2 flex gap-2">
            <a href={url} target="_blank" rel="noreferrer" className={btn.small}>Open ↗</a>
            <CopyButton text={url} className={btn.small} />
          </div>
        </div>
      ) : (
        <p className="text-sm text-slate-500">No demo site yet. Pick a template and generate one.</p>
      )}

      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">Template</span>
        <select className={inputCls} value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
          {templates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}{t.id === defaultTemplateId ? " (category default)" : ""}
            </option>
          ))}
        </select>
      </label>

      <div className="flex flex-wrap gap-2">
        <ActionButton
          className={btn.primary}
          label={url ? "Regenerate site" : "Generate demo site"}
          pendingLabel="Building…"
          action={() => generateDemoAction(businessId, templateId)}
        />
        <ActionButton
          className={btn.secondary}
          label={alreadyEmailed ? "Email again" : "Email demo link"}
          pendingLabel="Sending…"
          confirm={alreadyEmailed ? "You've already emailed this business. Send again?" : undefined}
          action={() => sendDemoEmailAction(businessId)}
          disabled={optedOut}
          title={optedOut ? "Re-enable email on the business record first." : undefined}
        />
      </div>
      {!hasEmail && <p className="text-xs text-amber-700">Add an email address to this business before sending.</p>}
      {optedOut && <p className="text-xs text-red-600">This business opted out of emails. Re-enable email on the business record to send the demo link.</p>}

      {url && (
        <div className="border-t border-slate-100 pt-3 space-y-2">
          <ActionButton
            className={btn.small}
            label={published ? "Switch back to noindex demo" : "Mark as published (allow indexing)"}
            action={() => setDemoStatusAction(businessId, published ? "demo" : "published")}
          />
          <div className="flex flex-wrap gap-2">
            <ActionButton
              className={btn.small}
              label="Publish snapshot"
              pendingLabel="Publishing…"
              action={() => publishSiteForBusinessAction(businessId)}
            />
            <ActionButton
              className={btn.small}
              label="Go live"
              pendingLabel="Going live…"
              action={() => goLiveSiteForBusinessAction(businessId)}
            />
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Demos are hidden from search engines until you publish them. &quot;Go live&quot; creates an immutable snapshot and marks the business as won.
          </p>
        </div>
      )}
    </div>
  );
}
