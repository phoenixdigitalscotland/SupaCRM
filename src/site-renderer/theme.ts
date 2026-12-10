import type { CSSProperties } from "react";
import type { Theme } from "@/templates/types";

const SERIF = new Set([
  "Playfair Display",
  "DM Serif Display",
  "Lora",
  "Cormorant Garamond",
  "Fraunces",
]);
/** Display fonts that only ship a single (regular) weight. */
const SINGLE_WEIGHT = new Set(["Bebas Neue", "DM Serif Display"]);

const RADIUS: Record<Theme["radius"], string> = {
  sm: "6px",
  md: "10px",
  lg: "16px",
  xl: "24px",
};

function stack(name: string): string {
  return SERIF.has(name)
    ? `"${name}", Georgia, "Times New Roman", serif`
    : `"${name}", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`;
}

export function themeStyle(t: Theme): CSSProperties {
  return {
    "--s-primary": t.primary,
    "--s-on-primary": t.onPrimary,
    "--s-accent": t.accent,
    "--s-bg": t.bg,
    "--s-surface": t.surface,
    "--s-text": t.text,
    "--s-muted": t.muted,
    "--s-radius": RADIUS[t.radius] ?? RADIUS.lg,
    "--s-heading": stack(t.headingFont),
    "--s-body": stack(t.bodyFont),
    "--s-heading-weight": SINGLE_WEIGHT.has(t.headingFont) ? 400 : 600,
  } as CSSProperties;
}

/** Google Fonts stylesheet URL for the theme's font pair. */
export function fontsHref(t: Theme): string {
  const fam = (name: string, weights: string) =>
    `family=${name.replace(/ /g, "+")}${SINGLE_WEIGHT.has(name) ? "" : `:wght@${weights}`}`;
  const custom = (t.customFontName || "").trim().toLowerCase();
  const fonts = [t.headingFont, t.bodyFont].filter((f, i, arr) => {
    const name = (f || "").trim();
    if (!name) return false;
    if (custom && name.toLowerCase() === custom && t.customFontData) return false;
    return arr.indexOf(f) === i;
  });
  if (fonts.length === 0) return "";
  const parts =
    fonts.length === 1
      ? [fam(fonts[0], "400;500;600;700")]
      : [fam(fonts[0], "500;600;700"), fam(fonts[1], "400;500;600")];
  return `https://fonts.googleapis.com/css2?${parts.join("&")}&display=swap`;
}
