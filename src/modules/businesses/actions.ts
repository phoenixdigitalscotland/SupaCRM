"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { BUSINESS_STATUSES, type BusinessStatus } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import {
  addNote,
  createBusiness,
  deleteBusinesses,
  importFromCsv,
  setEmailOptOut,
  setStatus,
  updateBusiness,
  type BusinessInput,
} from "./service";
import type { ImportField } from "./csv";

const FIELDS: ImportField[] = [
  "name", "category", "contactName", "email", "phone", "website", "address", "city", "region",
  "postcode", "country", "tagline", "description", "services", "hours", "facebook", "instagram", "notes",
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function saveBusinessAction(
  _prev: ActionResult | null,
  fd: FormData,
): Promise<ActionResult> {
  const input: BusinessInput = {};
  for (const f of FIELDS) input[f] = String(fd.get(f) ?? "");
  if (!input.name?.trim()) return { ok: false, message: "Business name is required." };
  if (input.email?.trim() && !EMAIL_RE.test(input.email.trim())) {
    return { ok: false, message: "That email address doesn't look valid." };
  }
  const id = Number(fd.get("id") || 0);
  let businessId = id;
  try {
    if (id) await updateBusiness(id, input);
    else businessId = (await createBusiness(input)).id;
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Could not save." };
  }
  revalidatePath("/", "layout");
  if (!id) redirect(`/businesses/${businessId}`);
  return { ok: true, message: "Saved." };
}

export async function deleteBusinessAction(fd: FormData): Promise<void> {
  await deleteBusinesses([Number(fd.get("id"))]);
  revalidatePath("/", "layout");
  redirect("/businesses");
}

export async function bulkDeleteAction(ids: number[]): Promise<ActionResult> {
  await deleteBusinesses(ids);
  revalidatePath("/", "layout");
  return { ok: true, message: `Deleted ${ids.length} business${ids.length === 1 ? "" : "es"}.` };
}

export async function setStatusAction(fd: FormData): Promise<void> {
  const status = String(fd.get("status")) as BusinessStatus;
  if (!BUSINESS_STATUSES.includes(status)) return;
  const id = Number(fd.get("id"));
  await setStatus(id, status);
  revalidatePath("/", "layout");
}

export async function setBusinessEmailOptOutAction(fd: FormData): Promise<void> {
  const id = Number(fd.get("id"));
  if (!Number.isInteger(id) || id <= 0) return;
  await setEmailOptOut(id, String(fd.get("optedOut") ?? "") === "1");
  revalidatePath("/", "layout");
  revalidatePath(`/businesses/${id}`);
}

export async function addNoteAction(fd: FormData): Promise<void> {
  const message = String(fd.get("message") ?? "").trim();
  if (!message) return;
  await addNote(Number(fd.get("id")), message);
  revalidatePath(`/businesses/${fd.get("id")}`);
}

export async function importAction(
  _prev: (ActionResult & { warnings?: string[] }) | null,
  fd: FormData,
): Promise<ActionResult & { warnings?: string[] }> {
  const text = String(fd.get("csv") ?? "").trim();
  if (!text) return { ok: false, message: "Paste some rows or upload a CSV file first." };
  try {
    const s = await importFromCsv(text);
    revalidatePath("/", "layout");
    return {
      ok: true,
      message: `Imported ${s.created} business${s.created === 1 ? "" : "es"}${s.skipped ? `, skipped ${s.skipped}` : ""}.`,
      warnings: s.warnings.slice(0, 25),
    };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Import failed." };
  }
}
