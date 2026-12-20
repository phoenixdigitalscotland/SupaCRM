import { NextResponse } from "next/server";
import { and, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import { businesses } from "@/db/schema";
import { getSettings } from "@/modules/settings/service";
import { sendFollowUpEmail } from "@/modules/email/service";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, message: "Unauthorized" }, { status: 401 });
  }

  const settings = await getSettings();
  const afterDays = Math.max(1, Number(settings.followupAfterDays) || 6);
  const intervalDays = Math.max(1, Number(settings.followupIntervalDays) || 4);
  const max = Math.max(1, Number(settings.followupMax) || 3);

  const now = Date.now();
  const firstCutoff = new Date(now - afterDays * 86400000);
  const nextCutoff = new Date(now - intervalDays * 86400000);

  const candidates = await db
    .select()
    .from(businesses)
    .where(and(inArray(businesses.status, ["lead", "demo_ready", "contacted", "replied"]), isNull(businesses.emailOptedOutAt)));

  const eligible = candidates.filter((b) => {
    if (!b.email.trim()) return false;
    const count = b.followUpCount ?? 0;
    if (count >= max) return false;
    if (count === 0) {
      return new Date(b.updatedAt).getTime() < firstCutoff.getTime();
    }
    return Boolean(b.lastFollowUpAt && new Date(b.lastFollowUpAt).getTime() < nextCutoff.getTime());
  });

  let sent = 0;
  let failed = 0;
  const errors: string[] = [];
  for (const b of eligible) {
    const res = await sendFollowUpEmail(b.id);
    if (res.ok) sent++;
    else {
      failed++;
      errors.push(res.message);
    }
    await new Promise((r) => setTimeout(r, 500));
  }

  return NextResponse.json({ ok: true, total: eligible.length, sent, failed, errors: errors.slice(0, 20) });
}