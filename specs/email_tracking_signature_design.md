# Email open tracking + shared signature design

## Goal

- Record when a client opens a CRM-sent email and surface it in the CRM (Outbox, dashboard, business detail).
- Add the supplied Phoenix Digital Scotland HTML signature to every outbound email, above the existing unsubscribe section on client-facing emails.
- Keep the existing one-click unsubscribe behaviour and `List-Unsubscribe` header unchanged.

## Design

### Tracking token

- `src/lib/email-open-token.ts` issues an HMAC-signed, non-expiring token containing `{ purpose: "email-open", businessId, nonce }`.
- Secret order: `EMAIL_OPEN_TOKEN_SECRET` → `REVIEW_TOKEN_SECRET` → `DEMO_MODULES_SECRET` → `CRON_SECRET` (production fails closed if none resolve), matching the unsubscribe token convention.
- `withCustomerEmailFooter()` creates the token, stores it on `ComposedEmail.trackingToken`, adds a 1×1 tracking pixel to the HTML, and returns the token so every send path can persist it on `email_logs`.

### Storage

- New `email_logs` columns: `tracking_token` (unique), `opened_at`, `open_count`.
- The public route `GET /api/email/open/[token]` verifies the signature, looks up the matching log, records the first open time, increments the count, and returns a transparent GIF with `no-store` headers.
- Invalid tokens return the same pixel without writing anything (no enumeration oracle).

### Signature

- `src/modules/email/signature.ts` embeds the table from `email-signature.html` as static, trusted HTML (the Docker runner only copies the standalone build, so the root HTML file cannot be read at runtime).
- `withEmailSignature()` appends the signature once, with a plain-text fallback. Customer emails call it before the unsubscribe footer is appended, so the signature sits above the opt-out section. Internal notifications and the SMTP test email call it directly and do not gain an unsubscribe footer.

### CRM display

- `EmailStatus` shows `Opened` instead of `Sent` when `opened_at` is set, with the open time/count shown alongside.
- Outbox, dashboard recent emails, and business detail emails use the shared component.

## Security notes

- Tracking route is public by design and added to the proxy public-path allowlist; it accepts only a signed token and performs a parameterised DB lookup.
- The pixel response is non-cacheable and contains no recipient data.
- Internal agency notifications keep their existing no-unsubscribe behaviour; the signature does not change consent handling.
