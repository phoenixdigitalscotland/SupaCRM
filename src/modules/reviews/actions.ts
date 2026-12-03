"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import { getDemoForBusiness } from "@/modules/demos/service";
import { requestReview } from "./service";

/** Create/refresh the review link and email it to the client. */
export async function requestReviewAction(businessId: number): Promise<ActionResult> {
  const demo = await getDemoForBusiness(businessId);
  if (!demo) return { ok: false, message: "No demo site yet." };

  const result = await requestReview(demo.id, { sendEmail: true });
  revalidateTag("demos", { expire: 0 });
  revalidatePath(`/businesses/${businessId}`);
  return result;
}
