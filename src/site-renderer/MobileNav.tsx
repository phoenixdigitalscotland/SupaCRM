// Server-compatible mobile nav using native <details> (no client JS required).
export default function MobileNav({ links, cta }: { links: { href: string; label: string }[]; cta: { href: string; label: string } }) {
  return (
    <details className="s-mobile-details">
      <summary className="s-burger" aria-label="Open menu">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </summary>
      <div id="s-mobile-panel" className="s-mobile-panel">
        {links.map((l) => (
          <a key={l.href} href={l.href}>{l.label}</a>
        ))}
        <a className="s-btn s-btn-primary" href={cta.href}>{cta.label}</a>
      </div>
    </details>
  );
}