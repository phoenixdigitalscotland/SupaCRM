"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Dashboard", icon: "📊" },
  { href: "/businesses", label: "Businesses", icon: "🏢" },
  { href: "/import", label: "Import", icon: "📥" },
  { href: "/templates", label: "Templates", icon: "🎨" },
  { href: "/emails", label: "Emails", icon: "📧" },
  { href: "/outbox", label: "Outbox", icon: "✉️" },
  { href: "/requests", label: "Requests", icon: "🎨" },
  { href: "/export", label: "Export", icon: "📦" },
  { href: "/settings", label: "Settings", icon: "⚙️" },
];

export default function Nav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="flex gap-1 overflow-x-auto lg:flex-col">
      {LINKS.map((l) => {
        const active = l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
              active ? "bg-indigo-600 text-white" : "text-slate-300 hover:bg-slate-800 hover:text-white"
            }`}
          >
            <span aria-hidden="true">{l.icon}</span>
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
