import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { businesses, categories, customTemplates, type Category } from "@/db/schema";
import { slugify } from "@/templates/helpers";
import {
  applyOverrides,
  BUILTIN_TEMPLATES,
  builtinCategories,
  FALLBACK_CATEGORY_SLUG,
  FALLBACK_TEMPLATE_ID,
  getBuiltinTemplate,
} from "@/templates/registry";
import type { ResolvedTemplate, TemplateOverrides } from "@/templates/types";

let seeded = false;

/** Make sure every built-in category exists in the DB (idempotent). */
export async function ensureCategories(): Promise<void> {
  if (seeded) return;
  const rows = builtinCategories().map((c) => ({
    slug: c.slug,
    label: c.label,
    aliases: c.aliases,
    templateId: c.templateId,
    isBuiltin: true,
  }));
  await db.insert(categories).values(rows).onConflictDoNothing();
  seeded = true;
}

export async function listCategories(): Promise<Category[]> {
  await ensureCategories();
  const rows = await db.select().from(categories);
  return rows.sort((a, b) => a.label.localeCompare(b.label));
}

export async function listTemplates(): Promise<ResolvedTemplate[]> {
  const builtin: ResolvedTemplate[] = BUILTIN_TEMPLATES.map((t) => ({ ...t, custom: false }));
  const customRows = await db.select().from(customTemplates);
  const custom = customRows
    .map((r) => {
      const base = getBuiltinTemplate(r.baseTemplateId);
      return base
        ? applyOverrides(base, r.overrides, { id: r.id, name: r.name, description: r.description })
        : null;
    })
    .filter((t): t is ResolvedTemplate => t !== null);
  return [...builtin, ...custom];
}

export async function getTemplate(id: string): Promise<ResolvedTemplate | undefined> {
  const builtin = getBuiltinTemplate(id);
  if (builtin) return { ...builtin, custom: false };
  const [row] = await db.select().from(customTemplates).where(eq(customTemplates.id, id));
  if (!row) return undefined;
  const base = getBuiltinTemplate(row.baseTemplateId);
  if (!base) return undefined;
  return applyOverrides(base, row.overrides, {
    id: row.id,
    name: row.name,
    description: row.description,
  });
}

/** Resolve the template a business in `categorySlug` should use. */
export async function templateForCategory(categorySlug: string): Promise<{
  template: ResolvedTemplate;
  categoryLabel: string;
}> {
  await ensureCategories();
  const [row] = await db.select().from(categories).where(eq(categories.slug, categorySlug));
  const template =
    (row && (await getTemplate(row.templateId))) ||
    (await getTemplate(FALLBACK_TEMPLATE_ID))!;
  return { template, categoryLabel: row?.label ?? "Local Business" };
}

/** Best-effort mapping of free text ("Hairdressers") to a category slug. */
export function matchCategory(input: string, cats: Category[]): string {
  const raw = input.trim().toLowerCase();
  if (!raw) return FALLBACK_CATEGORY_SLUG;
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const n = norm(raw);
  const singular = (s: string) => s.replace(/(es|s)$/, "");

  for (const c of cats) {
    if (c.slug === raw || norm(c.slug) === n || norm(c.label) === n) return c.slug;
  }
  for (const c of cats) {
    const words = [c.label, ...c.aliases].map(norm);
    if (words.some((w) => w === n || singular(w) === singular(n))) return c.slug;
  }
  for (const c of cats) {
    const words = [c.label, ...c.aliases].map(norm).filter((w) => w.length > 3);
    if (words.some((w) => n.includes(w) || w.includes(n))) return c.slug;
  }
  return FALLBACK_CATEGORY_SLUG;
}

/* ------------------------- mutations ------------------------- */

export async function setCategoryTemplate(slug: string, templateId: string) {
  if (!(await getTemplate(templateId))) throw new Error("Template not found");
  await db.update(categories).set({ templateId }).where(eq(categories.slug, slug));
}

export async function createCategory(label: string, templateId: string, aliases: string[]) {
  const slug = slugify(label);
  if (!(await getTemplate(templateId))) throw new Error("Template not found");
  await db
    .insert(categories)
    .values({ slug, label: label.trim(), templateId, aliases, isBuiltin: false })
    .onConflictDoUpdate({ target: categories.slug, set: { label: label.trim(), templateId, aliases } });
  return slug;
}

export async function deleteCategory(slug: string) {
  const [row] = await db.select().from(categories).where(eq(categories.slug, slug));
  if (!row || row.isBuiltin) throw new Error("Built-in categories cannot be deleted");
  await db.update(businesses).set({ category: FALLBACK_CATEGORY_SLUG }).where(eq(businesses.category, slug));
  await db.delete(categories).where(eq(categories.slug, slug));
}

export async function createCustomTemplate(input: {
  name: string;
  description: string;
  baseTemplateId: string;
  overrides: TemplateOverrides;
}) {
  if (!getBuiltinTemplate(input.baseTemplateId)) throw new Error("Choose a built-in base template");
  const id = `custom-${slugify(input.name)}-${Math.random().toString(36).slice(2, 6)}`;
  await db.insert(customTemplates).values({
    id,
    name: input.name.trim(),
    description: input.description.trim(),
    baseTemplateId: input.baseTemplateId,
    overrides: input.overrides,
  });
  return id;
}

export async function deleteCustomTemplate(id: string) {
  const [row] = await db.select().from(customTemplates).where(eq(customTemplates.id, id));
  if (!row) return;
  // Re-link any categories that used this variant back to its base template.
  await db.update(categories).set({ templateId: row.baseTemplateId }).where(eq(categories.templateId, id));
  await db.delete(customTemplates).where(inArray(customTemplates.id, [id]));
}
