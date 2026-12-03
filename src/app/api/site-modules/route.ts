import { NextResponse } from "next/server";
import { saveModulesPatchAction } from "@/modules/demos/actions";
import type { SiteModulesPatch } from "@/templates/types";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { siteId?: number; modules?: SiteModulesPatch };
    const siteId = Number(body.siteId);
    if (!Number.isInteger(siteId) || siteId <= 0) {
      return NextResponse.json({ ok: false, message: "Invalid siteId." }, { status: 400 });
    }
    const result = await saveModulesPatchAction(siteId, body.modules ?? {});
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid request." }, { status: 400 });
  }
}
