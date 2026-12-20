"use server";

import { revalidatePath, updateTag } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import { generateDemo, setDemoStatus } from "@/modules/demos/service";
import { sendDemoEmail, sendLiveEmail, sendChangesAppliedEmail, sendFollowUpEmail, sendWonEmail, bulkFollowUp } from "@/modules/email/service";

export async function generateDemoAction(
  businessId: number,
  templateId?: string,
): Promise<ActionResult> {
  try {
    const { url, created } = await generateDemo(businessId, { templateId: templateId || undefined });
    updateTag("demos");
    revalidatePath("/", "layout");
    return { ok: true, message: created ? "Demo site is live." : "Demo site regenerated.", url };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Could not generate the demo." };
  }
}

export async function sendDemoEmailAction(businessId: number): Promise<ActionResult> {
  const res = await sendDemoEmail(businessId);
  revalidatePath("/", "layout");
  return res;
}

/** Generate and/or email many businesses in one go (sequential to be kind to SMTP servers). */
export async function bulkOutreachAction(
  ids: number[],
  mode: "generate" | "send",
): Promise<ActionResult & { details: string[] }> {
  const details: string[] = [];
  let okCount = 0;
  for (const id of ids) {
    if (mode === "generate") {
      const r = await generateDemoAction(id);
      if (r.ok) okCount++;
      else details.push(`#${id}: ${r.message}`);
    } else {
      const r = await sendDemoEmail(id);
      if (r.ok) okCount++;
      else details.push(r.message);
    }
  }
  revalidatePath("/", "layout");
  const verb = mode === "generate" ? "Generated demos for" : "Emailed";
  return {
    ok: okCount === ids.length,
    message: `${verb} ${okCount} of ${ids.length} businesses.`,
    details,
  };
}

export async function setDemoStatusAction(
  businessId: number,
  status: "demo" | "published",
): Promise<ActionResult> {
  await setDemoStatus(businessId, status);
  updateTag("demos");
  revalidatePath("/", "layout");
  return {
    ok: true,
    message: status === "published" ? "Site snapshot marked as published (still noindex until exported)." : "Site set back to demo mode.",
  };
}

export async function sendLiveEmailAction(businessId: number): Promise<ActionResult> {
  const res = await sendLiveEmail(businessId);
  revalidatePath("/", "layout");
  return res;
}

export async function sendChangesAppliedEmailAction(businessId: number): Promise<ActionResult> {
  const res = await sendChangesAppliedEmail(businessId);
  revalidatePath("/", "layout");
  return res;
}

export async function sendFollowUpAction(businessId: number): Promise<ActionResult> {
  const res = await sendFollowUpEmail(businessId);
  revalidatePath("/", "layout");
  return res;
}

export async function sendWonEmailAction(businessId: number): Promise<ActionResult> {
  const res = await sendWonEmail(businessId);
  revalidatePath("/", "layout");
  return res;
}

export async function bulkFollowUpAction(ids: number[]): Promise<ActionResult> {
  const res = await bulkFollowUp(ids);
  revalidatePath("/", "layout");
  return { ok: res.failed === 0, message: `Sent ${res.sent}, failed ${res.failed}.` };
}
