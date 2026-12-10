import type { CSSProperties } from "react";
import type { ModuleSelection, SiteModel } from "@/templates/types";
import { getModuleDefinition } from "@/templates/modules";
import { SiteIcon } from "./icons";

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
    <div className="s-module-shell">
      <div className="s-head s-head-center s-reveal">
        <span className="s-icon" aria-hidden="true">
          <SiteIcon name={def.icon} size={24} />
        </span>
        <span className="s-eyebrow" style={{ marginBottom: 0 }}>
          Add-on
        </span>
        <h2 className="s-h2">{title || def.label}</h2>
      </div>
      <div className="s-module-body s-reveal">{children}</div>
    </div>
  );
}

function bookingDays(): Array<{ iso: string; label: string; day: string; month: string }> {
  const out: Array<{ iso: string; label: string; day: string; month: string }> = [];
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  for (let i = 1; i <= 14; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const iso = d.toISOString().slice(0, 10);
    out.push({
      iso,
      label: d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }),
      day: d.toLocaleDateString("en-GB", { day: "numeric" }),
      month: d.toLocaleDateString("en-GB", { month: "short" }),
    });
  }
  return out;
}

function BookingModule({ selection, exportMode, m }: ModuleRenderProps) {
  const o = selection.options;
  const href = String(o.calendarUrl || "").trim();
  const dateMode = String(o.dateMode || "single") === "range" ? "range" : "single";
  const title = String(o.title || "Book an appointment");
  const subtitle = String(o.subtitle || "Pick a date and we’ll get back to confirm availability.");
  const button = String(o.buttonLabel || "Request booking");
  const duration = Math.max(5, Math.trunc(num(o.durationMinutes, 30)));
  const days = bookingDays();

  return (
    <ModuleShell selection={selection} title={title}>
      <p className="s-muted">{subtitle}</p>
      <p className="s-muted" style={{ fontSize: ".9rem", marginTop: ".35rem" }}>Appointments take about {duration} minutes.</p>
      <form className="s-module-form s-booking-form" data-booking-form data-date-mode={dateMode} action={exportMode ? "modules/booking/handler.php" : undefined} method={exportMode ? "post" : undefined} noValidate={exportMode}>
        {exportMode && <input type="hidden" name="_csrf" value="__CSRF__" />}
        <div style={{ display: "none" }} aria-hidden="true">
          <label>Leave this empty<input name="website_hp" tabIndex={-1} autoComplete="off" /></label>
        </div>
        <input type="hidden" name="date_mode" value={dateMode} data-booking-mode />
        <input type="hidden" name="date_start" value="" data-booking-start />
        <input type="hidden" name="date_end" value="" data-booking-end />

        <div className="s-booking-calendar" data-booking-calendar>
          <div className="s-booking-calendar-head">
            <span className="s-booking-calendar-title"><SiteIcon name="calendar-days" size={18} /> Choose {dateMode === "range" ? "a date range" : "a date"}</span>
            <span className="s-muted" style={{ fontSize: ".85rem" }}>{dateMode === "range" ? "Select start and end dates" : "Select one date"}</span>
          </div>
          <div className="s-booking-grid" role="group" aria-label="Available dates">
            {days.map((d) => (
              <button
                key={d.iso}
                type="button"
                className="s-booking-day"
                data-booking-day={d.iso}
                data-booking-label={d.label}
                aria-pressed="false"
              >
                <span className="s-booking-day-month">{d.month}</span>
                <span className="s-booking-day-num">{d.day}</span>
              </button>
            ))}
          </div>
          <p className="s-muted s-booking-selected" data-booking-selected aria-live="polite">No date selected yet.</p>
        </div>

        <label><span>Your name</span><input type="text" name="name" required maxLength={120} autoComplete="name" /></label>
        <label><span>Email</span><input type="email" name="email" required maxLength={190} autoComplete="email" /></label>
        <label><span>Phone (optional)</span><input type="tel" name="phone" maxLength={60} autoComplete="tel" /></label>
        <label><span>Notes (optional)</span><textarea name="notes" rows={3} maxLength={1200} placeholder="Anything we should know?" /></label>

        <div className="s-actions" style={{ marginTop: "1rem", alignItems: "center" }}>
          <button type="submit" className="s-btn s-btn-primary">{button}</button>
          {href && (
            <a className="s-btn s-btn-ghost" href={href} target={exportMode ? undefined : "_blank"} rel={exportMode ? undefined : "noreferrer"}>
              Use booking link
            </a>
          )}
        </div>
        <p className="s-form-status" data-booking-status data-module-status="booking" aria-live="polite"></p>
      </form>
      {exportMode && (
      <script
        dangerouslySetInnerHTML={{
          __html: `(function(){
  var f=document.currentScript&&document.currentScript.previousElementSibling;
  if(!f||!f.getAttribute||!f.hasAttribute('data-booking-form')) return;
  var mode=f.getAttribute('data-date-mode')||'single';
  var startInp=f.querySelector('[data-booking-start]');
  var endInp=f.querySelector('[data-booking-end]');
  var out=f.querySelector('[data-booking-selected]');
  var status=f.querySelector('[data-booking-status]');
  var days=[].slice.call(f.querySelectorAll('[data-booking-day]'));
  var start='', end='';
  function fmt(iso){ var btn=days.find(function(b){return b.getAttribute('data-booking-day')===iso;}); return btn?btn.getAttribute('data-booking-label')||iso:iso; }
  function render(){
    days.forEach(function(btn){
      var iso=btn.getAttribute('data-booking-day')||'';
      var active = iso===start || iso===end;
      var between = start && end && iso>start && iso<end;
      btn.classList.toggle('is-active', active);
      btn.classList.toggle('is-in-range', !!between);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    if(startInp) startInp.value=start;
    if(endInp) endInp.value=end;
    if(out){
      if(!start) out.textContent='No date selected yet.';
      else if(mode==='range' && end) out.textContent='Selected: '+fmt(start)+' to '+fmt(end);
      else if(mode==='range') out.textContent='Selected start: '+fmt(start)+' (choose an end date)';
      else out.textContent='Selected date: '+fmt(start);
    }
  }
  days.forEach(function(btn){
    btn.addEventListener('click', function(){
      var iso=btn.getAttribute('data-booking-day')||'';
      if(mode==='single'){ start=iso; end=''; }
      else {
        if(!start || (start && end)){ start=iso; end=''; }
        else if(iso < start){ end=start; start=iso; }
        else if(iso === start){ end=''; }
        else { end=iso; }
      }
      if(status) status.textContent='';
      render();
    });
  });
  f.addEventListener('submit', function(e){
    if(!start){
      e.preventDefault();
      if(status) { status.textContent='Please select a date first.'; status.className='s-form-status is-error'; }
      return;
    }
    if(mode==='range' && !end){ end=start; if(endInp) endInp.value=end; }
    if(!f.getAttribute('action')){
      e.preventDefault();
      if(status){ status.textContent='Booking request received (demo). We\\'ll confirm availability soon.'; status.className='s-form-status is-success'; }
      f.reset(); start=''; end=''; render();
    }
  });
  render();
})();`,
        }}
      />
      )}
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
      <p className="s-muted" style={{ fontSize: ".9rem", marginTop: ".5rem" }}>
        Payment checkout placeholder — no gateway is connected yet.
      </p>
    </ModuleShell>
  );
}

function QuoteModule({ selection, exportMode }: ModuleRenderProps) {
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
  const outputId = `quote-${selection.id}`;

  return (
    <ModuleShell selection={selection} title={String(o.title || "Instant quote")}>
      <form
        className="s-module-form"
        data-quote-form="1"
        data-base={base}
        data-per-unit={perUnit}
        data-currency={currency}
        action={exportMode ? "modules/quote-generator/handler.php" : undefined}
        method={exportMode ? "post" : undefined}
      >
        {exportMode && (
          <>
            <div data-module-status="__QUOTE_STATUS__"></div>
            <input type="hidden" name="_csrf" value="__CSRF_TOKEN__" />
            <input type="text" name="website_hp" tabIndex={-1} autoComplete="off" style={{ display: "none" }} />
          </>
        )}
        <label>
          Your name
          <input name="name" autoComplete="name" required={exportMode} disabled={!exportMode} />
        </label>
        <label>
          Your email
          <input name="email" type="email" autoComplete="email" required={exportMode} disabled={!exportMode} />
        </label>
        <label>
          Phone (optional)
          <input name="phone" type="tel" autoComplete="tel" disabled={!exportMode} />
        </label>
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
        <label>
          Anything else? (optional)
          <textarea name="details" rows={2} maxLength={2000} disabled={!exportMode} />
        </label>
        <button type={exportMode ? "submit" : "button"} className="s-btn s-btn-primary" data-quote-calc={outputId}>
          {String(o.buttonLabel || "Get my quote")}
        </button>
        <output className="s-module-output" id={outputId} aria-live="polite">
          Estimated quote: {currency} {base.toFixed(2)}
        </output>
      </form>
      {exportMode && (
      <script
        dangerouslySetInnerHTML={{
          __html: `(function(){var f=document.currentScript&&document.currentScript.previousElementSibling;if(!f||!f.matches('[data-quote-form]'))return;var btn=f.querySelector('[data-quote-calc]');var out=f.querySelector('output');function calc(){var base=Number(f.dataset.base||0),per=Number(f.dataset.perUnit||0),cur=f.dataset.currency||'GBP';var q=f.querySelector('[name=quantity]');var l=f.querySelector('[name=location]');var qty=Number((q&&q.selectedOptions[0]&&q.selectedOptions[0].dataset.num)||1);var adj=Number((l&&l.selectedOptions[0]&&l.selectedOptions[0].dataset.adjust)||0);var total=base+(per*qty)+adj;if(out)out.textContent='Estimated quote: '+cur+' '+total.toFixed(2);}if(btn)btn.addEventListener('click',calc);f.addEventListener('change',calc);calc();})();`,
        }}
      />
      )}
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
        <p className="s-muted" style={{ fontSize: ".85rem" }}>Chat placeholder ({position}). Chatbot wiring is not enabled yet.</p>
      </div>
    </ModuleShell>
  );
}

function AdvancedFormsModule({ selection, exportMode }: ModuleRenderProps) {
  const o = selection.options;
  const steps = Math.max(1, Math.min(6, Math.trunc(num(o.steps, 1))));
  const payments = Boolean(o.payments);
  const submitLabel = String(o.submitLabel || "Send request");
  const stepNumbers = Array.from({ length: steps }, (_, i) => i);

  return (
    <ModuleShell selection={selection} title={String(o.title || "Request a quote")}>
      <p className="s-muted">
        {steps} step form
        {payments
          ? ` with ${String(o.paymentProvider || "none") !== "none" ? String(o.paymentProvider) : "a"} payment step placeholder`
          : ""}
        .
      </p>
      <form
        className="s-module-form"
        data-advanced-form="1"
        action={exportMode ? "modules/advanced-forms/handler.php" : undefined}
        method={exportMode ? "post" : undefined}
      >
        {exportMode && (
          <>
            <div data-module-status="__ADVANCED_FORMS_STATUS__"></div>
            <input type="hidden" name="_csrf" value="__CSRF_TOKEN__" />
            <input type="text" name="website_hp" tabIndex={-1} autoComplete="off" style={{ display: "none" }} />
          </>
        )}
        <input type="hidden" name="steps" value={steps} />
        {stepNumbers.map((step) => (
          <div key={step} data-adv-step={step} hidden={step !== 0} className="s-module-step">
            <p className="s-muted" style={{ fontSize: ".85rem" }}>Step {step + 1} of {steps}</p>
            {step === 0 && (
              <>
                <label>Your name<input name="name" autoComplete="name" disabled={!exportMode} /></label>
                <label>Your email<input name="email" type="email" autoComplete="email" disabled={!exportMode} /></label>
                <label>Phone (optional)<input name="phone" type="tel" autoComplete="tel" disabled={!exportMode} /></label>
                {steps === 1 && <label>Details<textarea name="details" rows={3} maxLength={5000} disabled={!exportMode} /></label>}
              </>
            )}
            {step === 1 && (
              <label>Details<textarea name="details" rows={3} maxLength={5000} disabled={!exportMode} /></label>
            )}
            {step === 2 && (
              <>
                <label>Budget (optional)<input name="budget" disabled={!exportMode} /></label>
                <label>Preferred date (optional)<input name="preferred_date" type="date" disabled={!exportMode} /></label>
              </>
            )}
            {step >= 3 && (
              <label>Additional details {step + 1}<textarea name={`notes_${step + 1}`} rows={2} maxLength={2000} disabled={!exportMode} /></label>
            )}
          </div>
        ))}
        {payments && (
          <p className="s-muted" style={{ fontSize: ".9rem" }}>
            Payment step placeholder: {String(o.currency || "GBP")} {num(o.amount, 0).toFixed(2)} — no gateway is connected yet.
          </p>
        )}
        <div className="s-module-step-actions">
          {steps > 1 && <button type="button" className="s-btn s-btn-ghost" data-adv-prev hidden>Back</button>}
          {steps > 1 && <button type="button" className="s-btn s-btn-primary" data-adv-next>Next</button>}
          <button type={exportMode ? "submit" : "button"} className="s-btn s-btn-primary" data-adv-submit hidden={steps > 1} disabled={!exportMode}>
            {submitLabel}
          </button>
        </div>
      </form>
      {exportMode && (
      <script
        dangerouslySetInnerHTML={{
          __html: `(function(){var f=document.currentScript&&document.currentScript.previousElementSibling;if(!f||!f.matches('[data-advanced-form]'))return;var steps=f.querySelectorAll('[data-adv-step]');if(!steps.length)return;var i=0,prev=f.querySelector('[data-adv-prev]'),next=f.querySelector('[data-adv-next]'),submit=f.querySelector('[data-adv-submit]');function render(){for(var n=0;n<steps.length;n++)steps[n].hidden=n!==i;if(prev)prev.hidden=i===0;if(next)next.hidden=i>=steps.length-1;if(submit)submit.hidden=i<steps.length-1;}f.addEventListener('click',function(e){var t=e.target,b=t&&t.closest?t.closest('button'):null;if(!b)return;if(b.hasAttribute('data-adv-next')){i=Math.min(steps.length-1,i+1);render();}else if(b.hasAttribute('data-adv-prev')){i=Math.max(0,i-1);render();}});f.addEventListener('submit',function(e){if(i<steps.length-1){e.preventDefault();i++;render();}});render();})();`,
        }}
      />
      )}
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
            <p className="s-muted">Placeholder content — blog publishing is not enabled yet.</p>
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
        action={exportMode ? "modules/newsletter/handler.php" : undefined}
        method={exportMode ? "post" : undefined}
      >
        {exportMode && (
          <>
            <div data-module-status="__NEWSLETTER_STATUS__"></div>
            <input type="hidden" name="_csrf" value="__CSRF_TOKEN__" />
            <input type="text" name="website_hp" tabIndex={-1} autoComplete="off" style={{ display: "none" }} />
          </>
        )}
        <label className="s-module-grow">
          Email
          <input type="email" name="email" required={exportMode} disabled={!exportMode} placeholder="you@example.com" />
        </label>
        <button type={exportMode ? "submit" : "button"} className="s-btn s-btn-primary" disabled={!exportMode}>
          {String(o.buttonLabel || "Subscribe")}
        </button>
      </form>
      <p className="s-muted" style={{ fontSize: ".9rem", marginTop: ".5rem" }}>
        {exportMode ? String(o.successMessage || "Thanks for subscribing.") : "Newsletter placeholder — DB-backed in the exported site."}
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
    <>
      {enabled.map((selection, index) => {
        const Renderer = RENDERERS[selection.id];
        if (!Renderer) return null;
        const def = getModuleDefinition(selection.id);
        return (
          <section
            key={selection.id}
            id={`module-${selection.id}`}
            className={`s-section s-module-section${index % 2 === 0 ? " s-alt" : ""}`}
            aria-label={def.label}
          >
            <div className="s-container">
              <Renderer m={m} selection={selection} exportMode={exportMode} />
            </div>
          </section>
        );
      })}
    </>
  );
}
