"use server";

import { revalidatePath, updateTag } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import { saveSettings, type AppSettings } from "@/modules/settings/service";

const SUBJECT_KEYS = [
  "emailSubject",
  "followupEmailSubject",
  "liveEmailSubject",
  "changesEmailSubject",
  "reviewEmailSubject",
  "wonEmailSubject",
] as const satisfies ReadonlyArray<keyof AppSettings>;

const BODY_KEYS = [
  "emailBody",
  "followupEmailBody",
  "liveEmailBody",
  "changesEmailBody",
  "reviewEmailBody",
  "wonEmailBody",
  "contractTemplate",
  "invoiceTemplate",
] as const satisfies ReadonlyArray<keyof AppSettings>;

/** Save wording for every client-facing lifecycle email and the won-client documents. */
export async function saveEmailTemplatesAction(
  _prev: ActionResult | null,
  fd: FormData,
): Promise<ActionResult> {
  const patch: Partial<AppSettings> = {};
  for (const key of SUBJECT_KEYS) patch[key] = String(fd.get(key) ?? "").trim();
  for (const key of BODY_KEYS) patch[key] = String(fd.get(key) ?? "");
  await saveSettings(patch);
  updateTag("settings");
  revalidatePath("/", "layout");
  return { ok: true, message: "Email templates saved." };
}
