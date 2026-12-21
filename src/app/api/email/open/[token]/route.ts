import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { emailLogs } from "@/db/schema";
import { readEmailOpenToken } from "@/lib/email-open-token";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const PIXEL = Uint8Array.from(
  Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64"),
);

function pixel(): Response {
  return new Response(PIXEL, {
    headers: {
      "Content-Type": "image/gif",
      "Content-Length": String(PIXEL.byteLength),
      "Cache-Control": "no-store, no-cache, must-revalidate, private",
      Pragma: "no-cache",
    },
  });
}

export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const decoded = readEmailOpenToken(token);
  if (!decoded) return pixel();

  try {
    const [row] = await db
      .select({ id: emailLogs.id, businessId: emailLogs.businessId, openedAt: emailLogs.openedAt })
      .from(emailLogs)
      .where(
        and(
          eq(emailLogs.trackingToken, token),
          eq(emailLogs.businessId, decoded.businessId),
          eq(emailLogs.status, "sent"),
        ),
      )
      .limit(1);
    if (!row) return pixel();

    await db
      .update(emailLogs)
      .set({
        openedAt: row.openedAt ?? new Date(),
        openCount: sql`${emailLogs.openCount} + 1`,
      })
      .where(eq(emailLogs.id, row.id));

    if (!row.openedAt) {
      revalidatePath("/");
      revalidatePath("/outbox");
      revalidatePath(`/businesses/${row.businessId}`);
    }
  } catch {
    // Tracking must never break email rendering for the recipient.
  }

  return pixel();
}
