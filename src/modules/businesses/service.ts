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
import { mapRows, parseCsv, type ImportField } from "./csv";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

export interface ImportSummary {
  created: number;
  skipped: number;
  warnings: string[];
}

/** Import businesses from pasted/uploaded CSV text. */
export async function importFromCsv(text: string): Promise<ImportSummary> {
  const { records } = mapRows(parseCsv(text));
  const cats = await listCategories();
  const existing = await db.select({ name: businesses.name, email: businesses.email }).from(businesses);
  const seen = new Set(existing.map((e) => `${e.name.toLowerCase()}|${e.email.toLowerCase()}`));

  const summary: ImportSummary = { created: 0, skipped: 0, warnings: [] };
  const toInsert: Omit<NewBusiness, "id">[] = [];

  records.forEach((rec, i) => {
    const line = i + 2;
    if (!rec.name?.trim()) {
      summary.skipped++;
      summary.warnings.push(`Row ${line}: missing business name — skipped.`);
      return;
    }
    const row = toRow({ ...rec, category: matchCategory(rec.category ?? "", cats) });
    if (row.email && !EMAIL_RE.test(row.email)) {
      summary.warnings.push(`Row ${line} (${row.name}): “${row.email}” isn't a valid email — imported without it.`);
      row.email = "";
    }
    const key = `${row.name.toLowerCase()}|${(row.email ?? "").toLowerCase()}`;
    if (seen.has(key)) {
      summary.skipped++;
      return;
    }
    seen.add(key);
    toInsert.push(row);
  });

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
