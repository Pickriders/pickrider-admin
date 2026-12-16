/**
 * Shareable PNG ranking cards for the Rider stats page, drawn on a <canvas> in the browser.
 *
 * Why not `next/og`: this console has no route handlers and no server of its own beyond Next. An image
 * route would have to either forward the admin's bearer token to the core from the server or accept card
 * content from the browser, and Satori would fetch rider photo URLs server-side (a server-side request to
 * whatever host a photo URL names). Drawing here needs no new dependency, no server surface and no token
 * leaving the browser. Photos load with `crossOrigin="anonymous"`: a host that doesn't allow it falls back
 * to the rider's initials, so the canvas is never tainted and the download always works.
 *
 * Cards carry what the API gives for them: a display name ("Chidi O."), a photo and the numbers. Never a
 * phone number.
 */

export type RiderCategory = "fastest" | "mostKm" | "mostDeliveries" | "mostReliable";

export const RIDER_CATEGORIES: RiderCategory[] = ["fastest", "mostKm", "mostDeliveries", "mostReliable"];

/** The numbers a card reads off one ranked rider (a subset of the API's entry). */
export type CardEntry = {
  rank: number;
  riderId: string;
  name: string;
  photo?: string;
  deliveries: number;
  distanceKm: number;
  medianMins: number | null;
  completionRate: number;
  rating: number | null;
};

export const CATEGORY_META: Record<
  RiderCategory,
  { label: string; title: string; singular: string; blurb: string; tab: string }
> = {
  fastest: {
    label: "Fastest",
    tab: "fastest",
    title: "Fastest riders",
    singular: "Fastest rider",
    blurb: "Lowest median time from pickup to delivery",
  },
  mostKm: {
    label: "Most km",
    tab: "km",
    title: "Most kilometres",
    singular: "Most kilometres",
    blurb: "Distance delivered",
  },
  mostDeliveries: {
    label: "Most deliveries",
    tab: "deliveries",
    title: "Most deliveries",
    singular: "Most deliveries",
    blurb: "Deliveries completed",
  },
  mostReliable: {
    label: "Most reliable",
    tab: "reliable",
    title: "Most reliable riders",
    singular: "Most reliable rider",
    blurb: "Completion rate, fewest cancellations and releases, then rating",
  },
};

const number = (value: number, digits = 0) =>
  value.toLocaleString("en-NG", { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** The headline number for a rider in a category, as the card and the list show it. */
export function metricText(category: RiderCategory, entry: CardEntry): string {
  switch (category) {
    case "fastest":
      return entry.medianMins === null ? "-" : `${number(entry.medianMins, entry.medianMins % 1 ? 1 : 0)} min`;
    case "mostKm":
      return `${number(entry.distanceKm, entry.distanceKm % 1 ? 1 : 0)} km`;
    case "mostDeliveries":
      return `${number(entry.deliveries)} ${entry.deliveries === 1 ? "delivery" : "deliveries"}`;
    case "mostReliable":
      return `${number(entry.completionRate, entry.completionRate % 1 ? 1 : 0)}%`;
  }
}

/** The quieter line under a rider's name. */
export function supportingText(category: RiderCategory, entry: CardEntry): string {
  const deliveries = `${number(entry.deliveries)} ${entry.deliveries === 1 ? "delivery" : "deliveries"}`;
  const rating = entry.rating === null ? null : `${entry.rating.toFixed(1)} rating`;
  switch (category) {
    case "fastest":
      return `median, ${deliveries}`;
    case "mostKm":
    case "mostReliable":
      return [deliveries, rating].filter(Boolean).join(", ");
    case "mostDeliveries":
      return [`${number(entry.distanceKm, entry.distanceKm % 1 ? 1 : 0)} km`, rating].filter(Boolean).join(", ");
  }
}

/** "2026-11" as "November 2026". */
export function monthLabel(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number);
  if (!year || !monthNumber) return month;
  return new Date(Date.UTC(year, monthNumber - 1, 1)).toLocaleString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** The current Lagos month as YYYY-MM, for the picker's default and its upper bound. */
export function currentLagosMonth(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit" })
    .format(now)
    .slice(0, 7);
}

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
export const FIRST_STATS_MONTH = "2020-01";

/** The month in the URL when it is a real, started month; otherwise the current Lagos month. */
export function monthFromParam(raw: string | undefined, now = new Date()): string {
  const current = currentLagosMonth(now);
  if (!raw || !MONTH.test(raw) || raw > current || raw < FIRST_STATS_MONTH) return current;
  return raw;
}

const slug = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

/** pickriders-fastest-2026-11-en.png, or with the rider for a single-rider card. */
export function cardFileName(category: RiderCategory, month: string, stateName?: string | null, riderName?: string) {
  return (
    [
      "pickriders",
      slug(CATEGORY_META[category].tab),
      month,
      stateName ? slug(stateName) : null,
      riderName ? slug(riderName) : null,
    ]
      .filter(Boolean)
      .join("-") + ".png"
  );
}

/** Only https photos are fetched for a card; anything else (http, data:, javascript:) is skipped. */
export function safePhotoUrl(url?: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "R"
  );
}

// ── Drawing ───────────────────────────────────────────────────────────────────

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

const COLORS = {
  teal: "#3FA49F",
  tealDark: "#2F7B77",
  tealSoft: "#EAF6F5",
  plum: "#2E1030",
  ink: "#1E1F1F",
  muted: "#5C6363",
  white: "#FFFFFF",
  gold: "#E8B33A",
};
const FONT = "'Urbanist', 'Helvetica Neue', Arial, sans-serif";

/** What a card draws with: a 2D context and the photos that loaded (riderId to image). */
export type CardCanvas = Pick<
  CanvasRenderingContext2D,
  | "fillStyle"
  | "font"
  | "textAlign"
  | "textBaseline"
  | "fillRect"
  | "fillText"
  | "measureText"
  | "beginPath"
  | "arc"
  | "fill"
  | "save"
  | "restore"
  | "clip"
  | "drawImage"
  | "moveTo"
  | "lineTo"
  | "quadraticCurveTo"
  | "closePath"
>;
export type CardPhotos = Map<string, CanvasImageSource>;

export type CategoryCardInput = {
  category: RiderCategory;
  month: string;
  stateName?: string | null;
  entries: CardEntry[];
};

function roundedRect(ctx: CardCanvas, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/** Cuts text to fit `max` pixels, with an ellipsis. */
export function fitText(ctx: Pick<CardCanvas, "measureText">, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > max) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

function avatar(ctx: CardCanvas, entry: CardEntry, photos: CardPhotos, cx: number, cy: number, r: number) {
  const photo = photos.get(entry.riderId);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  if (photo) {
    ctx.drawImage(photo, cx - r, cy - r, r * 2, r * 2);
  } else {
    ctx.fillStyle = COLORS.tealSoft;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.fillStyle = COLORS.tealDark;
    ctx.font = `700 ${Math.round(r * 0.8)}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(initials(entry.name), cx, cy + 2);
  }
  ctx.restore();
}

function header(ctx: CardCanvas, kicker: string, title: string, subtitle: string) {
  ctx.fillStyle = COLORS.plum;
  ctx.fillRect(0, 0, CARD_WIDTH, 420);
  // A teal band along the bottom of the header.
  ctx.fillStyle = COLORS.teal;
  ctx.fillRect(0, 404, CARD_WIDTH, 16);

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = COLORS.teal;
  ctx.font = `800 44px ${FONT}`;
  ctx.fillText("pickriders", 80, 120);

  ctx.fillStyle = COLORS.tealSoft;
  ctx.font = `600 34px ${FONT}`;
  ctx.fillText(fitText(ctx, kicker.toUpperCase(), CARD_WIDTH - 160), 80, 210);

  ctx.fillStyle = COLORS.white;
  ctx.font = `800 76px ${FONT}`;
  ctx.fillText(fitText(ctx, title, CARD_WIDTH - 160), 80, 300);

  ctx.fillStyle = COLORS.tealSoft;
  ctx.font = `500 32px ${FONT}`;
  ctx.fillText(fitText(ctx, subtitle, CARD_WIDTH - 160), 80, 360);
}

function footer(ctx: CardCanvas) {
  ctx.fillStyle = COLORS.tealSoft;
  ctx.fillRect(0, CARD_HEIGHT - 110, CARD_WIDTH, 110);
  ctx.fillStyle = COLORS.tealDark;
  ctx.font = `700 30px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("Thank you for riding with Pickriders", CARD_WIDTH / 2, CARD_HEIGHT - 55);
}

const where = (month: string, stateName?: string | null) => [monthLabel(month), stateName || "All states"].join(", ");

/** One category's top riders (up to five) on a 1080x1350 card. */
export function drawCategoryCard(ctx: CardCanvas, input: CategoryCardInput, photos: CardPhotos) {
  const meta = CATEGORY_META[input.category];
  ctx.fillStyle = COLORS.white;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  header(ctx, where(input.month, input.stateName), meta.title, meta.blurb);

  const rows = input.entries.slice(0, 5);
  const top = 470;
  const rowHeight = 150;
  rows.forEach((entry, index) => {
    const y = top + index * rowHeight;
    roundedRect(ctx, 60, y, CARD_WIDTH - 120, rowHeight - 20, 28);
    ctx.fillStyle = index === 0 ? COLORS.tealSoft : "#F6F7F7";
    ctx.fill();

    // Rank
    ctx.fillStyle = index === 0 ? COLORS.gold : COLORS.teal;
    ctx.beginPath();
    ctx.arc(130, y + 65, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.white;
    ctx.font = `800 34px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(entry.rank), 130, y + 67);

    avatar(ctx, entry, photos, 240, y + 65, 46);

    const metric = metricText(input.category, entry);
    ctx.textAlign = "right";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = COLORS.plum;
    ctx.font = `800 44px ${FONT}`;
    ctx.fillText(metric, CARD_WIDTH - 100, y + 80);
    const metricWidth = ctx.measureText(metric).width;

    const nameMax = CARD_WIDTH - 100 - metricWidth - 40 - 310;
    ctx.textAlign = "left";
    ctx.fillStyle = COLORS.ink;
    ctx.font = `700 40px ${FONT}`;
    ctx.fillText(fitText(ctx, entry.name, nameMax), 310, y + 60);
    ctx.fillStyle = COLORS.muted;
    ctx.font = `500 28px ${FONT}`;
    ctx.fillText(fitText(ctx, supportingText(input.category, entry), nameMax), 310, y + 102);
  });

  if (!rows.length) {
    ctx.fillStyle = COLORS.muted;
    ctx.font = `600 36px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText("No riders qualified this month", CARD_WIDTH / 2, 700);
  }
  footer(ctx);
}

/** One rider's place in one category, with their photo large. */
export function drawRiderCard(
  ctx: CardCanvas,
  input: Omit<CategoryCardInput, "entries"> & { entry: CardEntry },
  photos: CardPhotos,
) {
  const meta = CATEGORY_META[input.category];
  const { entry } = input;
  ctx.fillStyle = COLORS.white;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  const title = entry.rank === 1 ? meta.singular : `#${entry.rank} ${meta.label.toLowerCase()}`;
  header(ctx, where(input.month, input.stateName), title, meta.blurb);

  avatar(ctx, entry, photos, CARD_WIDTH / 2, 640, 170);
  ctx.fillStyle = entry.rank === 1 ? COLORS.gold : COLORS.teal;
  ctx.beginPath();
  ctx.arc(CARD_WIDTH / 2 + 130, 780, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.white;
  ctx.font = `800 46px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`#${entry.rank}`, CARD_WIDTH / 2 + 130, 782);

  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = COLORS.ink;
  ctx.font = `800 72px ${FONT}`;
  ctx.fillText(fitText(ctx, entry.name, CARD_WIDTH - 160), CARD_WIDTH / 2, 910);
  ctx.fillStyle = COLORS.plum;
  ctx.font = `800 96px ${FONT}`;
  ctx.fillText(metricText(input.category, entry), CARD_WIDTH / 2, 1040);
  ctx.fillStyle = COLORS.muted;
  ctx.font = `500 36px ${FONT}`;
  ctx.fillText(fitText(ctx, supportingText(input.category, entry), CARD_WIDTH - 160), CARD_WIDTH / 2, 1110);
  footer(ctx);
}

/** Loads the riders' photos for a card; any that fail (CORS, 404, slow) are left out and drawn as initials. */
export async function loadCardPhotos(entries: CardEntry[], timeoutMs = 6000): Promise<CardPhotos> {
  const photos: CardPhotos = new Map();
  await Promise.all(
    entries.map(async (entry) => {
      const url = safePhotoUrl(entry.photo);
      if (!url) return;
      const image = await new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        const timer = setTimeout(() => resolve(null), timeoutMs);
        img.crossOrigin = "anonymous";
        img.referrerPolicy = "no-referrer";
        img.onload = () => {
          clearTimeout(timer);
          resolve(img);
        };
        img.onerror = () => {
          clearTimeout(timer);
          resolve(null);
        };
        img.src = url;
      });
      if (image) photos.set(entry.riderId, image);
    }),
  );
  return photos;
}

/** Draws a card on a fresh canvas and saves it as a PNG. */
export async function downloadCard(
  fileName: string,
  draw: (ctx: CardCanvas, photos: CardPhotos) => void,
  entries: CardEntry[],
): Promise<void> {
  const photos = await loadCardPhotos(entries);
  // A canvas draws with fonts already loaded: load the card's weights first (Urbanist is self-hosted).
  if ("fonts" in document) {
    await Promise.all(
      ["500", "600", "700", "800"].map((weight) => document.fonts.load(`${weight} 40px Urbanist`)),
    ).catch(() => undefined);
  }
  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser can't draw the card.");
  draw(ctx, photos);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("The card couldn't be saved.");
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
