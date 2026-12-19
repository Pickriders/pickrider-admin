import type { StateConfig } from "@/lib/admin/api";

import { stateCardTags } from "./state-card-tags";

const keys = (config: StateConfig, now?: Date) => stateCardTags(config, now).map((tag) => tag.key);

describe("stateCardTags", () => {
  it("shows nothing for a state on plain defaults (core's defaults, field by field)", () => {
    expect(keys({})).toEqual([]);
    expect(
      keys({
        queueOrderByDefault: false,
        stackingEnabled: false,
        locationUpdateEnabled: false,
        arrivalGateEnabled: false,
        handoffEnabled: true,
        dispatchBonusEnabled: true,
        pickupBonusEnabled: false,
      }),
    ).toEqual([]);
  });

  it("tags a rule that is off by default once it is switched on", () => {
    expect(
      keys({
        queueOrderByDefault: true,
        nextNearbyEnabled: true,
        pickupBonusEnabled: true,
        locationUpdateEnabled: true,
        arrivalGateEnabled: true,
      }),
    ).toEqual(["queue", "stacking", "pickupBonus", "addressChanges", "arrivalCheck"]);
  });

  it("tags a rule that is on by default only when it is switched off, as an 'off' tag", () => {
    const tags = stateCardTags({ handoffEnabled: false, dispatchBonusEnabled: false });
    expect(tags.map((tag) => [tag.key, tag.kind])).toEqual([
      ["noDispatchBonus", "off"],
      ["noHandoff", "off"],
    ]);
  });

  it("says which days stacking runs, briefly", () => {
    const label = (stackingDays: number[]) =>
      stateCardTags({ stackingEnabled: true, stackingDays }).find((tag) => tag.key === "stacking")?.label;
    expect(label([])).toBe("Stacking");
    expect(label([0, 1, 2, 3, 4, 5, 6])).toBe("Stacking");
    expect(label([0])).toBe("Stacking · Sun");
    expect(label([6, 0])).toBe("Stacking · Sun, Sat");
    expect(label([1, 2, 3, 4])).toBe("Stacking · 4 days");
    // Any stacking mode counts, the same-store one included.
    expect(keys({ sameStoreStackingEnabled: true })).toEqual(["stacking"]);
  });

  it("drops the pickup bonus tag once its end date has passed", () => {
    const now = new Date("2026-12-19T12:00:00Z");
    expect(keys({ pickupBonusEnabled: true, pickupBonusUntil: "2026-12-20T00:00:00Z" }, now)).toEqual(["pickupBonus"]);
    expect(keys({ pickupBonusEnabled: true, pickupBonusUntil: "2026-12-18T00:00:00Z" }, now)).toEqual([]);
    expect(keys({ pickupBonusEnabled: true, pickupBonusUntil: null }, now)).toEqual(["pickupBonus"]);
  });

  it("explains every tag for its tooltip", () => {
    const tags = stateCardTags({
      queueOrderByDefault: true,
      stackingEnabled: true,
      stackingDays: [0],
      pickupBonusEnabled: true,
      locationUpdateEnabled: true,
      arrivalGateEnabled: true,
      dispatchBonusEnabled: false,
      handoffEnabled: false,
    });
    expect(tags).toHaveLength(7);
    for (const tag of tags) expect(tag.title.length).toBeGreaterThan(10);
  });
});
