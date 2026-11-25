import Link from "next/link";
import type { ReactNode } from "react";
import Nav from "@/components/Nav";

export const dynamic = "force-dynamic";

export default function CrmLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 lg:flex">
      <aside className="bg-slate-900 p-3 lg:sticky lg:top-0 lg:h-screen lg:w-60 lg:shrink-0 lg:p-4">
        <Link href="/" className="mb-3 flex items-center gap-2 px-2 py-1 text-white lg:mb-6">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-500 text-lg" aria-hidden="true">🚀</span>
          <span className="text-lg font-bold tracking-tight">SiteReach</span>
        </Link>
        <Nav />
      </aside>
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
