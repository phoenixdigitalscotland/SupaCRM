"use client";

import { useActionState } from "react";
import type { Business, Category } from "@/db/schema";
import { saveBusinessAction } from "@/modules/businesses/actions";
import { btn, Field, inputCls, Notice } from "./ui";

export default function BusinessForm({
  business,
  categories,
}: {
  business?: Business;
  categories: Category[];
}) {
  const [state, formAction, pending] = useActionState(saveBusinessAction, null);
  const b = business;

  return (
    <form action={formAction} className="space-y-6">
      {b && <input type="hidden" name="id" value={b.id} />}

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-semibold text-slate-900">Core details</legend>
        <Field label="Business name *">
          <input name="name" required defaultValue={b?.name} className={inputCls} placeholder="Riverside Plumbing" />
        </Field>
        <Field label="Business type" hint="Decides which website template is used.">
          <select name="category" defaultValue={b?.category ?? "general"} className={inputCls}>
            {categories.map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}
          </select>
        </Field>
        <Field label="Contact name">
          <input name="contactName" defaultValue={b?.contactName} className={inputCls} placeholder="Sam Taylor" />
        </Field>
        <Field label="Email address" hint="Where the demo link will be sent.">
          <input name="email" type="email" defaultValue={b?.email} className={inputCls} placeholder="sam@riverside.co.uk" />
        </Field>
        <Field label="Phone">
          <input name="phone" defaultValue={b?.phone} className={inputCls} placeholder="0117 496 0123" />
        </Field>
        <Field label="Current website">
          <input name="website" defaultValue={b?.website} className={inputCls} placeholder="https://" />
        </Field>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <legend className="mb-2 text-sm font-semibold text-slate-900">Location</legend>
        <Field label="Street address" className="lg:col-span-3">
          <input name="address" defaultValue={b?.address} className={inputCls} />
        </Field>
        <Field label="City / town"><input name="city" defaultValue={b?.city} className={inputCls} /></Field>
        <Field label="State / county"><input name="region" defaultValue={b?.region} className={inputCls} /></Field>
        <Field label="Postcode / ZIP"><input name="postcode" defaultValue={b?.postcode} className={inputCls} /></Field>
        <Field label="Country"><input name="country" defaultValue={b?.country} className={inputCls} /></Field>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-semibold text-slate-900">Website content (optional — templates fill the gaps)</legend>
        <Field label="Tagline" className="sm:col-span-2" hint="Replaces the template's hero subheading.">
          <input name="tagline" defaultValue={b?.tagline} className={inputCls} placeholder="Fast, friendly plumbing across Bristol" />
        </Field>
        <Field label="About / description" className="sm:col-span-2">
          <textarea name="description" rows={3} defaultValue={b?.description} className={inputCls} />
        </Field>
        <Field label="Services (one per line)" hint="Replaces the template's default services.">
          <textarea name="services" rows={5} defaultValue={b?.services.join("\n")} className={inputCls} placeholder={"Boiler repair\nBathroom fitting\nEmergency call-outs"} />
        </Field>
        <Field label="Opening hours (one per line)">
          <textarea name="hours" rows={5} defaultValue={b?.hours} className={inputCls} placeholder={"Mon–Fri: 9am – 5pm\nSat: 10am – 2pm"} />
        </Field>
        <Field label="Facebook"><input name="facebook" defaultValue={b?.facebook} className={inputCls} placeholder="https://facebook.com/…" /></Field>
        <Field label="Instagram"><input name="instagram" defaultValue={b?.instagram} className={inputCls} placeholder="@handle" /></Field>
      </fieldset>

      <Field label="Internal notes">
        <textarea name="notes" rows={3} defaultValue={b?.notes} className={inputCls} />
      </Field>

      <div className="flex flex-wrap items-center gap-3">
        <button className={btn.primary} disabled={pending} type="submit">
          {pending ? "Saving…" : b ? "Save changes" : "Create business"}
        </button>
        {state && <Notice ok={state.ok}>{state.message}</Notice>}
      </div>
    </form>
  );
}
