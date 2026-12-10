"use server";

import { revalidatePath, updateTag } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import { sendTestEmail, verifySmtp } from "@/modules/email/service";
import { saveSettings, type AppSettings } from "./service";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export async function saveSettingsAction(
  _prev: ActionResult | null,
  fd: FormData,
): Promise<ActionResult> {
  const patch: Partial<AppSettings> = {
    smtpHost: str(fd, "smtpHost"),
    smtpPort: str(fd, "smtpPort") || "587",
    smtpUser: str(fd, "smtpUser"),
    smtpSecure: fd.get("smtpSecure") === "on",
    mailFrom: str(fd, "mailFrom"),
    agencyName: str(fd, "agencyName"),
    agencyEmail: str(fd, "agencyEmail"),
    agencyPhone: str(fd, "agencyPhone"),
    agencyWebsite: str(fd, "agencyWebsite").replace(/\/+$/, ""),
    publicBaseUrl: str(fd, "publicBaseUrl").replace(/\/+$/, ""),
    sitesRootDomain: str(fd, "sitesRootDomain").replace(/^https?:\/\//, "").replace(/\/+$/, ""),
    emailSubject: str(fd, "emailSubject"),
    emailBody: String(fd.get("emailBody") ?? "").trim(),
  };
  // Only overwrite the stored password when a new one is typed in.
  const pass = String(fd.get("smtpPass") ?? "");
  if (pass) patch.smtpPass = pass;
  await saveSettings(patch);
  updateTag("settings");
  revalidatePath("/", "layout");
  return { ok: true, message: "Settings saved." };
}

export async function testSmtpAction(): Promise<ActionResult> {
  return verifySmtp();
}

export async function sendTestEmailAction(to: string): Promise<ActionResult> {
  if (!to.trim()) return { ok: false, message: "Enter an address to send the test to." };
  return sendTestEmail(to.trim());
}
