"use client";

import { useEffect } from "react";

function enhanceBookingForms() {
  document.querySelectorAll<HTMLFormElement>("form[data-booking-form]").forEach((f) => {
    if (f.dataset.enhanced === "1") return;
    f.dataset.enhanced = "1";
    const mode = f.getAttribute("data-date-mode") || "single";
    const startInp = f.querySelector<HTMLInputElement>("[data-booking-start]");
    const endInp = f.querySelector<HTMLInputElement>("[data-booking-end]");
    const out = f.querySelector<HTMLElement>("[data-booking-selected]");
    const status = f.querySelector<HTMLElement>("[data-booking-status]");
    const days = Array.from(f.querySelectorAll<HTMLButtonElement>("[data-booking-day]"));
    let start = "";
    let end = "";
    const fmt = (iso: string) => {
      const btn = days.find((b) => b.getAttribute("data-booking-day") === iso);
      return btn?.getAttribute("data-booking-label") || iso;
    };
    const render = () => {
      days.forEach((btn) => {
        const iso = btn.getAttribute("data-booking-day") || "";
        const active = iso === start || iso === end;
        const between = !!(start && end && iso > start && iso < end);
        btn.classList.toggle("is-active", active);
        btn.classList.toggle("is-in-range", between);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      });
      if (startInp) startInp.value = start;
      if (endInp) endInp.value = end;
      if (out) {
        if (!start) out.textContent = "No date selected yet.";
        else if (mode === "range" && end) out.textContent = "Selected: " + fmt(start) + " to " + fmt(end);
        else if (mode === "range") out.textContent = "Selected start: " + fmt(start) + " (choose an end date)";
        else out.textContent = "Selected date: " + fmt(start);
      }
    };
    days.forEach((btn) => {
      btn.addEventListener("click", () => {
        const iso = btn.getAttribute("data-booking-day") || "";
        if (mode === "single") {
          start = iso;
          end = "";
        } else {
          if (!start || (start && end)) {
            start = iso;
            end = "";
          } else if (iso < start) {
            end = start;
            start = iso;
          } else if (iso === start) {
            end = "";
          } else {
            end = iso;
          }
        }
        if (status) { status.textContent = ""; status.className = "s-form-status"; }
        render();
      });
    });
    f.addEventListener("submit", (e) => {
      if (!start) {
        e.preventDefault();
        if (status) {
          status.textContent = "Please select a date first.";
          status.className = "s-form-status is-error";
        }
        return;
      }
      if (mode === "range" && !end) {
        end = start;
        if (endInp) endInp.value = end;
      }
      if (!f.getAttribute("action")) {
        e.preventDefault();
        if (status) {
          status.textContent = "Booking request received (demo). We'll confirm availability soon.";
          status.className = "s-form-status is-success";
        }
        f.reset();
        start = "";
        end = "";
        render();
      }
    });
    render();
  });
}

function enhanceQuoteForms() {
  document.querySelectorAll<HTMLFormElement>("form[data-quote-form]").forEach((f) => {
    if (f.dataset.enhanced === "1") return;
    f.dataset.enhanced = "1";
    const base = Number(f.getAttribute("data-base") || "0");
    const per = Number(f.getAttribute("data-per-unit") || "0");
    const currency = f.getAttribute("data-currency") || "GBP";
    const out = f.querySelector<HTMLOutputElement>("output");
    const qty = f.querySelector<HTMLSelectElement>("[name=quantity]");
    const location = f.querySelector<HTMLSelectElement>("[name=location]");
    function calc() {
      const q = Number((qty?.selectedOptions?.[0] as HTMLOptionElement | undefined)?.dataset.num || "1");
      const adj = Number((location?.selectedOptions?.[0] as HTMLOptionElement | undefined)?.dataset.adjust || "0");
      const total = base + per * q + adj;
      if (out) out.textContent = "Estimated quote: " + currency + " " + total.toFixed(2);
    }
    f.addEventListener("change", calc);
    f.addEventListener("input", calc);
    f.querySelector("[data-quote-calc]")?.addEventListener("click", (e) => { e.preventDefault(); calc(); });
    calc();
  });
}

function enhanceAdvancedForms() {
  document.querySelectorAll<HTMLFormElement>("form[data-advanced-form]").forEach((f) => {
    if (f.dataset.enhanced === "1") return;
    f.dataset.enhanced = "1";
    const steps = Array.from(f.querySelectorAll<HTMLElement>("[data-adv-step]"));
    if (!steps.length) return;
    let i = 0;
    const prev = f.querySelector<HTMLButtonElement>("[data-adv-prev]");
    const next = f.querySelector<HTMLButtonElement>("[data-adv-next]");
    const submit = f.querySelector<HTMLButtonElement>("[data-adv-submit]");
    function render() {
      steps.forEach((s, n) => { s.hidden = n !== i; });
      if (prev) prev.hidden = i === 0;
      if (next) next.hidden = i >= steps.length - 1;
      if (submit) submit.hidden = i < steps.length - 1;
    }
    f.addEventListener("click", (e) => {
      const t = e.target as HTMLElement | null;
      const b = t?.closest?.("button") as HTMLButtonElement | null;
      if (!b) return;
      if (b.hasAttribute("data-adv-next")) {
        i = Math.min(steps.length - 1, i + 1);
        render();
      } else if (b.hasAttribute("data-adv-prev")) {
        i = Math.max(0, i - 1);
        render();
      }
    });
    f.addEventListener("submit", (e) => {
      if (i < steps.length - 1) {
        e.preventDefault();
        i++;
        render();
      }
    });
    render();
  });
}

function enhanceCustomizeTriggers() {
  document.querySelectorAll<HTMLElement>("[data-open-customize]").forEach((el) => {
    if (el.dataset.enhanced === "1") return;
    el.dataset.enhanced = "1";
    el.addEventListener("click", (e) => {
      e.preventDefault();
      window.dispatchEvent(new Event("open-customize-dialog"));
    });
  });

  document.querySelectorAll<HTMLDetailsElement>(".s-mobile-details").forEach((details) => {
    if (details.dataset.enhanced === "1") return;
    details.dataset.enhanced = "1";
    details.querySelectorAll<HTMLAnchorElement>("a[href]").forEach((a) => {
      a.addEventListener("click", () => {
        details.open = false;
      });
    });
  });
}

export default function ModulesEnhancer() {
  useEffect(() => {
    const run = () => {
      enhanceBookingForms();
      enhanceQuoteForms();
      enhanceAdvancedForms();
      enhanceCustomizeTriggers();
    };
    run();
    const obs = new MutationObserver(() => run());
    obs.observe(document.body, { childList: true, subtree: true });
    return () => obs.disconnect();
  }, []);
  return null;
}
