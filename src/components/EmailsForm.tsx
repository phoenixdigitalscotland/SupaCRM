"use client";

import { useActionState } from "react";
import { saveEmailTemplatesAction } from "@/modules/emails/actions";
import type { AppSettings } from "@/modules/settings/service";
import { btn, Card, Field, inputCls, Notice } from "./ui";

type EmailTemplates = Pick<
  AppSettings,
  | "emailSubject" | "emailBody"
  | "followupEmailSubject" | "followupEmailBody"
  | "liveEmailSubject" | "liveEmailBody"
  | "changesEmailSubject" | "changesEmailBody"
  | "reviewEmailSubject" | "reviewEmailBody"
  | "wonEmailSubject" | "wonEmailBody"
  | "contractTemplate" | "invoiceTemplate"
>;

const COMMON_TOKENS = "{{business}} {{contact}} {{agency}} {{city}} {{date}}";
const LINK_TOKENS = "{{link}} {{url}}";
const INVOICE_TOKENS = "{{invoiceNumber}}";
const ADDON_TOKENS = "{{addons}} {{addons_total}} {{base_price}} {{total}} {{addons_count}}";

const PAIRED = [
  {
    title: "Demo outreach",
    description: "The first email sent with a newly generated demo website.",
    subject: "emailSubject" as const,
    body: "emailBody" as const,
    tokens: LINK_TOKENS,
  },
  {
    title: "Follow-up",
    description: "Automatic reminder from the follow-up cron.",
    subject: "followupEmailSubject" as const,
    body: "followupEmailBody" as const,
    tokens: LINK_TOKENS,
  },
  {
    title: "Live site",
    description: "Sent when a site goes live.",
    subject: "liveEmailSubject" as const,
    body: "liveEmailBody" as const,
    tokens: LINK_TOKENS,
  },
  {
    title: "Changes applied",
    description: "Sent after a customization request is applied.",
    subject: "changesEmailSubject" as const,
    body: "changesEmailBody" as const,
    tokens: LINK_TOKENS,
  },
  {
    title: "Review request",
    description: "The private approval link sent to the client.",
    subject: "reviewEmailSubject" as const,
    body: "reviewEmailBody" as const,
    tokens: LINK_TOKENS,
  },
  {
    title: "Won client — contract & invoice",
    description: "Manual email with the generated PDFs attached.",
    subject: "wonEmailSubject" as const,
    body: "wonEmailBody" as const,
    tokens: `${LINK_TOKENS} ${INVOICE_TOKENS} ${ADDON_TOKENS}`,
  },
];

const DOCUMENTS = [
  {
    title: "Contract template",
    description: "Text for the attached contract PDF. Add your own fees and payment terms.",
    key: "contractTemplate" as const,
    tokens: `${INVOICE_TOKENS} ${ADDON_TOKENS}`,
  },
  {
    title: "Invoice template",
    description: "Text for the attached invoice PDF. Add your own line items and totals.",
    key: "invoiceTemplate" as const,
    tokens: `${INVOICE_TOKENS} ${ADDON_TOKENS}`,
  },
];

export default function EmailsForm({ s }: { s: EmailTemplates }) {
  const [state, action, pending] = useActionState(saveEmailTemplatesAction, null);

  return (
    <form action={action} className="space-y-6">
      <Notice ok>
        Every customer-facing email automatically includes a one-click unsubscribe link. Internal agency
        notifications do not. Businesses who opt out receive no automated emails until you re-enable them.
      </Notice>

      {PAIRED.map((group) => (
        <Card key={group.subject} title={group.title} description={group.description}>
          <div className="space-y-4">
            <Field label="Subject">
              <input name={group.subject} defaultValue={s[group.subject]} className={inputCls} />
            </Field>
            <Field
              label="Body"
              hint={`Available tokens: ${COMMON_TOKENS} ${group.tokens}`}
            >
              <textarea name={group.body} rows={12} defaultValue={s[group.body]} className={inputCls} />
            </Field>
          </div>
        </Card>
      ))}

      {DOCUMENTS.map((doc) => (
        <Card key={doc.key} title={doc.title} description={doc.description}>
          <Field label="Document text" hint={`Available tokens: ${COMMON_TOKENS} ${doc.tokens}`}>
            <textarea name={doc.key} rows={16} defaultValue={s[doc.key]} className={inputCls} />
          </Field>
        </Card>
      ))}

      <div className="flex flex-wrap items-center gap-3">
        <button className={btn.primary} disabled={pending} type="submit">
          {pending ? "Saving…" : "Save email templates"}
        </button>
        {state && <Notice ok={state.ok}>{state.message}</Notice>}
      </div>
    </form>
  );
}
