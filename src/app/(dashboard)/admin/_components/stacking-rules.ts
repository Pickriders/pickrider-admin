import type { StateConfig } from "@/lib/admin/api";

/**
 * Order stacking per state, in three modes that share "Most orders when stacking":
 * - Same store (master switch): a rider holding an order from a store branch may take more orders from it until
 *   they have collected everything there. Each store's switch and distance live in the storefront admin.
 * - On your way: a rider at "Max active orders per rider" may take one more order when it is on their way
 *   (current order picked up, drop-offs close together, small detour).
 * - Next job: a rider finishing their run may take an order whose pickup is near their last drop-off.
 * Defaults match the core's, so a state that never set them shows what is actually applied.
 */
export type StackingKnobs = Required<
  Pick<
    StateConfig,
    | "stackingEnabled"
    | "maxStackedOrders"
    | "stackDropoffRadiusKm"
    | "stackMaxDetourKm"
    | "nextNearbyEnabled"
    | "nextPickupRadiusKm"
    | "nextFinishWithinKm"
    | "sameStoreStackingEnabled"
    | "stackingDays"
  >
>;

export function stackingKnobs(c: StateConfig): StackingKnobs {
  return {
    stackingEnabled: c.stackingEnabled ?? false,
    maxStackedOrders: c.maxStackedOrders ?? 2,
    stackDropoffRadiusKm: c.stackDropoffRadiusKm ?? 3,
    stackMaxDetourKm: c.stackMaxDetourKm ?? 1.5,
    nextNearbyEnabled: c.nextNearbyEnabled ?? false,
    nextPickupRadiusKm: c.nextPickupRadiusKm ?? 2,
    nextFinishWithinKm: c.nextFinishWithinKm ?? 3,
    sameStoreStackingEnabled: c.sameStoreStackingEnabled ?? false,
    stackingDays: normalizeStackingDays(c.stackingDays),
  };
}

/** Day names for the stacking day picker, in the core's numbering (0 = Sunday, Lagos time). */
export const STACKING_DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

/** Whole days 0..6, once each, sorted. An empty list means every day. */
export function normalizeStackingDays(days: readonly unknown[] | null | undefined): number[] {
  if (!Array.isArray(days)) return [];
  return [
    ...new Set(days.filter((d): d is number => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6)),
  ].sort((a, b) => a - b);
}

/** Adds or removes one day. Removing the last day leaves an empty list: every day. */
export function toggleStackingDay(days: readonly number[], day: number): number[] {
  return normalizeStackingDays(days.includes(day) ? days.filter((d) => d !== day) : [...days, day]);
}

/** "Every day", "Sundays only", or "Sat, Sun". */
export function stackingDaysLabel(days: readonly number[]): string {
  const clean = normalizeStackingDays(days);
  if (clean.length === 0 || clean.length === 7) return "Every day";
  if (clean.length === 1)
    return `${["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"][clean[0]]} only`;
  return clean.map((d) => STACKING_DAY_NAMES[d]).join(", ");
}

const between = (value: number, min: number, max: number) => Number.isFinite(value) && value >= min && value <= max;

export function stackingKnobErrors(c: StackingKnobs): string[] {
  const out: string[] = [];
  if (!Number.isInteger(c.maxStackedOrders) || !between(c.maxStackedOrders, 2, 3))
    out.push("Most orders when stacking must be 2 or 3.");
  if (!between(c.stackDropoffRadiusKm, 0.1, 20)) out.push("Stacking drop-off distance must be between 0.1 and 20 km.");
  if (!between(c.stackMaxDetourKm, 0, 10)) out.push("Stacking extra distance must be between 0 and 10 km.");
  if (!between(c.nextPickupRadiusKm, 0.1, 20)) out.push("Next job pickup distance must be between 0.1 and 20 km.");
  if (!between(c.nextFinishWithinKm, 0.1, 30)) out.push("Next job finishing distance must be between 0.1 and 30 km.");
  return out;
}

/** Any stacking mode is switched on. */
export function anyStackingOn(
  c: Pick<StateConfig, "stackingEnabled" | "nextNearbyEnabled" | "sameStoreStackingEnabled">,
): boolean {
  return Boolean(c.stackingEnabled || c.nextNearbyEnabled || c.sameStoreStackingEnabled);
}

/** Stacking only ever applies when it allows more orders than the normal limit; the core treats it as off otherwise. */
export function stackingNeverApplies(c: StackingKnobs & { maxActiveOrders: number }): boolean {
  return anyStackingOn(c) && c.maxStackedOrders <= c.maxActiveOrders;
}
