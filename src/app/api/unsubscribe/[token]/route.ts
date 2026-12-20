import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { activities, businesses } from "@/db/schema";
import { readUnsubscribeToken } from "@/lib/unsubscribe-token";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function page(title: string, message: string, ok: boolean): Response {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${esc(title)}</title>
<style>body{margin:0;padding:48px 20px;background:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1f2937}.card{max-width:520px;margin:0 auto;background:#fff;border:1px solid #e5e7eb;border-radius:16px;padding:36px;text-align:center;box-shadow:0 8px 24px rgba(15,23,42,.06)}h1{font-size:22px;margin:0 0 12px}p{line-height:1.6;color:#4b5563;margin:0}.badge{display:inline-block;margin-bottom:20px;padding:8px 14px;border-radius:999px;font-size:13px;font-weight:700;background:${ok ? "#dcfce7" : "#fee2e2"};color:${ok ? "#166534" : "#991b1b"}}</style></head>
<body><main class="card"><span class="badge">${ok ? "Done" : "Link problem"}</span><h1>${esc(title)}</h1><p>${esc(message)}</p></main></body></html>`;
  return new Response(html, {
    status: ok ? 200 : 400,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const decoded = readUnsubscribeToken(token);
  if (!decoded) return page("We couldn't unsubscribe you", "This unsubscribe link is invalid. Please contact us directly and we'll remove you from our list.", false);

  try {
    const [business] = await db.select().from(businesses).where(eq(businesses.id, decoded.businessId));
    if (!business) return page("We couldn't unsubscribe you", "We couldn't find the record for this unsubscribe link.", false);

    if (!business.emailOptedOutAt) {
      await db
        .update(businesses)
        .set({ emailOptedOutAt: new Date(), updatedAt: new Date() })
        .where(eq(businesses.id, business.id));
      await db.insert(activities).values({
        businessId: business.id,
        type: "consent",
        message: "Clicked unsubscribe link — opted out of CRM emails.",
      });
      revalidatePath("/", "layout");
      revalidatePath(`/businesses/${business.id}`);
    }

    return page("You've been unsubscribed", `${business.name} will not receive any more automated emails from us. You can contact us at any time if you'd like to rejoin.`, true);
  } catch {
    return page("We couldn't unsubscribe you", "Something went wrong. Please contact us directly and we'll remove you from our list.", false);
  }
}
