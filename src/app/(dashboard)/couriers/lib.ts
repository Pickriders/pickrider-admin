import { count, day } from "@/lib/admin/format";
import type { RatingSummaryDto } from "@/services";

/**
 * `rating { average, count }` on a rider row: the core's RatingSummaryDto without the star
 * distribution. Absent until the API sends it, null before any review.
 */
export type RiderRating =
  | Partial<Pick<RatingSummaryDto, "average" | "count">>
  | { average?: number | null; count?: number | null }
  | null
  | undefined;

/**
 * What the leaderboard shows for a rider's rating: the average to one decimal, the number of
 * reviews behind it and a caption for the title. Null when the API sent nothing or the rider has
 * no reviews yet, so the row can say "No ratings" instead of a misleading 0.0.
 */
export function ratingDisplay(rating: RiderRating): { average: string; reviews: string; caption: string } | null {
  if (!rating) return null;
  const reviews = rating.count ?? 0;
  const average = rating.average;
  if (reviews <= 0 || typeof average !== "number" || Number.isNaN(average)) return null;
  const shown = average.toFixed(1);
  return {
    average: shown,
    reviews: count(reviews),
    caption: `${shown} out of 5 from ${count(reviews)} ${reviews === 1 ? "rating" : "ratings"}`,
  };
}

/** The "Recently verified" windows the couriers page offers, in days. 30 is the default. */
export const VERIFIED_WINDOWS = [7, 30, 90] as const;
export const DEFAULT_VERIFIED_WINDOW = 30;

/**
 * `?verifiedWithinDays` from the URL as the core accepts it (a whole number from 1 to 365), or
 * undefined. A hand-edited URL with anything else is dropped here instead of reaching the API,
 * which refuses it with a 400.
 */
export function verifiedWindow(raw: string | undefined | null): number | undefined {
  if (!raw || !/^\d{1,3}$/.test(raw.trim())) return undefined;
  const days = Number(raw.trim());
  return days >= 1 && days <= 365 ? days : undefined;
}

// Calendar days in Lagos time (the platform's), so "yesterday" means the same to every admin.
const lagosDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" });
const lagosDay = (date: Date) => Date.parse(`${lagosDate.format(date)}T00:00:00Z`);

/**
 * When a rider's licence was approved, in words: "Verified today", "Verified yesterday",
 * "Verified 3 days ago", then the date once it is a month old. An ESTIMATED time (backfilled from
 * the account's last update) only bounds the approval, so it reads "Verified by 3 Dec". Empty
 * when there is no time on file.
 */
export function verifiedLabel(
  value: string | Date | null | undefined,
  source?: string | null,
  now: Date = new Date(),
): string {
  if (!value) return "";
  const then = new Date(value);
  if (Number.isNaN(then.getTime())) return "";
  if (source === "ESTIMATED") return `Verified by ${day(then)}`;
  const days = Math.max(0, Math.round((lagosDay(now) - lagosDay(then)) / 86_400_000));
  if (days === 0) return "Verified today";
  if (days === 1) return "Verified yesterday";
  if (days < 30) return `Verified ${days} days ago`;
  return `Verified ${day(then)}`;
}
