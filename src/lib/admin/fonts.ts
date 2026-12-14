/**
 * Selectable interface fonts; mirrors the storefront's list. Default is Urbanist (self-hosted).
 * `google` is the family's Google Fonts css2 query: it is fetched only when that font is applied,
 * so the default look never waits on a Google stylesheet before first paint.
 */
export const FONTS = [
  { id: "default", label: "Urbanist (default)", family: "var(--font-urbanist), Urbanist, sans-serif" },
  { id: "rubik", label: "Rubik", family: "Rubik, sans-serif", google: "Rubik:wght@400;500;600;700;800" },
  { id: "faktum", label: "Faktum", family: "var(--font-faktum-test), sans-serif" },
  {
    id: "space-grotesk",
    label: "Space Grotesk",
    family: "'Space Grotesk', sans-serif",
    google: "Space+Grotesk:wght@400;500;600;700",
  },
  { id: "inter", label: "Inter", family: "Inter, sans-serif", google: "Inter:wght@400;500;600;700;800" },
  { id: "barlow", label: "Barlow", family: "Barlow, sans-serif", google: "Barlow:wght@400;500;600;700;800" },
  { id: "quicksand", label: "Quicksand", family: "Quicksand, sans-serif", google: "Quicksand:wght@400;500;600;700" },
  { id: "saira", label: "Saira", family: "Saira, sans-serif", google: "Saira:wght@400;500;600;700;800" },
  { id: "poppins", label: "Poppins", family: "Poppins, sans-serif", google: "Poppins:wght@400;500;600;700;800" },
  {
    id: "montserrat",
    label: "Montserrat",
    family: "Montserrat, sans-serif",
    google: "Montserrat:wght@400;500;600;700;800",
  },
  {
    id: "work-sans",
    label: "Work Sans",
    family: "'Work Sans', sans-serif",
    google: "Work+Sans:wght@400;500;600;700;800",
  },
  { id: "dm-sans", label: "DM Sans", family: "'DM Sans', sans-serif", google: "DM+Sans:wght@400;500;600;700;800" },
  { id: "roboto", label: "Roboto", family: "Roboto, sans-serif", google: "Roboto:wght@400;500;700;900" },
  { id: "karla", label: "Karla", family: "Karla, sans-serif", google: "Karla:wght@400;500;600;700;800" },
  { id: "pt-sans", label: "PT Sans", family: "'PT Sans', sans-serif", google: "PT+Sans:wght@400;700" },
  {
    id: "julius-sans-one",
    label: "Julius Sans One",
    family: "'Julius Sans One', sans-serif",
    google: "Julius+Sans+One",
  },
  { id: "biorhyme", label: "BioRhyme", family: "BioRhyme, serif", google: "BioRhyme:wght@400;700;800" },
] as const;

export type FontId = (typeof FONTS)[number]["id"];

export function fontById(id: string | undefined | null) {
  return FONTS.find((entry) => entry.id === id) ?? FONTS[0];
}

/** The Google Fonts stylesheet for one family, or null for the self-hosted ones. */
export function googleFontHref(id: string | undefined | null): string | null {
  const entry = fontById(id);
  return "google" in entry ? `https://fonts.googleapis.com/css2?family=${entry.google}&display=swap` : null;
}

/** Adds the family's stylesheet to <head> once; a self-hosted font needs nothing. */
export function loadFont(id: string | undefined | null) {
  if (typeof document === "undefined") return;
  const href = googleFontHref(id);
  if (!href || document.head.querySelector(`link[data-admin-font="${fontById(id).id}"]`)) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  link.dataset.adminFont = fontById(id).id;
  document.head.appendChild(link);
}

export function applyFont(id: string | undefined | null) {
  if (typeof document === "undefined") return;
  loadFont(id);
  document.documentElement.style.setProperty("--admin-font", fontById(id).family);
}
