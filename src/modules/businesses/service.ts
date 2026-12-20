import { and, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import {
  activities,
  businesses,
  demoSites,
  emailLogs,
  type Business,
  type BusinessStatus,
  type NewBusiness,
} from "@/db/schema";
import { listCategories, matchCategory } from "@/modules/templates/service";
import { EMAIL_RE, extractEmails, mapRows, parseCsv, type ImportField } from "./csv";

export type BusinessInput = Partial<Record<ImportField, string>> & { status?: BusinessStatus };

function toRow(input: BusinessInput): Omit<NewBusiness, "id"> {
  const s = (v: string | undefined) => (v ?? "").trim();
  const services = s(input.services)
    .split(/[\n;|]+/)
    .map((x) => x.trim())
    .filter(Boolean);
  return {
    name: s(input.name),
    category: s(input.category) || "general",
    contactName: s(input.contactName),
    email: s(input.email).toLowerCase(),
    phone: s(input.phone),
    website: s(input.website),
    address: s(input.address),
    city: s(input.city),
    region: s(input.region),
    postcode: s(input.postcode),
    country: s(input.country),
    tagline: s(input.tagline),
    description: s(input.description),
    services,
    hours: s(input.hours),
    facebook: s(input.facebook),
    instagram: s(input.instagram),
    notes: s(input.notes),
    ...(input.status ? { status: input.status } : {}),
  };
}

export async function createBusiness(input: BusinessInput): Promise<Business> {
  const row = toRow(input);
  if (!row.name) throw new Error("Business name is required");
  const [created] = await db.insert(businesses).values(row).returning();
  await db.insert(activities).values({ businessId: created.id, type: "created", message: "Added to the CRM." });
  return created;
}

export async function updateBusiness(id: number, input: BusinessInput): Promise<Business> {
  const row = toRow(input);
  if (!row.name) throw new Error("Business name is required");
  const [updated] = await db
    .update(businesses)
    .set({ ...row, updatedAt: new Date() })
    .where(eq(businesses.id, id))
    .returning();
  return updated;
}

export async function deleteBusinesses(ids: number[]) {
  if (ids.length) await db.delete(businesses).where(inArray(businesses.id, ids));
}

export async function setStatus(id: number, status: BusinessStatus) {
  await db.update(businesses).set({ status, updatedAt: new Date() }).where(eq(businesses.id, id));
  await db.insert(activities).values({ businessId: id, type: "status", message: `Status changed to “${status.replace("_", " ")}”.` });
}

export async function addNote(id: number, message: string) {
  await db.insert(activities).values({ businessId: id, type: "note", message });
}

export async function setEmailOptOut(id: number, optedOut: boolean): Promise<void> {
  await db
    .update(businesses)
    .set({ emailOptedOutAt: optedOut ? new Date() : null, updatedAt: new Date() })
    .where(eq(businesses.id, id));
  await db.insert(activities).values({
    businessId: id,
    type: "consent",
    message: optedOut ? "Opted out of CRM emails." : "Email marketing re-enabled by admin.",
  });
}

export interface ListParams {
  q?: string;
  category?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}

export interface BusinessListItem extends Business {
  demoSlug: string | null;
  demoViews: number;
  demoStatus: string | null;
  emailsSent: number;
  lastEmailAt: Date | null;
}

export async function listBusinesses(params: ListParams) {
  const pageSize = params.pageSize ?? 25;
  const page = Math.max(1, params.page ?? 1);
  const conds: SQL[] = [];
  if (params.q) {
    const like = `%${params.q}%`;
    conds.push(
      or(
        ilike(businesses.name, like),
        ilike(businesses.email, like),
        ilike(businesses.city, like),
        ilike(businesses.contactName, like),
      )!,
    );
  }
  if (params.category) conds.push(eq(businesses.category, params.category));
  if (params.status) conds.push(eq(businesses.status, params.status as BusinessStatus));
  const where = conds.length ? and(...conds) : undefined;

  const [{ total }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(businesses)
    .where(where);

  const rows = await db
    .select()
    .from(businesses)
    .where(where)
    .orderBy(desc(businesses.createdAt), desc(businesses.id))
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  const ids = rows.map((r) => r.id);
  const demos = ids.length ? await db.select().from(demoSites).where(inArray(demoSites.businessId, ids)) : [];
  const mail = ids.length
    ? await db
        .select({
          businessId: emailLogs.businessId,
          sent: sql<number>`count(*) filter (where ${emailLogs.status} = 'sent')::int`,
          last: sql<Date | null>`max(${emailLogs.createdAt}) filter (where ${emailLogs.status} = 'sent')`,
        })
        .from(emailLogs)
        .where(inArray(emailLogs.businessId, ids))
        .groupBy(emailLogs.businessId)
    : [];

  const items: BusinessListItem[] = rows.map((b) => {
    const d = demos.find((x) => x.businessId === b.id);
    const m = mail.find((x) => x.businessId === b.id);
    return {
      ...b,
      demoSlug: d?.slug ?? null,
      demoViews: d?.views ?? 0,
      demoStatus: d?.status ?? null,
      emailsSent: m?.sent ?? 0,
      lastEmailAt: m?.last ? new Date(m.last) : null,
    };
  });

  return { items, total, page, pageSize, pages: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function getBusiness(id: number) {
  const [business] = await db.select().from(businesses).where(eq(businesses.id, id));
  if (!business) return null;
  const [demo] = await db.select().from(demoSites).where(eq(demoSites.businessId, id));
  const emails = await db.select().from(emailLogs).where(eq(emailLogs.businessId, id)).orderBy(desc(emailLogs.createdAt));
  const timeline = await db
    .select()
    .from(activities)
    .where(eq(activities.businessId, id))
    .orderBy(desc(activities.createdAt), desc(activities.id))
    .limit(40);
  return { business, demo: demo ?? null, emails, timeline };
}

export type DuplicateAction = "skip" | "update_fill" | "update_overwrite" | "create_new";
export type ImportDecision = { email?: string; action?: DuplicateAction };
export type ImportDecisions = Record<number, ImportDecision>;

export interface ImportDuplicate {
  businessId?: number;
  name: string;
  email: string;
  city: string;
  website: string;
  reason: "email" | "name_city" | "name_website" | "name" | "in_file";
  /** CSV row index for in-file duplicates. */
  rowIndex?: number;
  /** Set when several existing businesses share the same normalised name. */
  matchCount?: number;
}

export interface ImportPreviewRow {
  index: number;
  line: number;
  name: string;
  emailCandidates: string[];
  selectedEmail: string;
  match: ImportDuplicate | null;
  invalidEmails: string[];
  warnings: string[];
}

export interface ImportPreview {
  totalRows: number;
  autoImportRows: number;
  skippedRows: number;
  attentionRows: ImportPreviewRow[];
  warnings: string[];
}

export interface ImportSummary {
  created: number;
  updated: number;
  skipped: number;
  warnings: string[];
}

interface ExistingBusiness {
  id: number;
  name: string;
  email: string;
  city: string;
  website: string;
}

interface ExistingIndex {
  byEmail: Map<string, ExistingBusiness[]>;
  byNameCity: Map<string, ExistingBusiness[]>;
  byNameWebsite: Map<string, ExistingBusiness[]>;
  byName: Map<string, ExistingBusiness[]>;
}

interface PreparedRow {
  index: number;
  line: number;
  name: string;
  input: BusinessInput;
  row: Omit<NewBusiness, "id">;
  emailCandidates: string[];
  invalidEmails: string[];
  selectedEmail: string;
  match: ImportDuplicate | null;
  warnings: string[];
}

interface PreparedImport {
  totalRows: number;
  skippedRows: number;
  rows: PreparedRow[];
  warnings: string[];
}

function normaliseText(value: string | undefined): string {
  return (value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function normaliseName(value: string | undefined): string {
  const plain = normaliseText(value);
  const withoutSuffix = plain
    .replace(/\b(ltd|limited|llc|inc|plc)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return withoutSuffix || plain;
}

function normaliseWebsite(value: string | undefined): string {
  return (value ?? "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/+$/, "");
}

function buildIndex(rows: ExistingBusiness[]): ExistingIndex {
  const index: ExistingIndex = {
    byEmail: new Map(),
    byNameCity: new Map(),
    byNameWebsite: new Map(),
    byName: new Map(),
  };
  const add = (map: Map<string, ExistingBusiness[]>, key: string, row: ExistingBusiness) => {
    if (!key) return;
    const list = map.get(key) ?? [];
    list.push(row);
    map.set(key, list);
  };
  for (const row of rows) {
    const name = normaliseName(row.name);
    const city = normaliseText(row.city);
    const website = normaliseWebsite(row.website);
    add(index.byEmail, row.email.trim().toLowerCase(), row);
    if (city) add(index.byNameCity, `${name}|${city}`, row);
    if (website) add(index.byNameWebsite, `${name}|${website}`, row);
    add(index.byName, name, row);
  }
  return index;
}

function asDuplicate(row: ExistingBusiness, reason: ImportDuplicate["reason"], matchCount = 1): ImportDuplicate {
  return {
    businessId: row.id,
    name: row.name,
    email: row.email,
    city: row.city,
    website: row.website,
    reason,
    matchCount,
  };
}

function findImportMatch(
  name: string,
  emails: string[],
  city: string,
  website: string,
  index: ExistingIndex,
): ImportDuplicate | null {
  for (const email of emails) {
    const hit = index.byEmail.get(email.toLowerCase())?.[0];
    if (hit) return asDuplicate(hit, "email");
  }

  const nameKey = normaliseName(name);
  if (!nameKey) return null;

  const cityHits = index.byNameCity.get(`${nameKey}|${normaliseText(city)}`);
  if (cityHits?.length) return asDuplicate(cityHits[0], "name_city", cityHits.length);

  const websiteHits = index.byNameWebsite.get(`${nameKey}|${normaliseWebsite(website)}`);
  if (websiteHits?.length) return asDuplicate(websiteHits[0], "name_website", websiteHits.length);

  const nameHits = index.byName.get(nameKey);
  if (nameHits?.length) return asDuplicate(nameHits[0], "name", nameHits.length);

  return null;
}

/** Parse and flag issues without writing anything. */
async function prepareImport(text: string): Promise<PreparedImport> {
  const { records } = mapRows(parseCsv(text));
  const [cats, existing] = await Promise.all([
    listCategories(),
    db
      .select({
        id: businesses.id,
        name: businesses.name,
        email: businesses.email,
        city: businesses.city,
        website: businesses.website,
      })
      .from(businesses),
  ]);
  const index = buildIndex(existing);
  const warnings: string[] = [];
  const rows: PreparedRow[] = [];
  let skippedRows = 0;

  records.forEach((rec, i) => {
    const line = i + 2;
    if (!rec.name?.trim()) {
      skippedRows++;
      warnings.push(`Row ${line}: missing business name — skipped.`);
      return;
    }

    const emailCandidates = extractEmails(rec.email);
    const invalidEmails = emailCandidates.filter((email) => !EMAIL_RE.test(email));
    const selectedEmail = emailCandidates.find((email) => EMAIL_RE.test(email)) ?? "";
    const input: BusinessInput = {
      ...rec,
      category: matchCategory(rec.category ?? "", cats),
      email: selectedEmail,
    };
    const row = toRow(input);
    const rowWarnings: string[] = [];
    if (emailCandidates.length > 1) {
      rowWarnings.push(`${emailCandidates.length} email addresses found — choose which one to use.`);
    }
    if (invalidEmails.length) {
      rowWarnings.push(`Ignored invalid email address${invalidEmails.length === 1 ? "" : "es"}: ${invalidEmails.join(", ")}.`);
    }

    const match = findImportMatch(row.name ?? "", emailCandidates, row.city ?? "", row.website ?? "", index);
    if (match?.matchCount && match.matchCount > 1) {
      rowWarnings.push(`Several existing businesses share this name; showing the first match.`);
    }

    rows.push({
      index: i,
      line,
      name: row.name ?? "",
      input,
      row,
      emailCandidates,
      invalidEmails,
      selectedEmail,
      match,
      warnings: rowWarnings,
    });
  });

  const seenByEmail = new Map<string, PreparedRow>();
  const seenByNameCity = new Map<string, PreparedRow[]>();
  const seenByNameWebsite = new Map<string, PreparedRow[]>();
  const seenByName = new Map<string, PreparedRow[]>();
  const addSeen = (map: Map<string, PreparedRow[]>, key: string, row: PreparedRow) => {
    if (!key) return;
    const list = map.get(key) ?? [];
    if (!list.includes(row)) list.push(row);
    map.set(key, list);
  };

  for (const prepared of rows) {
    let earlier: PreparedRow | undefined;
    let matchCount: number | undefined;

    for (const email of prepared.emailCandidates) {
      const hit = seenByEmail.get(email);
      if (hit) {
        earlier = hit;
        break;
      }
    }

    const nameKey = normaliseName(prepared.name);
    const cityKey = normaliseText(prepared.row.city);
    const websiteKey = normaliseWebsite(prepared.row.website);
    if (!earlier && nameKey && cityKey) {
      earlier = seenByNameCity.get(`${nameKey}|${cityKey}`)?.[0];
    }
    if (!earlier && nameKey && websiteKey) {
      earlier = seenByNameWebsite.get(`${nameKey}|${websiteKey}`)?.[0];
    }
    if (!earlier && nameKey) {
      const hits = seenByName.get(nameKey) ?? [];
      earlier = hits[0];
      if (hits.length > 1) {
        matchCount = hits.length;
        prepared.warnings.push("Several rows in this file share this name; showing the first match.");
      }
    }

    if (earlier) {
      prepared.match = {
        name: earlier.name,
        email: earlier.selectedEmail,
        city: earlier.row.city ?? "",
        website: earlier.row.website ?? "",
        reason: "in_file",
        rowIndex: earlier.index,
        matchCount,
      };
      prepared.warnings.push(`Looks like the same business as row ${earlier.line} in this file.`);
    }

    for (const email of prepared.emailCandidates) {
      if (!seenByEmail.has(email)) seenByEmail.set(email, prepared);
    }
    if (nameKey && cityKey) addSeen(seenByNameCity, `${nameKey}|${cityKey}`, prepared);
    if (nameKey && websiteKey) addSeen(seenByNameWebsite, `${nameKey}|${websiteKey}`, prepared);
    if (nameKey) addSeen(seenByName, nameKey, prepared);
  }

  return { totalRows: records.length, skippedRows, rows, warnings };
}

/** Return only the rows that need a human decision. */
export async function analyseImport(text: string): Promise<ImportPreview> {
  const prepared = await prepareImport(text);
  const attentionRows = prepared.rows
    .filter((row) => row.emailCandidates.length > 1 || row.match)
    .map<ImportPreviewRow>((row) => ({
      index: row.index,
      line: row.line,
      name: row.name,
      emailCandidates: row.emailCandidates,
      selectedEmail: row.selectedEmail,
      match: row.match,
      invalidEmails: row.invalidEmails ?? [],
      warnings: row.warnings,
    }));
  return {
    totalRows: prepared.totalRows,
    autoImportRows: prepared.rows.length - attentionRows.length,
    skippedRows: prepared.skippedRows,
    attentionRows,
    warnings: prepared.warnings,
  };
}

function resolveEmail(row: PreparedRow, decision: ImportDecision, warnings: string[]): string {
  if (decision.email === undefined) return row.selectedEmail;
  const requested = String(decision.email).trim().toLowerCase();
  if (!requested) return "";
  if (!row.emailCandidates.includes(requested)) {
    warnings.push(`Row ${row.line}: chosen email wasn't in the CSV — kept ${row.selectedEmail || "no email"}.`);
    return row.selectedEmail;
  }
  if (!EMAIL_RE.test(requested)) {
    warnings.push(`Row ${row.line}: chosen email is invalid — imported without an email address.`);
    return "";
  }
  return requested;
}

function resolveAction(row: PreparedRow, decision: ImportDecision, warnings: string[]): DuplicateAction {
  if (!row.match) return "create_new";
  const allowed: DuplicateAction[] =
    row.match.reason === "in_file"
      ? ["skip", "create_new"]
      : ["skip", "update_fill", "update_overwrite", "create_new"];
  if (decision.action && allowed.includes(decision.action)) return decision.action;
  if (decision.action) {
    warnings.push(`Row ${row.line}: that update option isn't valid for this match — skipped.`);
  }
  return "skip";
}

/** Only overwrite fields that actually have a value in the CSV. */
function fillPatch(input: BusinessInput): Partial<NewBusiness> {
  const row = toRow(input);
  const patch: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (key === "status" && !input.status) continue;
    if (key === "category" && !input.category?.trim()) continue;
    if (typeof value === "string" && value === "") continue;
    if (Array.isArray(value) && value.length === 0) continue;
    patch[key] = value;
  }
  return patch as Partial<NewBusiness>;
}

/** Import businesses from pasted/uploaded CSV text, applying reviewed decisions. */
export async function importFromCsv(text: string, decisions: ImportDecisions = {}): Promise<ImportSummary> {
  const prepared = await prepareImport(text);
  const summary: ImportSummary = {
    created: 0,
    updated: 0,
    skipped: prepared.skippedRows,
    warnings: [...prepared.warnings],
  };
  const toInsert: Omit<NewBusiness, "id">[] = [];

  for (const row of prepared.rows) {
    const decision = decisions[row.index] ?? {};
    const email = resolveEmail(row, decision, summary.warnings);
    const input: BusinessInput = { ...row.input, email };
    const action = resolveAction(row, decision, summary.warnings);

    if (row.match) {
      if (action === "skip") {
        summary.skipped++;
        continue;
      }
      if (action === "update_fill" || action === "update_overwrite") {
        const businessId = row.match.businessId;
        if (!businessId) {
          summary.skipped++;
          summary.warnings.push(`Row ${row.line}: an in-file duplicate cannot be updated — skipped.`);
          continue;
        }
        const patch = action === "update_fill" ? fillPatch(input) : toRow(input);
        const [updated] = await db
          .update(businesses)
          .set({ ...patch, updatedAt: new Date() })
          .where(eq(businesses.id, businessId))
          .returning({ id: businesses.id });
        if (!updated) {
          summary.skipped++;
          summary.warnings.push(`Row ${row.line}: the matching business no longer exists — skipped.`);
          continue;
        }
        await db.insert(activities).values({
          businessId,
          type: "import",
          message: action === "update_fill" ? "Updated from CSV (filled empty fields)." : "Updated from CSV (overwrote imported fields).",
        });
        summary.updated++;
        continue;
      }
    }

    toInsert.push(toRow(input));
  }

  for (let i = 0; i < toInsert.length; i += 200) {
    const chunk = toInsert.slice(i, i + 200);
    const created = await db.insert(businesses).values(chunk).returning({ id: businesses.id });
    await db.insert(activities).values(
      created.map((c) => ({ businessId: c.id, type: "created", message: "Imported from CSV." })),
    );
    summary.created += created.length;
  }
  return summary;
}
