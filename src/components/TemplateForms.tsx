"use client";

import { useActionState } from "react";
import { createCategoryAction, createTemplateVariantAction } from "@/modules/templates/actions";
import { LAYOUTS } from "@/templates/types";
import { btn, Card, Field, inputCls, Notice } from "./ui";

type Opt = { id: string; name: string };

export function AddCategoryForm({ templates }: { templates: Opt[] }) {
  const [state, action, pending] = useActionState(createCategoryAction, null);
  return (
    <Card title="Add a business category" description="Create a new CRM category and link it to any template.">
      <form action={action} className="grid gap-4 sm:grid-cols-2">
        <Field label="Category name"><input name="label" required className={inputCls} placeholder="Wedding Venue" /></Field>
        <Field label="Template">
          <select name="templateId" className={inputCls}>
            {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </Field>
        <Field label="Import aliases (comma separated)" hint="Words in a CSV that should map to this category." className="sm:col-span-2">
          <input name="aliases" className={inputCls} placeholder="wedding venues, barn venue, function room" />
        </Field>
        <div className="flex items-center gap-3 sm:col-span-2">
          <button className={btn.primary} disabled={pending} type="submit">{pending ? "Adding…" : "Add category"}</button>
          {state && <Notice ok={state.ok}>{state.message}</Notice>}
        </div>
      </form>
    </Card>
  );
}

export function AddVariantForm({ templates }: { templates: Opt[] }) {
  const [state, action, pending] = useActionState(createTemplateVariantAction, null);
  return (
    <Card title="Create a template variant" description="Start from a built-in template and change its look and headline — no code needed.">
      <form action={action} className="grid gap-4 sm:grid-cols-2">
        <Field label="Template name"><input name="name" required className={inputCls} placeholder="Luxury Barber — Gold" /></Field>
        <Field label="Based on">
          <select name="baseTemplateId" className={inputCls}>
            {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </Field>
        <Field label="Layout">
          <select name="layout" className={inputCls} defaultValue="">
            <option value="">Keep base layout</option>
            {LAYOUTS.map((l) => <option key={l.id} value={l.id}>{l.label} — {l.description}</option>)}
          </select>
        </Field>
        <Field label="Description"><input name="description" className={inputCls} placeholder="Gold-accent variant for premium shops" /></Field>
        <Field label="Primary colour">
          <input name="primary" type="color" defaultValue="#4338ca" className="h-10 w-full cursor-pointer rounded-lg border border-slate-300 bg-white p-1" />
        </Field>
        <Field label="Accent colour">
          <input name="accent" type="color" defaultValue="#f59e0b" className="h-10 w-full cursor-pointer rounded-lg border border-slate-300 bg-white p-1" />
        </Field>
        <Field label="Hero image URL (optional)" className="sm:col-span-2" hint="Any direct image link (Pexels, Unsplash, your own).">
          <input name="heroImage" className={inputCls} placeholder="https://images.pexels.com/photos/…" />
        </Field>
        <Field label="Hero eyebrow (optional)"><input name="eyebrow" className={inputCls} /></Field>
        <Field label="Call-to-action label (optional)"><input name="ctaPrimary" className={inputCls} placeholder="Book now" /></Field>
        <Field label="Headline (optional)" className="sm:col-span-2" hint="Tokens: {{name}} {{city}} {{inCity}} {{category}}">
          <input name="headline" className={inputCls} placeholder="The finest cuts{{inCity}}" />
        </Field>
        <Field label="Subheadline (optional)" className="sm:col-span-2">
          <textarea name="subheadline" rows={2} className={inputCls} />
        </Field>
        <div className="flex items-center gap-3 sm:col-span-2">
          <button className={btn.primary} disabled={pending} type="submit">{pending ? "Creating…" : "Create template"}</button>
          {state && <Notice ok={state.ok}>{state.message}</Notice>}
        </div>
      </form>
    </Card>
  );
}
