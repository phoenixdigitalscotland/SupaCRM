import { recordView } from "@/modules/demos/service";

export const dynamic = "force-dynamic";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_VIEWS = 30;
const attempts = new Map<string, { count: number; resetAt: number }>();

function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  const direct = forwarded?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
  return direct.replace(/[^a-zA-Z0-9:._-]/g, "").slice(0, 64) || "unknown";
}

function rateLimited(key: string): boolean {
  const now = Date.now();
  const current = attempts.get(key);
  if (!current || now >= current.resetAt) {
    if (attempts.size > 5000) attempts.clear();
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  current.count += 1;
  return current.count > MAX_VIEWS;
}

export async function POST(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return new Response(null, { status: 400 });
  const ip = clientIp(req);
  if (rateLimited(`${ip}:${slug}`)) return new Response(null, { status: 204 });
  recordView(slug);
  return new Response(null, { status: 204 });
}
