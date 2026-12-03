import { NextResponse } from "next/server";
import { submitReview, type ReviewSubmission } from "@/modules/reviews/service";

export const runtime = "nodejs";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_SUBMISSIONS = 12;
const attempts = new Map<string, { count: number; resetAt: number }>();

function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  const direct = forwarded?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
  return direct.replace(/[^a-zA-Z0-9:._-]/g, "").slice(0, 64) || "unknown";
}

function rateLimited(ip: string, token: string): boolean {
  const key = `${ip}:${token.slice(-24)}`;
  const now = Date.now();
  const current = attempts.get(key);
  if (!current || now >= current.resetAt) {
    if (attempts.size > 2000) attempts.clear();
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  current.count += 1;
  return current.count > MAX_SUBMISSIONS;
}

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!token || token.length > 4096) {
    return NextResponse.json({ ok: false, message: "Invalid review link." }, { status: 400 });
  }
  if (rateLimited(clientIp(req), token)) {
    return NextResponse.json({ ok: false, message: "Too many attempts. Please try again shortly." }, { status: 429 });
  }

  let body: ReviewSubmission & { website_hp?: unknown };
  try {
    body = (await req.json()) as ReviewSubmission & { website_hp?: unknown };
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid request." }, { status: 400 });
  }

  // Honeypot: silently accept bot submissions without touching the database.
  if (body.website_hp) {
    return NextResponse.json({ ok: true, message: "Thanks." }, { status: 200 });
  }

  const result = await submitReview(token, body);
  if (!result.ok) {
    const status = result.message.includes("invalid or has expired") ? 401 : 400;
    return NextResponse.json(result, { status });
  }
  return NextResponse.json(result, { status: 200 });
}
