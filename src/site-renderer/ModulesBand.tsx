import type { CSSProperties } from "react";
import type { ModuleSelection, SiteModel } from "@/templates/types";
import { getModuleDefinition } from "@/templates/modules";

type Model = SiteModel;
type ModuleRenderProps = { m: Model; selection: ModuleSelection; exportMode: boolean };

function csvList(value: unknown): string[] {
  return String(value ?? "")
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function num(value: unknown, fallback = 0): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function ModuleShell({
  selection,
  title,
  children,
}: {
  selection: ModuleSelection;
  title: string;
  children: React.ReactNode;
}) {
  const def = getModuleDefinition(selection.id);
  return (
    <article className="s-card s-module-card s-reveal" id={`module-${selection.id}`}>
      <div className="s-module-head">
        <span className="s-icon" aria-hidden="true">
          {def.icon}
        </span>
        <div>
          <p className="s-eyebrow" style={{ marginBottom: ".35rem" }}>
            Add-on
          </p>
          <h3 className="s-h3">{title || def.label}</h3>
        </div>
      </div>
      <div className="s-module-body">{children}</div>
    </article>
  );
}

function BookingModule({ selection, exportMode }: ModuleRenderProps) {
  const o = selection.options;
  const href = String(o.calendarUrl || "").trim();
  return (
    <ModuleShell selection={selection} title={String(o.title || "Book an appointment")}>
      <p className="s-muted">Appointments take about {num(o.durationMinutes, 30)} minutes.</p>
      <div className="s-actions" style={{ marginTop: "1rem" }}>
        {href ? (
          <a className="s-btn s-btn-primary" href={href} target={exportMode ? undefined : "_blank"} rel={exportMode ? undefined : "noreferrer"}>
            {String(o.buttonLabel || "Book now")}
          </a>
        ) : (
          <span className="s-btn s-btn-ghost" aria-disabled="true">
            {String(o.buttonLabel || "Book now")}
          </span>
        )}
      </div>
      {!href && <p className="s-muted" style={{ fontSize: ".9rem", marginTop: ".5rem" }}>Booking link coming soon.</p>}
    </ModuleShell>
  );
}

function PaymentsModule({ selection }: ModuleRenderProps) {
  const o = selection.options;
  const amount = num(o.amount, 0);
  const currency = String(o.currency || "GBP");
  const provider = String(o.provider || "none");
  return (
    <ModuleShell selection={selection} title={String(o.title || "Pay online")}>
      <p className="s-muted">
        {amount > 0 ? `${currency} ${amount.toFixed(2)}` : "Amount to be confirmed"} {provider !== "none" ? `via ${provider}` : ""}
      </p>
      <div className="s-actions" style={{ marginTop: "1rem" }}>
        <button type="button" className="s-btn s-btn-primary" disabled>
          {String(o.buttonLabel || "Pay now")}
        </button>
      </div>
      <p className="s-muted" style={{ fontSize: ".9rem", marginTop: ".5rem" }}>Payment checkout placeholder — enabled in exported PHP module.</p>
    </ModuleShell>
  );
}

function QuoteModule({ selection }: ModuleRenderProps) {
  const o = selection.options;
  const services = csvList(o.services);
  const quantities = csvList(o.quantities);
  const locations = csvList(o.locations);
  const locationPrices = new Map<string, number>();
  for (const entry of csvList(o.locationPrices)) {
    const [k, v] = entry.split(":").map((s) => s.trim());
    if (k) locationPrices.set(k, num(v, 0));
  }
  const base = num(o.basePrice, 0);
  const perUnit = num(o.pricePerUnit, 0);
  const currency = String(o.currency || "GBP");
  const id = `quote-${selection.id}`;

  return (
    <ModuleShell selection={selection} title={String(o.title || "Instant quote")}>
      <form className="s-module-form" data-quote-form="1" data-base={base} data-per-unit={perUnit} data-currency={currency}>
        <label>
          {String(o.serviceLabel || "Service")}
          <select name="service">
            {services.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          {String(o.quantityLabel || "Quantity")}
          <select name="quantity">
            {quantities.map((q) => (
              <option key={q} value={q} data-num={q.replace(/[^\d.]/g, "") || "1"}>{q}</option>
            ))}
          </select>
        </label>
        <label>
          {String(o.locationLabel || "Location")}
          <select name="location">
            {locations.map((l) => (
              <option key={l} value={l} data-adjust={locationPrices.get(l) ?? 0}>{l}</option>
            ))}
          </select>
        </label>
        <button type="button" className="s-btn s-btn-primary" data-quote-calc={id}>
          {String(o.buttonLabel || "Get my quote")}
        </button>
        <output className="s-module-output" id={id} aria-live="polite">
          Estimated quote: {currency} {base.toFixed(2)}
        </output>
      </form>
      <script
        dangerouslySetInnerHTML={{
          __html: `(function(){var f=document.currentScript&&document.currentScript.previousElementSibling;if(!f||!f.matches('[data-quote-form]'))return;var btn=f.querySelector('[data-quote-calc]');var out=f.querySelector('output');function calc(){var base=Number(f.dataset.base||0),per=Number(f.dataset.perUnit||0),cur=f.dataset.currency||'GBP';var q=f.querySelector('[name=quantity]');var l=f.querySelector('[name=location]');var qty=Number((q&&q.selectedOptions[0]&&q.selectedOptions[0].dataset.num)||1);var adj=Number((l&&l.selectedOptions[0]&&l.selectedOptions[0].dataset.adjust)||0);var total=base+(per*qty)+adj;if(out)out.textContent='Estimated quote: '+cur+' '+total.toFixed(2);}if(btn)btn.addEventListener('click',calc);f.addEventListener('change',calc);})();`,
        }}
      />
    </ModuleShell>
  );
}

function ChatbotModule({ selection }: ModuleRenderProps) {
  const o = selection.options;
  const position = String(o.position || "bottom-right");
  const style: CSSProperties = { marginTop: "1rem" };
  return (
    <ModuleShell selection={selection} title={String(o.title || "Chat with us")}>
      <p className="s-muted">{String(o.greeting || "Hi! How can we help?")}</p>
      <div style={style} className="s-module-chat">
        <div className="s-module-chat-bubble">{String(o.greeting || "Hi! How can we help?")}</div>
        <input type="text" placeholder="Type a message…" disabled className="s-module-input" />
        <p className="s-muted" style={{ fontSize: ".85rem" }}>Chat placeholder ({position}). Full chatbot wiring added in export module.</p>
      </div>
    </ModuleShell>
  );
}

function AdvancedFormsModule({ selection }: ModuleRenderProps) {
  const o = selection.options;
  const steps = Math.max(1, Math.min(6, Math.trunc(num(o.steps, 1))));
  const payments = Boolean(o.payments);
  return (
    <ModuleShell selection={selection} title={String(o.title || "Request a quote")}>
      <p className="s-muted">{steps} step form{payments ? ` with ${String(o.paymentProvider || "payment")} payment` : ""}.</p>
      <form className="s-module-form" onSubmit={(e) => e.preventDefault()}>
        <label>Name<input type="text" name="name" disabled /></label>
        <label>Email<input type="email" name="email" disabled /></label>
        <label>Details<textarea name="details" rows={3} disabled /></label>
        {payments && <p className="s-muted" style={{ fontSize: ".9rem" }}>Payment step placeholder: {String(o.currency || "GBP")} {num(o.amount, 0).toFixed(2)}</p>}
        <button type="button" className="s-btn s-btn-primary" disabled>
          {String(o.submitLabel || "Send request")}
        </button>
      </form>
    </ModuleShell>
  );
}

function BlogModule({ selection }: ModuleRenderProps) {
  const o = selection.options;
  const count = Math.max(1, Math.min(12, Math.trunc(num(o.postsToShow, 3))));
  const category = String(o.category || "").trim();
  return (
    <ModuleShell selection={selection} title={String(o.title || "Latest posts")}>
      {category && <p className="s-muted">Category: {category}</p>}
      <div className="s-module-posts">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="s-module-post">
            <strong>Sample post {i + 1}</strong>
            <p className="s-muted">Placeholder content — connect your blog in the exported module.</p>
          </div>
        ))}
      </div>
    </ModuleShell>
  );
}

function NewsletterModule({ selection, exportMode }: ModuleRenderProps) {
  const o = selection.options;
  return (
    <ModuleShell selection={selection} title={String(o.title || "Newsletter signup")}>
      <form
        className="s-module-form s-module-inline"
        action={exportMode ? "newsletter.php" : undefined}
        method={exportMode ? "post" : undefined}
        onSubmit={exportMode ? undefined : (e) => e.preventDefault()}
      >
        <label className="s-module-grow">
          Email
          <input type="email" name="email" required={exportMode} disabled={!exportMode} placeholder="you@example.com" />
        </label>
        <button type={exportMode ? "submit" : "button"} className="s-btn s-btn-primary" disabled={!exportMode}>
          {String(o.buttonLabel || "Subscribe")}
        </button>
      </form>
      <p className="s-muted" style={{ fontSize: ".9rem", marginTop: ".5rem" }}>
        {exportMode ? String(o.successMessage || "Thanks for subscribing.") : "Newsletter placeholder — DB-backed in PHP export."}
      </p>
    </ModuleShell>
  );
}

const RENDERERS: Record<string, (props: ModuleRenderProps) => React.ReactElement> = {
  booking: BookingModule,
  payments: PaymentsModule,
  "quote-generator": QuoteModule,
  chatbot: ChatbotModule,
  "advanced-forms": AdvancedFormsModule,
  blog: BlogModule,
  newsletter: NewsletterModule,
};

export function ModulesBand({ m, exportMode = false }: { m: Model; exportMode?: boolean }) {
  const enabled = [...(m.modules?.selections ?? [])]
    .filter((s) => s.enabled)
    .sort((a, b) => a.order - b.order);

  if (!enabled.length) return null;

  return (
    <section id="modules" className="s-section s-alt s-modules-band">
      <div className="s-container">
        <div className="s-head s-reveal s-head-center">
          <span className="s-eyebrow" style={{ marginBottom: 0 }}>Add-ons</span>
          <h2 className="s-h2">Extra features</h2>
          <p className="s-lead">Optional features selected for this site.</p>
        </div>
        <div className="s-modules-grid">
          {enabled.map((selection) => {
            const Renderer = RENDERERS[selection.id];
            if (!Renderer) return null;
            return <Renderer key={selection.id} m={m} selection={selection} exportMode={exportMode} />;
          })}
        </div>
      </div>
    </section>
  );
}
