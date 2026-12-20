import type {
  ModuleDefinition,
  ModuleId,
  ModuleOptionDefinition,
  ModuleOptionValue,
  ModuleSelection,
  ModuleSelectionPatch,
  SiteModules,
  SiteModulesPatch,
} from "@/templates/types";

/**
 * Add-on catalogue. Core sections (hero, services, about, gallery, contact) are
 * fixed in every template and are intentionally not part of this catalogue.
 *
 * Enabled modules each render as their own page section, in order, before the
 * CTA/contact area. Module options are deliberately simple typed fields: text, number,
 * boolean, select and comma-separated lists. No arbitrary JSON is accepted.
 */

const text = (
  key: string,
  label: string,
  defaultValue = "",
  maxLength = 160,
  helper?: string,
): ModuleOptionDefinition => ({ key, label, type: "text", default: defaultValue, maxLength, helper });

const textarea = (
  key: string,
  label: string,
  defaultValue = "",
  maxLength = 500,
): ModuleOptionDefinition => ({ key, label, type: "textarea", default: defaultValue, maxLength });

const number = (
  key: string,
  label: string,
  defaultValue: number,
  min = 0,
  max = 1_000_000,
): ModuleOptionDefinition => ({ key, label, type: "number", default: defaultValue, min, max });

const boolean = (key: string, label: string, defaultValue = false): ModuleOptionDefinition => ({
  key,
  label,
  type: "boolean",
  default: defaultValue,
});

const select = (
  key: string,
  label: string,
  choices: string[],
  defaultValue: string = choices[0] ?? "",
): ModuleOptionDefinition => ({ key, label, type: "select", default: defaultValue, choices });

const csv = (key: string, label: string, defaultValue = "", maxLength = 500): ModuleOptionDefinition => ({
  key,
  label,
  type: "csv",
  default: defaultValue,
  maxLength,
});

export const MODULE_CATALOGUE: readonly ModuleDefinition[] = [
  {
    id: "booking",
    label: "Booking system",
    description: "Let visitors choose a date (or range) and send a booking request. (+£49)",
    icon: "calendar-days",
    defaultEnabled: false,
    options: [
      text("title", "Title", "Book an appointment", 120),
      text("subtitle", "Subtitle", "Pick a date and we’ll get back to confirm availability.", 180),
      text("buttonLabel", "Button label", "Request booking", 80),
      select("dateMode", "Date selection", ["single", "range"], "single"),
      number("durationMinutes", "Duration (minutes)", 30, 5, 480),
      text("calendarUrl", "External booking link (optional)", "", 300),
    ],
  },
  {
    id: "payments",
    label: "Payments / checkout",
    description: "Take a one-off payment from the website.",
    icon: "credit-card",
    defaultEnabled: false,
    /** Hidden from the add-on picker for now (kept for compatibility/export support). */
    hidden: true,
    options: [
      text("title", "Title", "Pay online", 120),
      number("amount", "Amount", 0, 0, 1_000_000),
      text("currency", "Currency", "GBP", 8),
      select("provider", "Provider", ["none", "stripe", "paypal"], "none"),
      text("buttonLabel", "Button label", "Pay now", 80),
    ],
  },
  {
    id: "quote-generator",
    label: "Dynamic quote generator",
    description: "Combine customer choices to produce an instant quote. (+£49)",
    icon: "calculator",
    defaultEnabled: false,
    options: [
      text("title", "Quote title", "Instant quote", 120),
      text("serviceLabel", "Service label", "Service", 80),
      csv("services", "Services (one per line)", "Window cleaning,Conservatory cleaning", 400),
      text("quantityLabel", "Quantity label", "Number of windows", 80),
      csv("quantities", "Quantity options", "1,2,3,4,5+", 300),
      text("locationLabel", "Location label", "Area", 80),
      csv("locations", "Location options", "Central,Nearby,Outer", 300),
      csv("locationPrices", "Location price adjustments", "Central:0,Nearby:5,Outer:10", 500),
      number("basePrice", "Base price", 0, 0, 1_000_000),
      number("pricePerUnit", "Price per unit", 0, 0, 100_000),
      text("currency", "Currency", "GBP", 8),
      text("buttonLabel", "Quote button label", "Get my quote", 80),
    ],
  },
  {
    id: "chatbot",
    label: "Chatbot",
    description: "Add a simple guided chat assistant. (+£49)",
    icon: "message-circle",
    defaultEnabled: false,
    options: [
      text("title", "Title", "Chat with us", 120),
      text("greeting", "Greeting", "Hi! How can we help?", 200),
      select("position", "Position", ["bottom-right", "bottom-left"], "bottom-right"),
    ],
  },
  {
    id: "advanced-forms",
    label: "Advanced forms",
    description: "Multi-step forms with optional payments. (+£49)",
    icon: "clipboard-list",
    defaultEnabled: false,
    options: [
      text("title", "Form title", "Request a quote", 120),
      number("steps", "Number of steps", 1, 1, 6),
      boolean("payments", "Take payment in form", false),
      select("paymentProvider", "Payment provider", ["none", "stripe", "paypal"], "none"),
      number("amount", "Fixed amount", 0, 0, 1_000_000),
      text("currency", "Currency", "GBP", 8),
      text("submitLabel", "Submit label", "Send request", 80),
    ],
  },
  {
    id: "blog",
    label: "Blog",
    description: "Show a small list of recent posts. (+£49)",
    icon: "newspaper",
    defaultEnabled: false,
    options: [
      text("title", "Title", "Latest posts", 120),
      number("postsToShow", "Posts to show", 3, 1, 12),
      text("category", "Category filter", "", 120),
    ],
  },
  {
    id: "newsletter",
    label: "Newsletter signup",
    description: "Collect email subscribers. (+£29)",
    icon: "mail",
    defaultEnabled: false,
    options: [
      text("title", "Title", "Newsletter signup", 120),
      text("buttonLabel", "Button label", "Subscribe", 80),
      text("successMessage", "Success message", "Thanks for subscribing.", 200),
    ],
  },
];

export const MODULE_IDS: readonly ModuleId[] = MODULE_CATALOGUE.map((m) => m.id);

const MODULE_BY_ID = new Map<ModuleId, ModuleDefinition>(MODULE_CATALOGUE.map((m) => [m.id, m]));
const MODULE_ORDER = new Map<ModuleId, number>(MODULE_CATALOGUE.map((m, i) => [m.id, i]));

export const ADDON_BASE_PRICE_GBP = 199;

/** One-off add-on prices shown in the demo picker and used in won-client totals. */
export function addonPriceGbp(id: ModuleId): number {
  return id === "newsletter" ? 29 : 49;
}

export function formatGbp(amount: number): string {
  return `£${amount}`;
}

export interface AddonLine {
  id: ModuleId;
  label: string;
  priceGbp: number;
}

export interface AddonSummary {
  lines: AddonLine[];
  count: number;
  totalGbp: number;
  basePriceGbp: number;
  grandTotalGbp: number;
  addonsText: string;
}

/** Summarise enabled, visible add-ons for email/PDF tokens. */
export function summarizeSelectedAddons(modules?: SiteModules | null): AddonSummary {
  const basePriceGbp = ADDON_BASE_PRICE_GBP;
  const lines = (modules?.selections ?? [])
    .slice()
    .sort((a, b) => a.order - b.order || (MODULE_ORDER.get(a.id) ?? 0) - (MODULE_ORDER.get(b.id) ?? 0))
    .filter((s) => s.enabled)
    .map((s) => {
      const def = MODULE_BY_ID.get(s.id);
      if (!def || def.hidden) return null;
      return { id: s.id, label: def.label, priceGbp: addonPriceGbp(s.id) };
    })
    .filter((line): line is AddonLine => Boolean(line));

  const totalGbp = lines.reduce((sum, line) => sum + line.priceGbp, 0);
  return {
    lines,
    count: lines.length,
    totalGbp,
    basePriceGbp,
    grandTotalGbp: basePriceGbp + totalGbp,
    addonsText: lines.length
      ? lines.map((line) => `- ${line.label}: ${formatGbp(line.priceGbp)}`).join("\n")
      : "- None",
  };
}


export function isModuleId(value: unknown): value is ModuleId {
  return typeof value === "string" && MODULE_BY_ID.has(value as ModuleId);
}

export function getModuleDefinition(id: ModuleId): ModuleDefinition {
  const def = MODULE_BY_ID.get(id);
  if (!def) throw new Error(`Unknown module: ${id}`);
  return def;
}

function clampOrder(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(MODULE_CATALOGUE.length - 1, Math.trunc(value)));
}

export function defaultOptionsFor(id: ModuleId): Record<string, ModuleOptionValue> {
  const options: Record<string, ModuleOptionValue> = {};
  for (const option of getModuleDefinition(id).options) {
    options[option.key] = option.default;
  }
  return options;
}

export function defaultModuleSelection(id: ModuleId): ModuleSelection {
  return {
    id,
    enabled: getModuleDefinition(id).defaultEnabled,
    order: MODULE_ORDER.get(id) ?? 0,
    options: defaultOptionsFor(id),
  };
}

export function defaultModuleSelections(): ModuleSelection[] {
  return MODULE_CATALOGUE.map((def) => defaultModuleSelection(def.id));
}

export function defaultSiteModules(): SiteModules {
  return { selections: defaultModuleSelections() };
}

function normalizeOptionValue(def: ModuleOptionDefinition, raw: unknown): ModuleOptionValue {
  if (raw === null || raw === undefined) return def.default;

  switch (def.type) {
    case "boolean": {
      if (typeof raw === "boolean") return raw;
      if (typeof raw === "string") {
        const lower = raw.trim().toLowerCase();
        if (lower === "true") return true;
        if (lower === "false") return false;
      }
      return def.default;
    }
    case "number": {
      const parsed = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : Number.NaN;
      if (!Number.isFinite(parsed)) return def.default;
      const min = typeof def.min === "number" ? def.min : Number.NEGATIVE_INFINITY;
      const max = typeof def.max === "number" ? def.max : Number.POSITIVE_INFINITY;
      return Math.max(min, Math.min(max, parsed));
    }
    case "select": {
      return typeof raw === "string" && def.choices?.includes(raw) ? raw : def.default;
    }
    case "text":
    case "textarea":
    case "csv": {
      if (typeof raw !== "string") return def.default;
      return raw.trim().slice(0, def.maxLength ?? 500);
    }
  }
}

export function normalizeModuleOptions(
  id: ModuleId,
  input: unknown,
  base: Record<string, ModuleOptionValue> = defaultOptionsFor(id),
): Record<string, ModuleOptionValue> {
  const def = getModuleDefinition(id);
  const options = { ...defaultOptionsFor(id), ...base };
  if (!input || typeof input !== "object" || Array.isArray(input)) return options;

  for (const [key, raw] of Object.entries(input as Record<string, unknown>)) {
    const optionDef = def.options.find((o) => o.key === key);
    if (!optionDef) continue;
    if (raw === null) {
      options[key] = optionDef.default;
      continue;
    }
    options[key] = normalizeOptionValue(optionDef, raw);
  }
  return options;
}

/** Returns all catalogue modules, deduplicated, ordered and with valid options. */
export function normalizeModuleSelections(input: unknown): ModuleSelection[] {
  const rows: ModuleSelection[] = [];
  const seen = new Set<ModuleId>();

  if (Array.isArray(input)) {
    for (const item of input) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const raw = item as Record<string, unknown>;
      if (!isModuleId(raw.id) || seen.has(raw.id)) continue;
      seen.add(raw.id);
      const fallback = defaultModuleSelection(raw.id);
      rows.push({
        id: raw.id,
        enabled: typeof raw.enabled === "boolean" ? raw.enabled : fallback.enabled,
        order: clampOrder(raw.order),
        options: normalizeModuleOptions(raw.id, raw.options),
      });
    }
  }

  for (const def of MODULE_CATALOGUE) {
    if (!seen.has(def.id)) rows.push(defaultModuleSelection(def.id));
  }

  return rows.sort((a, b) => a.order - b.order || (MODULE_ORDER.get(a.id) ?? 0) - (MODULE_ORDER.get(b.id) ?? 0));
}

/** Sanitizes untrusted patch input before it is persisted. */
export function normalizeModulePatch(input: unknown): SiteModulesPatch | undefined {
  if (!input || typeof input !== "object" || Array.isArray(input)) return undefined;
  const src = input as Record<string, unknown>;
  if (!Array.isArray(src.selections)) return undefined;

  const selections: ModuleSelectionPatch[] = [];
  const seen = new Set<ModuleId>();

  for (const item of src.selections) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const raw = item as Record<string, unknown>;
    if (!isModuleId(raw.id) || seen.has(raw.id)) continue;
    seen.add(raw.id);

    const patch: ModuleSelectionPatch = { id: raw.id };
    if (typeof raw.enabled === "boolean") patch.enabled = raw.enabled;
    if (typeof raw.order === "number" && Number.isFinite(raw.order)) patch.order = clampOrder(raw.order);
    if (raw.options && typeof raw.options === "object" && !Array.isArray(raw.options)) {
      const allowed = new Set(getModuleDefinition(raw.id).options.map((o) => o.key));
      const optionPatch: Record<string, ModuleOptionValue | null> = {};
      for (const [key, value] of Object.entries(raw.options as Record<string, unknown>)) {
        if (!allowed.has(key)) continue;
        if (value === null) {
          optionPatch[key] = null;
          continue;
        }
        const normalized = normalizeModuleOptions(raw.id, { [key]: value })[key];
        if (normalized !== undefined) optionPatch[key] = normalized;
      }
      if (Object.keys(optionPatch).length) patch.options = optionPatch;
    }
    if (patch.enabled === undefined && patch.order === undefined && !patch.options) continue;
    selections.push(patch);
  }

  return selections.length ? { selections } : undefined;
}

/** Sparse upsert of module selections onto a base model. */
export function applyModulePatch(
  base: SiteModules | undefined | null,
  patch: SiteModulesPatch | undefined | null,
): SiteModules {
  const current = normalizeModuleSelections(base?.selections);
  if (!patch?.selections?.length) return { selections: current };

  const byId = new Map<ModuleId, ModuleSelection>(current.map((s) => [s.id, s]));
  for (const raw of patch.selections) {
    if (!isModuleId(raw.id)) continue;
    const existing = byId.get(raw.id) ?? defaultModuleSelection(raw.id);
    byId.set(raw.id, {
      id: raw.id,
      enabled: raw.enabled ?? existing.enabled,
      order: raw.order ?? existing.order,
      options: raw.options ? normalizeModuleOptions(raw.id, raw.options, existing.options) : existing.options,
    });
  }

  return { selections: normalizeModuleSelections([...byId.values()]) };
}
