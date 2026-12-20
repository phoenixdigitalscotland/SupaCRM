export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Tiny dependency-free CSV/TSV parser (handles quotes, escaped quotes, CRLF). */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = [",", "\t", ";"].reduce(
    (best, d) => (firstLine.split(d).length > firstLine.split(best).length ? d : best),
    ",",
  );

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          cell += '"';
          i++;
        } else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && clean[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== "")) rows.push(row);
  return rows;
}

export type ImportField =
  | "name"
  | "category"
  | "email"
  | "phone"
  | "contactName"
  | "website"
  | "address"
  | "city"
  | "region"
  | "postcode"
  | "country"
  | "services"
  | "description"
  | "tagline"
  | "hours"
  | "facebook"
  | "instagram"
  | "notes";

/** Header aliases -> field. Extend this map to support more spreadsheet column names. */
const HEADER_ALIASES: Record<ImportField, string[]> = {
  name: ["name", "company", "business", "business name", "company name"],
  category: ["category", "type", "business type", "industry", "sector"],
  email: ["email", "e-mail", "email address", "contact email"],
  phone: ["phone", "telephone", "tel", "mobile", "phone number"],
  contactName: ["contact", "contact name", "owner", "person", "first name"],
  website: ["website", "url", "current website"],
  address: ["address", "street", "street address", "address 1"],
  city: ["city", "town", "suburb"],
  region: ["state", "county", "province", "region"],
  postcode: ["postcode", "zip", "zip code", "postal code", "post code"],
  country: ["country"],
  services: ["services", "offerings"],
  description: ["description", "about", "bio"],
  tagline: ["tagline", "slogan"],
  hours: ["hours", "opening hours"],
  facebook: ["facebook"],
  instagram: ["instagram"],
  notes: ["notes", "note", "comments"],
};

const DEFAULT_ORDER: ImportField[] = ["name", "category", "email", "phone", "city"];

/**
 * Pull every email address out of a cell. Real exports often put several addresses
 * in one field, separated by commas, semicolons, slashes, spaces or words like "or".
 */
export function extractEmails(value: string | undefined): string[] {
  const found = (value ?? "").match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) ?? [];
  return [...new Set(found.map((email) => email.trim().toLowerCase()))];
}

export function mapRows(rows: string[][]): { records: Partial<Record<ImportField, string>>[]; hasHeader: boolean } {
  if (rows.length === 0) return { records: [], hasHeader: false };
  const lookup = new Map<string, ImportField>();
  for (const [field, aliases] of Object.entries(HEADER_ALIASES) as [ImportField, string[]][]) {
    for (const a of aliases) lookup.set(a, field);
  }
  const first = rows[0].map((c) => c.trim().toLowerCase());
  const mapped = first.map((h) => lookup.get(h));
  const hasHeader = mapped.some(Boolean) && !first.some((c) => c.includes("@"));
  const columns: (ImportField | undefined)[] = hasHeader ? mapped : DEFAULT_ORDER;
  const dataRows = hasHeader ? rows.slice(1) : rows;

  const records = dataRows.map((r) => {
    const rec: Partial<Record<ImportField, string>> = {};
    columns.forEach((field, i) => {
      if (field && r[i] !== undefined) rec[field] = r[i].trim();
    });
    return rec;
  });
  return { records, hasHeader };
}
