import type { StateConfig } from "@/lib/admin/api";

import { pickupBonusExpired } from "./bonus-rules";
import { anyStackingOn, normalizeStackingDays, STACKING_DAY_NAMES } from "./stacking-rules";

/**
 * The tags on a state's card in App settings: what that state runs differently from the defaults, so
 * staff can tell states apart at a glance. A rule that is off by default gets a tag when switched on,
 * one that is on by default gets a tag when switched off: a state on plain defaults shows none. Add a rule here and the card picks it up.
 */
export type StateCardTag = {
  key: "queue" | "stacking" | "pickupBonus" | "addressChanges" | "arrivalCheck" | "noDispatchBonus" | "noHandoff";
  label: string;
  /** "on": a feature switched on. "off": a default switched off. */
  kind: "on" | "off";
  /** Spelled out for the tag's tooltip and screen readers. */
  title: string;
};

/** Short day list for a tag: "Sun", "Sat, Sun"; null when every day. */
function shortDays(days: readonly number[] | undefined): string | null {
  const clean = normalizeStackingDays(days ?? []);
  if (clean.length === 0 || clean.length === 7) return null;
  if (clean.length > 3) return `${clean.length} days`;
  return clean.map((day) => STACKING_DAY_NAMES[day]).join(", ");
}

export function stateCardTags(config: StateConfig, now = new Date()): StateCardTag[] {
  const tags: StateCardTag[] = [];
  if (config.queueOrderByDefault) {
    tags.push({
      key: "queue",
      label: "Queue",
      kind: "on",
      title: "Orders wait in the queue by default when no rider is free",
    });
  }
  if (anyStackingOn(config)) {
    const days = shortDays(config.stackingDays);
    tags.push({
      key: "stacking",
      label: days ? `Stacking · ${days}` : "Stacking",
      kind: "on",
      title: days ? `Riders may carry more than one order on ${days}` : "Riders may carry more than one order",
    });
  }
  if (
    config.pickupBonusEnabled &&
    !pickupBonusExpired({ pickupBonusEnabled: true, pickupBonusUntil: config.pickupBonusUntil ?? null }, now)
  ) {
    tags.push({
      key: "pickupBonus",
      label: "Pickup bonus",
      kind: "on",
      title: "Pickriders pays riders for the ride to the pickup",
    });
  }
  // Off unless switched on (core defaults).
  if (config.locationUpdateEnabled) {
    tags.push({
      key: "addressChanges",
      label: "Address changes",
      kind: "on",
      title: "Customers can change the delivery address mid-order",
    });
  }
  if (config.arrivalGateEnabled) {
    tags.push({
      key: "arrivalCheck",
      label: "Arrival check",
      kind: "on",
      title: "Riders must be near the drop-off to mark arrival",
    });
  }
  // On unless switched off (core defaults).
  if (config.dispatchBonusEnabled === false) {
    tags.push({
      key: "noDispatchBonus",
      label: "No delivery bonus",
      kind: "off",
      title: "Hard-to-fill deliveries never carry a bonus here",
    });
  }
  if (config.handoffEnabled === false) {
    tags.push({
      key: "noHandoff",
      label: "No handoff",
      kind: "off",
      title: "Riders can't hand an order to another rider",
    });
  }
  return tags;
}
