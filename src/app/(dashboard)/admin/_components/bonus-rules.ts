import type { StateConfig } from "@/lib/admin/api";

/**
 * Rider bonuses per state. Money is kobo in the API and naira in the form (MoneyInput converts).
 * - Delivery bonus: a store (or staff) may add a bonus to an order before ringing riders again, up to a cap.
 * - Pickup bonus: each rider rung one at a time (or in a wave) is offered their own bonus for a long ride to the
 *   pickup: min(cap, started km beyond the free km x per km). Read when riders are rung; an amount a rider already
 *   accepted is still paid after it is switched off. "On until" switches it off by itself (Lagos time).
 * Defaults match the core's, so a state that never set them shows what is actually applied.
 */
export type BonusKnobs = Required<
  Pick<
    StateConfig,
    | "dispatchBonusEnabled"
    | "dispatchBonusMaxAmount"
    | "pickupBonusEnabled"
    | "pickupBonusUntil"
    | "pickupBonusFreeKm"
    | "pickupBonusPerKm"
    | "pickupBonusMax"
  >
>;

export function bonusKnobs(c: StateConfig): BonusKnobs {
  return {
    dispatchBonusEnabled: c.dispatchBonusEnabled ?? true,
    dispatchBonusMaxAmount: c.dispatchBonusMaxAmount ?? 300000,
    pickupBonusEnabled: c.pickupBonusEnabled ?? false,
    pickupBonusUntil: c.pickupBonusUntil ?? null,
    pickupBonusFreeKm: c.pickupBonusFreeKm ?? 2,
    pickupBonusPerKm: c.pickupBonusPerKm ?? 20000,
    pickupBonusMax: c.pickupBonusMax ?? 80000,
  };
}

const between = (value: number, min: number, max: number) => Number.isFinite(value) && value >= min && value <= max;

/** The core's limits (StateConfigDto), so a save is never refused there. */
export function bonusKnobErrors(c: BonusKnobs): string[] {
  const out: string[] = [];
  if (!Number.isInteger(c.dispatchBonusMaxAmount) || !between(c.dispatchBonusMaxAmount, 0, 5_000_000))
    out.push("Delivery bonus cap must be between ₦0 and ₦50,000.");
  if (!between(c.pickupBonusFreeKm, 0, 50)) out.push("Pickup bonus free distance must be between 0 and 50 km.");
  if (!Number.isInteger(c.pickupBonusPerKm) || !between(c.pickupBonusPerKm, 0, 1_000_000))
    out.push("Pickup bonus per km must be between ₦0 and ₦10,000.");
  if (!Number.isInteger(c.pickupBonusMax) || !between(c.pickupBonusMax, 0, 5_000_000))
    out.push("Pickup bonus cap must be between ₦0 and ₦50,000.");
  if (c.pickupBonusUntil && !Number.isFinite(new Date(c.pickupBonusUntil).getTime()))
    out.push("Pickup bonus end time is not a valid date.");
  return out;
}

/** Lagos is UTC+1 all year. */
const LAGOS_OFFSET_MS = 60 * 60 * 1000;

/** An ISO instant as a datetime-local value in Lagos time ("2026-12-31T23:00"), "" for none. */
export function toLagosLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const time = new Date(iso).getTime();
  if (!Number.isFinite(time)) return "";
  return new Date(time + LAGOS_OFFSET_MS).toISOString().slice(0, 16);
}

/** A datetime-local value read as Lagos time, as an ISO instant; null for empty. */
export function fromLagosLocal(local: string): string | null {
  if (!local) return null;
  const time = Date.parse(`${local}:00.000Z`);
  return Number.isFinite(time) ? new Date(time - LAGOS_OFFSET_MS).toISOString() : null;
}

/** The pickup bonus is switched on but its end time has passed: riders are offered nothing. */
export function pickupBonusExpired(c: Pick<BonusKnobs, "pickupBonusEnabled" | "pickupBonusUntil">, now = new Date()) {
  if (!c.pickupBonusEnabled || !c.pickupBonusUntil) return false;
  return new Date(c.pickupBonusUntil).getTime() <= now.getTime();
}

/** What a rider this far from the pickup is offered (kobo), for the form's worked example. */
export function pickupBonusExample(km: number, c: BonusKnobs): number {
  const beyond = Math.max(0, km - c.pickupBonusFreeKm);
  return Math.max(0, Math.min(c.pickupBonusMax, Math.ceil(beyond) * c.pickupBonusPerKm));
}
