import Image from "next/image";
import { sizedImage } from "@/templates/helpers";
import type { SiteModel } from "@/templates/types";
import { SiteIcon } from "./icons";
import MobileNav from "./MobileNav";

type Model = SiteModel;

export function Img({
  src,
  alt,
  w,
  h,
  eager,
  sizes = "100vw",
  className,
  exportMode = false,
}: {
  src: string;
  alt: string;
  w: number;
  h: number;
  eager?: boolean;
  sizes?: string;
  className?: string;
  exportMode?: boolean;
}) {
  if (exportMode) {
    const unoptimized = src.startsWith("data:") || !src.includes("images.pexels.com");
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={unoptimized ? src : sizedImage(src, w, h)}
        alt={alt}
        width={w}
        height={h}
        loading={eager ? "eager" : "lazy"}
        className={className}
      />
    );
  }
  const unoptimized = src.startsWith("data:") || !src.includes("images.pexels.com");
  return (
    <Image
      src={unoptimized ? src : sizedImage(src, w, h)}
      alt={alt}
      width={w}
      height={h}
      sizes={sizes}
      loading={eager ? "eager" : "lazy"}
      priority={eager}
      className={className}
      unoptimized={unoptimized}
    />
  );
}

const NAV = [
  { href: "#services", label: "Services" },
  { href: "#about", label: "About" },
  { href: "#gallery", label: "Gallery" },
  { href: "#reviews", label: "Reviews" },
  { href: "#contact", label: "Contact" },
];

export function DemoBar({ m, agency, exportMode = false }: { m: Model; agency: { name: string; email: string; website?: string }; exportMode?: boolean }) {
  const href = agency.email
    ? `mailto:${agency.email}?subject=${encodeURIComponent(`I'd like the website for ${m.business.name}`)}`
    : "#contact";
  return (
    <div className="s-demo" role="note">
      <div className="s-container">
        <span className="s-demo-note">
          <SiteIcon name="sparkles" size={16} className="s-demo-icon" />
          <span>Demo preview created for <strong>{m.business.name}</strong> by {agency.name}</span>
        </span>
        {exportMode ? (
          <a href={href}>Make this site live →</a>
        ) : (
          <button type="button" className="s-demo-link" data-open-customize="1">Make this site live →</button>
        )}
      </div>
    </div>
  );
}

export function Header({ m }: { m: Model }) {
  const tel = m.business.phone ? `tel:${m.business.phone.replace(/[^\d+]/g, "")}` : "";
  const cta = tel
    ? { href: tel, label: `Call ${m.business.phone}` }
    : { href: "#contact", label: "Get in touch" };
  return (
    <header className="s-header">
      <div className="s-container s-header-inner">
        <a href="#top" className="s-logo" aria-label={`${m.business.name} — home`}>
          <span className="s-logo-mark" data-letter={m.business.name.trim().charAt(0).toUpperCase()} aria-hidden="true">{m.business.name.trim().charAt(0).toUpperCase()}</span>
          <span>{m.business.name}</span>
        </a>
        <nav className="s-nav" aria-label="Primary">
          {NAV.map((l) => (
            <a key={l.href} href={l.href}>{l.label}</a>
          ))}
        </nav>
        <div style={{ display: "flex", alignItems: "center", gap: ".75rem" }}>
          <a className="s-btn s-btn-primary s-btn-sm s-header-cta" href={cta.href}>{cta.label}</a>
          <MobileNav links={NAV} cta={cta} />
        </div>
      </div>
    </header>
  );
}

function heroAlt(m: Model) {
  return `${m.business.name} — ${m.business.categoryLabel.toLowerCase()}${m.business.city ? ` in ${m.business.city}` : ""}`;
}

function HeroActions({ m }: { m: Model }) {
  return (
    <div className="s-actions">
      <a className="s-btn s-btn-primary" href={m.hero.primaryCta.href}>{m.hero.primaryCta.label}</a>
      {m.hero.secondaryCta && (
        <a className="s-btn s-btn-ghost" href={m.hero.secondaryCta.href}>{m.hero.secondaryCta.label}</a>
      )}
    </div>
  );
}

export function Hero({ m, exportMode = false }: { m: Model; exportMode?: boolean }) {
  const h = m.hero;
  switch (m.layout) {
    case "split":
      return (
        <section className="s-hero s-hero-split" id="top">
          <div className="s-container s-hero-grid">
            <div className="s-hero-copy">
              <span className="s-eyebrow">{h.eyebrow}</span>
              <h1 className="s-h1">{h.headline}</h1>
              <p className="s-lead">{h.subheadline}</p>
              <HeroActions m={m} />
            </div>
            <div className="s-hero-media">
              <Img className="s-hero-img" src={h.image} alt={heroAlt(m)} w={1000} h={1100} eager sizes="(min-width: 900px) 45vw, 100vw" exportMode={exportMode} />
              {m.trust[0] && (
                <div className="s-hero-badge"><span className="s-tick" aria-hidden="true"><SiteIcon name="circle-check" size={16} /></span>{m.trust[0]}</div>
              )}
            </div>
          </div>
        </section>
      );
    case "bold":
      return (
        <section className="s-hero s-hero-bold" id="top">
          <div className="s-container s-hero-grid">
            <div className="s-hero-copy">
              <span className="s-eyebrow">{h.eyebrow}</span>
              <h1 className="s-h1">{h.headline}</h1>
              <p className="s-lead">{h.subheadline}</p>
              <HeroActions m={m} />
            </div>
            <div className="s-hero-media">
              <Img className="s-hero-img" src={h.image} alt={heroAlt(m)} w={900} h={1100} eager sizes="(min-width: 900px) 40vw, 100vw" exportMode={exportMode} />
            </div>
          </div>
        </section>
      );
    case "elegant":
      return (
        <section className="s-hero s-hero-elegant" id="top">
          <div className="s-container">
            <span className="s-eyebrow">{h.eyebrow}</span>
            <h1 className="s-h1">{h.headline}</h1>
            <p className="s-lead">{h.subheadline}</p>
            <HeroActions m={m} />
            <div className="s-hero-wide">
              <Img className="s-hero-img" src={h.image} alt={heroAlt(m)} w={1600} h={700} eager exportMode={exportMode} />
            </div>
          </div>
        </section>
      );
    default:
      return (
        <section className="s-hero s-hero-classic" id="top">
          <div className="s-hero-bg">
            <Img className="s-hero-img" src={h.image} alt={heroAlt(m)} w={1600} h={1000} eager exportMode={exportMode} />
          </div>
          <div className="s-container">
            <div className="s-hero-body">
              <span className="s-eyebrow">{h.eyebrow}</span>
              <h1 className="s-h1">{h.headline}</h1>
              <p className="s-lead">{h.subheadline}</p>
              <HeroActions m={m} />
            </div>
          </div>
        </section>
      );
  }
}

export function TrustStrip({ m }: { m: Model }) {
  if (!m.trust.length) return null;
  return (
    <div className="s-trust">
      <div className="s-container">
        <ul>
          {m.trust.map((t) => (
            <li key={t}><span className="s-tick" aria-hidden="true"><SiteIcon name="circle-check" size={16} /></span>{t}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function SectionHead({ eyebrow, title, intro, center }: { eyebrow?: string; title: string; intro?: string; center?: boolean }) {
  return (
    <div className={`s-head s-reveal${center ? " s-head-center" : ""}`}>
      {eyebrow && <span className="s-eyebrow" style={{ marginBottom: 0 }}>{eyebrow}</span>}
      <h2 className="s-h2">{title}</h2>
      {intro && <p className="s-lead">{intro}</p>}
    </div>
  );
}

export function Services({ m }: { m: Model }) {
  const { title, intro, items } = m.services;
  return (
    <section id="services" className="s-section" aria-label="Services">
      <div className="s-container">
        <SectionHead eyebrow="Services" title={title} intro={intro} center={m.layout === "elegant"} />
        {m.layout === "bold" ? (
          <div className="s-rows">
            {items.map((s, i) => (
              <article className="s-row s-reveal" key={s.title}>
                <span className="s-row-num">{String(i + 1).padStart(2, "0")}</span>
                <h3>{s.title}</h3>
                <p>{s.description}</p>
              </article>
            ))}
          </div>
        ) : m.layout === "elegant" ? (
          <div className="s-elist">
            {items.map((s) => (
              <article className="s-reveal" key={s.title}>
                <span className="s-eicon" aria-hidden="true"><SiteIcon name={s.icon} size={24} /></span>
                <h3>{s.title}</h3>
                <p>{s.description}</p>
              </article>
            ))}
          </div>
        ) : (
          <div className="s-grid">
            {items.map((s) => (
              <article className="s-card s-reveal" key={s.title}>
                <div className="s-icon" aria-hidden="true"><SiteIcon name={s.icon} size={24} /></div>
                <h3 className="s-h3">{s.title}</h3>
                <p>{s.description}</p>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function About({ m, exportMode = false }: { m: Model; exportMode?: boolean }) {
  return (
    <section id="about" className="s-section s-alt">
      <div className="s-container s-about">
        <div className="s-about-img s-reveal">
          <Img className="s-hero-img" src={m.about.image} alt={`Inside ${m.business.name}`} w={900} h={760} sizes="(min-width: 900px) 45vw, 100vw" exportMode={exportMode} />
        </div>
        <div className="s-about-copy s-reveal">
          <span className="s-eyebrow" style={{ marginBottom: 0 }}>Our story</span>
          <h2 className="s-h2">{m.about.title}</h2>
          {m.about.body.map((p, i) => (
            <p key={i} className={i === 0 ? "s-lead" : undefined} style={i === 0 ? { maxWidth: "none" } : undefined}>{p}</p>
          ))}
          <ul className="s-list">
            {m.about.highlights.map((h) => (
              <li key={h}><span className="s-tick" aria-hidden="true"><SiteIcon name="circle-check" size={16} /></span>{h}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

export function Gallery({ m, exportMode = false }: { m: Model; exportMode?: boolean }) {
  const imgs = m.gallery.images;
  if (!imgs.length) return null;
  const four = imgs.length >= 4;
  return (
    <section id="gallery" className="s-section">
      <div className="s-container">
        <SectionHead eyebrow="Gallery" title={m.gallery.title} center={m.layout === "elegant"} />
        <div className={`s-gallery ${four ? "s-g4" : "s-g3"}`}>
          {imgs.map((src, i) => (
            <figure key={`${src}-${i}`} className="s-reveal">
              <Img src={src} alt={`${m.business.name} — photo ${i + 1}`} w={i === 0 && four ? 1000 : 600} h={i === 0 && four ? 800 : 450} sizes="(min-width: 800px) 25vw, 50vw" exportMode={exportMode} />
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Testimonials({ m }: { m: Model }) {
  if (!m.testimonials.length) return null;
  return (
    <section id="reviews" className="s-section s-alt">
      <div className="s-container">
        <SectionHead eyebrow="Reviews" title="What people say" center />
        <div className="s-grid">
          {m.testimonials.map((t, i) => (
            <figure className="s-card s-quote s-reveal" key={i}>
              <div className="s-stars" role="img" aria-label="5 out of 5 stars">★★★★★</div>
              <blockquote>“{t.quote}”</blockquote>
              <figcaption>
                <strong>{t.author}</strong>
                {t.role && <span>{t.role}</span>}
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Faqs({ m }: { m: Model }) {
  if (!m.faqs.length) return null;
  return (
    <section id="faq" className="s-section">
      <div className="s-container">
        <SectionHead eyebrow="FAQ" title="Good to know" center />
        <div className="s-faq">
          {m.faqs.map((f) => (
            <details key={f.q} className="s-reveal">
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function CtaBand({ m }: { m: Model }) {
  return (
    <section className="s-cta s-section" aria-label="Get in touch">
      <div className="s-container">
        <h2 className="s-h2">{m.cta.title}</h2>
        <p>{m.cta.body}</p>
        <div className="s-actions">
          <a className="s-btn s-btn-cta" href={m.cta.href}>{m.cta.label}</a>
        </div>
      </div>
    </section>
  );
}

export function Contact({ m, exportMode = false }: { m: Model; exportMode?: boolean }) {
  const b = m.business;
  const tel = b.phone ? `tel:${b.phone.replace(/[^\d+]/g, "")}` : "";
  return (
    <section id="contact" className="s-section s-alt">
      <div className="s-container">
        <div className="s-contact">
          <div className="s-reveal">
            <span className="s-eyebrow" style={{ marginBottom: ".9rem" }}>Contact</span>
            <h2 className="s-h2">Visit or get in touch</h2>
            <div className="s-contact-list">
              {b.fullAddress && (
                <div className="s-contact-item">
                  <span className="s-icon" aria-hidden="true"><SiteIcon name="map-pin" size={20} /></span>
                  <div><small>Address</small><address style={{ fontStyle: "normal", fontWeight: 600 }}>{b.fullAddress}</address></div>
                </div>
              )}
              {b.phone && (
                <div className="s-contact-item">
                  <span className="s-icon" aria-hidden="true"><SiteIcon name="phone" size={20} /></span>
                  <div><small>Phone</small><a href={tel}>{b.phone}</a></div>
                </div>
              )}
              {b.email && (
                <div className="s-contact-item">
                  <span className="s-icon" aria-hidden="true"><SiteIcon name="mail" size={20} /></span>
                  <div><small>Email</small><a href={`mailto:${b.email}`}>{b.email}</a></div>
                </div>
              )}
              <div className="s-contact-item">
                <span className="s-icon" aria-hidden="true"><SiteIcon name="clock" size={20} /></span>
                <div>
                  <small>Opening hours</small>
                  <ul className="s-hours">{m.hours.map((h) => <li key={h}>{h}</li>)}</ul>
                </div>
              </div>
            </div>
          </div>
          {b.email || exportMode ? (
            <form
              className="s-form s-reveal"
              action={exportMode ? "contact.php" : `mailto:${b.email}`}
              method="post"
              {...(exportMode ? {} : { encType: "text/plain" })}
            >
              <h3 className="s-h3">Send us a message</h3>
              {exportMode && (
                <>
                  <div data-contact-status="__CONTACT_STATUS__"></div>
                  <input type="hidden" name="_csrf" value="__CSRF_TOKEN__" />
                  <input type="text" name="website_hp" tabIndex={-1} autoComplete="off" style={{ display: "none" }} />
                </>
              )}
              <label>Your name<input name="name" autoComplete="name" required /></label>
              <label>Your email<input name="email" type="email" autoComplete="email" required /></label>
              <label>How can we help?<textarea name="message" required /></label>
              <button className="s-btn s-btn-primary" type="submit">Send message</button>
            </form>
          ) : (
            <div className="s-form s-reveal">
              <h3 className="s-h3">We&apos;d love to hear from you</h3>
              <p className="s-muted">Call or pop in using the details on this page.</p>
              {tel && <a className="s-btn s-btn-primary" href={tel}>Call {b.phone}</a>}
            </div>
          )}
        </div>
        {b.fullAddress && (
          <div className="s-map">
            <iframe
              title={`Map showing ${b.name}`}
              src={`https://www.google.com/maps?q=${encodeURIComponent(`${b.name}, ${b.fullAddress}`)}&output=embed`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        )}
      </div>
    </section>
  );
}

function socialUrl(v: string, base: string) {
  if (!v) return "";
  if (/^https?:\/\//i.test(v)) return v;
  return `${base}/${v.replace(/^@/, "")}`;
}

export function Footer({ m, agency }: { m: Model; agency?: { name: string; website?: string } }) {
  const b = m.business;
  const fb = socialUrl(b.facebook, "https://facebook.com");
  const ig = socialUrl(b.instagram, "https://instagram.com");
  const agencyName = (agency?.name || "").trim();
  const agencyWebsite = (agency?.website || "").trim();
  return (
    <footer className="s-footer">
      <div className="s-container s-footer-inner">
        <div className="s-footer-copy">
          <p>© {new Date().getFullYear()} {b.name}. All rights reserved.</p>
          {agencyName && (
            <p className="s-footer-built">
              Built by {agencyWebsite ? <a href={agencyWebsite} rel="noopener noreferrer" target="_blank">{agencyName}</a> : agencyName}
            </p>
          )}
        </div>
        <nav aria-label="Footer">
          {NAV.slice(0, 3).map((l) => <a key={l.href} href={l.href}>{l.label}</a>)}
          {fb && <a href={fb} rel="noopener noreferrer" target="_blank">Facebook</a>}
          {ig && <a href={ig} rel="noopener noreferrer" target="_blank">Instagram</a>}
        </nav>
      </div>
    </footer>
  );
}

export function StickyBar({ m }: { m: Model }) {
  const b = m.business;
  const tel = b.phone ? `tel:${b.phone.replace(/[^\d+]/g, "")}` : "";
  return (
    <div className="s-sticky">
      {tel && <a className="s-btn s-btn-primary" href={tel}>📞 Call now</a>}
      <a className={`s-btn ${tel ? "s-btn-ghost" : "s-btn-primary"}`} href="#contact">
        {tel ? "Message us" : "Get in touch"}
      </a>
    </div>
  );
}
