import type { Tone } from "@/components/kit";
import { RiderDocumentState } from "@/services";

/**
 * Rider documents in the console: labels and colours for where a document stands, and the form
 * helpers for a state's reminder days. The rules themselves live in backend-api
 * (src/rider-documents/rider-document-rules.ts); this only presents what it sends.
 */
export const DOCUMENT_STATE_LABEL: Record<RiderDocumentState, string> = {
  [RiderDocumentState.VALID]: "Valid",
  [RiderDocumentState.MISSING]: "Not sent",
  [RiderDocumentState.PENDING_REVIEW]: "Waiting for review",
  [RiderDocumentState.REJECTED]: "Turned down",
  [RiderDocumentState.NEEDS_EXPIRY]: "Needs expiry date",
  [RiderDocumentState.EXPIRED]: "Expired",
};

export function documentStateTone(state: RiderDocumentState): Tone {
  switch (state) {
    case RiderDocumentState.VALID:
      return "success";
    case RiderDocumentState.PENDING_REVIEW:
      return "info";
    case RiderDocumentState.EXPIRED:
    case RiderDocumentState.REJECTED:
      return "danger";
    default:
      return "warning";
  }
}

/** "30, 7, 1" → [30, 7, 1] (largest first, no repeats), or an error for the form. */
export function parseReminderDays(text: string): { days: number[] } | { error: string } {
  const parts = text
    .split(/[\s,]+/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (!parts.length) return { error: "Give at least one day" };
  const days: number[] = [];
  for (const part of parts) {
    const n = Number(part);
    if (!Number.isInteger(n) || n < 1 || n > 365)
      return { error: `“${part}” is not a whole number of days from 1 to 365` };
    days.push(n);
  }
  const unique = [...new Set(days)].sort((a, b) => b - a);
  if (unique.length > 6) return { error: "Six reminders at most" };
  return { days: unique };
}

/** "30, 7 and 1 days before" for the state list. */
export function reminderDaysLabel(days: number[]): string {
  if (!days.length) return "No reminders";
  const list = days.length === 1 ? `${days[0]}` : `${days.slice(0, -1).join(", ")} and ${days[days.length - 1]}`;
  return `${list} day${days.length === 1 && days[0] === 1 ? "" : "s"} before`;
}

/** A yyyy-mm-dd for a date input, from an ISO date (expiry dates are calendar days at midnight UTC). */
export function dateInputValue(value: string | null | undefined): string {
  return value ? value.slice(0, 10) : "";
}

/** The key the core accepts for a new document type, from its name: "LASDRI card" → "lasdri-card". */
export function documentKeyFromName(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
}
