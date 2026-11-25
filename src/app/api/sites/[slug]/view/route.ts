import { recordView } from "@/modules/demos/service";

export const dynamic = "force-dynamic";

export async function POST(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return new Response(null, { status: 400 });
  recordView(slug);
  return new Response(null, { status: 204 });
}
