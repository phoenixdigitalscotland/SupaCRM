"use client";

import { useActionState, useState } from "react";
import { saveSettingsAction, sendTestEmailAction, testSmtpAction } from "@/modules/settings/actions";
import type { AppSettings } from "@/modules/settings/service";
import ActionButton from "./ActionButton";
import { btn, Card, Field, inputCls, Notice } from "./ui";

type Public = Omit<AppSettings, "smtpPass">;

export default function SettingsForm({ s, hasPassword }: { s: Public; hasPassword: boolean }) {
  const [state, action, pending] = useActionState(saveSettingsAction, null);
  const [testTo, setTestTo] = useState("");

  return (
    <div className="space-y-6">
      <form action={action} className="space-y-6">
        <Card title="Your business" description="Used in outreach emails and the demo-site banner.">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Company / sender name"><input name="agencyName" defaultValue={s.agencyName} className={inputCls} /></Field>
            <Field label="Reply-to email"><input name="agencyEmail" type="email" defaultValue={s.agencyEmail} className={inputCls} placeholder="you@agency.com" /></Field>
            <Field label="Phone"><input name="agencyPhone" defaultValue={s.agencyPhone} className={inputCls} /></Field>
            <Field label="Website URL" hint="Used for the footer “Built by …” link."><input name="agencyWebsite" type="url" defaultValue={s.agencyWebsite} className={inputCls} placeholder="https://youragency.com" /></Field>
          </div>
        </Card>

        <Card title="SMTP email" description="Any SMTP provider works — Postmark, SendGrid, Amazon SES, Mailgun, Gmail app-password, your own server…">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="SMTP host"><input name="smtpHost" defaultValue={s.smtpHost} className={inputCls} placeholder="smtp.example.com" /></Field>
            <Field label="Port"><input name="smtpPort" defaultValue={s.smtpPort} className={inputCls} placeholder="587" /></Field>
            <Field label="Username"><input name="smtpUser" defaultValue={s.smtpUser} className={inputCls} autoComplete="off" /></Field>
            <Field label="Password" hint={hasPassword ? "A password is saved. Leave blank to keep it." : undefined}>
              <input name="smtpPass" type="password" className={inputCls} autoComplete="new-password" placeholder={hasPassword ? "••••••••" : ""} />
            </Field>
            <Field label="“From” address" hint='e.g. Acme Web <hello@acme.com>'>
              <input name="mailFrom" defaultValue={s.mailFrom} className={inputCls} placeholder="Acme Web <hello@acme.com>" />
            </Field>
            <label className="flex items-center gap-2 self-end pb-2 text-sm text-slate-700">
              <input type="checkbox" name="smtpSecure" defaultChecked={s.smtpSecure} />
              Use SSL/TLS from the start (port 465)
            </label>
          </div>
        </Card>

        <Card title="Demo site hosting" description="Controls the link that's generated and emailed.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Public base URL" hint="Where this app is reachable, e.g. https://app.acme.com. Auto-detected if blank.">
              <input name="publicBaseUrl" defaultValue={s.publicBaseUrl} className={inputCls} placeholder="https://app.acme.com" />
            </Field>
            <Field label="Wildcard sites domain (optional)" hint="With *.demos.acme.com pointing at this app, every demo gets its own subdomain. Also set SITES_ROOT_DOMAIN in the environment.">
              <input name="sitesRootDomain" defaultValue={s.sitesRootDomain} className={inputCls} placeholder="demos.acme.com" />
            </Field>
          </div>
        </Card>

        <Card title="Outreach email template" description="Tokens: {{business}} {{contact}} {{agency}} {{link}} {{city}}">
          <div className="space-y-4">
            <Field label="Subject"><input name="emailSubject" defaultValue={s.emailSubject} className={inputCls} /></Field>
            <Field label="Body"><textarea name="emailBody" rows={12} defaultValue={s.emailBody} className={inputCls} /></Field>
          </div>
        </Card>

        <div className="flex flex-wrap items-center gap-3">
          <button className={btn.primary} disabled={pending} type="submit">{pending ? "Saving…" : "Save settings"}</button>
          {state && <Notice ok={state.ok}>{state.message}</Notice>}
        </div>
      </form>

      <Card title="Test your email setup" description="Save your settings first, then verify the connection.">
        <div className="flex flex-wrap items-start gap-3">
          <ActionButton className={btn.secondary} label="Test SMTP connection" pendingLabel="Connecting…" action={testSmtpAction} />
          <div className="flex flex-wrap items-start gap-2">
            <input
              type="email"
              value={testTo}
              onChange={(e) => setTestTo(e.target.value)}
              className={`${inputCls} w-64`}
              placeholder="you@example.com"
              aria-label="Send test email to"
            />
            <ActionButton className={btn.secondary} label="Send test email" pendingLabel="Sending…" action={() => sendTestEmailAction(testTo)} />
          </div>
        </div>
      </Card>
    </div>
  );
}
