# Feature: Import validation with duplicate review and email selection

## Requirements (EARS)

- While importing a CSV, when the text is analysed, the system shall detect rows with multiple email addresses and ask the user which address to use.
- While importing a CSV, when a row matches an existing business, the system shall show the likely match and ask whether to skip, fill empty fields, overwrite imported fields, or add as new.
- While importing a CSV, when two rows in the same file represent the same business, the system shall flag the later row as an in-file duplicate.
- While confirming an import, when the user submits decisions, the server shall re-parse the original CSV and validate every decision against the recomputed rows before writing anything.
- While updating a duplicate, when the user chose "fill empty fields", the system shall preserve all non-empty existing values; when they chose "overwrite", the system shall replace all recognised CSV fields, including clearing blanks.
- While importing, when a business has opted out of email, the system shall preserve that consent flag regardless of update mode.

## Decisions

- Match priority: exact email, then normalised name + city, then normalised name + website, then normalised name alone when unambiguous.
- Update modes are per row: `skip`, `update_fill`, `update_overwrite`, `create_new`.
- Email choice is per row. If more than one address is found, the first valid address is preselected; "No email" is also offered.
- In-file duplicates offer `skip` or `create_new` only (there is no existing record to update).
- Rows without issues are imported automatically; only rows needing attention appear in the review list.

## Architecture

### Frontend
- `ImportForm` becomes a two-step form: "Review import" then "Confirm import".
- Review cards show business name, CSV line, email radio choices, duplicate match details, and update-mode radios.
- Client state holds decisions keyed by row index; hidden fields submit the original CSV plus JSON decisions.
- Loading, error and success states are shown; changing the CSV after review requires a new review.

### Backend
- Server actions:
  - `analyzeImportAction(fd)` returns a serialisable preview.
  - `importAction(fd)` accepts `csv` and `decisions`, re-parses, validates, then inserts/updates.
- Service helpers in `businesses/csv.ts` and `businesses/service.ts`:
  - `extractEmails`, `normaliseName`, `normaliseWebsite`, `findImportMatch`.
  - `analyseImport(text)` and `importFromCsv(text, decisions?)`.
- Drizzle queries remain parameterised; updates target the matched business id.

### Security
- CRM routes already require HTTP Basic auth in production via the proxy; both server actions inherit that gate.
- All decisions are validated server-side against recomputed rows; unknown row indexes/actions are ignored.
- Email addresses are regex-validated before storage.
- React output encoding is used for all CSV-derived text; no raw HTML injection.
- Audit events are written to `activities` for imports, updates, and consent-affecting choices.
- No new public endpoints, so no new rate-limit surface.

## Implementation plan

- [x] Add parsing/normalisation/match helpers.
- [x] Add `analyseImport` and decision-aware `importFromCsv`.
- [x] Add `analyzeImportAction` and update `importAction`.
- [x] Rebuild `ImportForm` as a two-step review UI.
- [x] Update import page help text and README.
- [x] Run typecheck, lint, build, and a local smoke test.
