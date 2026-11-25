"use server";

import { revalidatePath } from "next/cache";
import type { LayoutId, Theme } from "@/templates/types";
import {
  createCategory,
  createCustomTemplate,
  deleteCategory,
  deleteCustomTemplate,
  setCategoryTemplate,
} from "./service";

export interface ActionResult {
  ok: boolean;
  message: string;
}

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const hex = (v: string) => (/^#[0-9a-fA-F]{6}$/.test(v) ? v : undefined);

export async function setCategoryTemplateAction(fd: FormData): Promise<void> {
  await setCategoryTemplate(str(fd, "slug"), str(fd, "templateId"));
  revalidatePath("/templates");
}

export async function createCategoryAction(
  _prev: ActionResult | null,
  fd: FormData,
): Promise<ActionResult> {
  const label = str(fd, "label");
  if (!label) return { ok: false, message: "Category name is required." };
  const aliases = str(fd, "aliases")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  try {
    await createCategory(label, str(fd, "templateId"), aliases);
    revalidatePath("/templates");
    return { ok: true, message: `Category “${label}” linked.` };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Could not create category." };
  }
}

export async function deleteCategoryAction(fd: FormData): Promise<void> {
  await deleteCategory(str(fd, "slug"));
  revalidatePath("/templates");
}

export async function createTemplateVariantAction(
  _prev: ActionResult | null,
  fd: FormData,
): Promise<ActionResult> {
  const name = str(fd, "name");
  if (!name) return { ok: false, message: "Template name is required." };
  const theme: Partial<Theme> = {};
  const primary = hex(str(fd, "primary"));
  const accent = hex(str(fd, "accent"));
  if (primary) theme.primary = primary;
  if (accent) theme.accent = accent;
  const layout = str(fd, "layout") as LayoutId;
  try {
    await createCustomTemplate({
      name,
      description: str(fd, "description") || `Custom variant of ${str(fd, "baseTemplateId")}`,
      baseTemplateId: str(fd, "baseTemplateId"),
      overrides: {
        layout: layout || undefined,
        theme,
        heroImage: str(fd, "heroImage") || undefined,
        eyebrow: str(fd, "eyebrow") || undefined,
        headline: str(fd, "headline") || undefined,
        subheadline: str(fd, "subheadline") || undefined,
        ctaPrimary: str(fd, "ctaPrimary") || undefined,
      },
    });
    revalidatePath("/templates");
    return { ok: true, message: `Template “${name}” created. Link it to a category below.` };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Could not create template." };
  }
}

export async function deleteTemplateAction(fd: FormData): Promise<void> {
  await deleteCustomTemplate(str(fd, "id"));
  revalidatePath("/templates");
}
