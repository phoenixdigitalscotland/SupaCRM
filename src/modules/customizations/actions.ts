"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import { applyCustomizationRequest, setCustomizationStatus, toggleFeatureDone } from "./service";

export async function applyCustomizationAction(id: number, overrides?: {
  logoUrl?: string;
  primaryColor?: string;
  accentColor?: string;
  headingFont?: string;
  bodyFont?: string;
}): Promise<ActionResult> {
  try {
    await applyCustomizationRequest(id, overrides);
    revalidatePath("/", "layout");
    return { ok: true, message: "Changes applied and client notified." };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Could not apply." };
  }
}

export async function setCustomizationStatusAction(id: number, status: "pending" | "in_progress" | "done"): Promise<ActionResult> {
  try {
    await setCustomizationStatus(id, status);
    revalidatePath("/", "layout");
    return { ok: true, message: "Status updated." };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Could not update." };
  }
}

export async function toggleFeatureDoneAction(id: number, feature: string, done: boolean): Promise<ActionResult> {
  try {
    await toggleFeatureDone(id, feature, done);
    revalidatePath("/", "layout");
    return { ok: true, message: "Updated." };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Could not update." };
  }
}