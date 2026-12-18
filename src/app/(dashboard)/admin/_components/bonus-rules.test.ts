import {
  bonusKnobErrors,
  bonusKnobs,
  fromLagosLocal,
  pickupBonusExample,
  pickupBonusExpired,
  toLagosLocal,
} from "./bonus-rules";

describe("bonus knobs", () => {
  it("shows the core's defaults for a state that never set them: delivery bonus on (₦3,000 cap), pickup bonus off", () => {
    expect(bonusKnobs({})).toEqual({
      dispatchBonusEnabled: true,
      dispatchBonusMaxAmount: 300000,
      pickupBonusEnabled: false,
      pickupBonusUntil: null,
      pickupBonusFreeKm: 2,
      pickupBonusPerKm: 20000,
      pickupBonusMax: 80000,
    });
  });

  it("keeps what a state saved, including a switched-off delivery bonus and a 0 free distance", () => {
    expect(
      bonusKnobs({ dispatchBonusEnabled: false, pickupBonusFreeKm: 0, pickupBonusUntil: "2026-12-31T22:00:00.000Z" }),
    ).toMatchObject({
      dispatchBonusEnabled: false,
      pickupBonusFreeKm: 0,
      pickupBonusUntil: "2026-12-31T22:00:00.000Z",
    });
  });

  it("accepts the defaults and refuses what the core would refuse", () => {
    expect(bonusKnobErrors(bonusKnobs({}))).toEqual([]);
    const errors = bonusKnobErrors({
      ...bonusKnobs({}),
      dispatchBonusMaxAmount: 5_000_001,
      pickupBonusFreeKm: 51,
      pickupBonusPerKm: 1_000_001,
      pickupBonusMax: -1,
      pickupBonusUntil: "not a date",
    });
    expect(errors).toHaveLength(5);
  });

  it("works out the example the form shows: started km beyond the free km, capped", () => {
    const c = bonusKnobs({});
    expect(pickupBonusExample(2, c)).toBe(0);
    expect(pickupBonusExample(4.2, c)).toBe(60000);
    expect(pickupBonusExample(5, c)).toBe(60000);
    expect(pickupBonusExample(20, c)).toBe(80000);
  });
});

describe("pickup bonus end time (Lagos time, UTC+1 all year)", () => {
  it("shows an instant as Lagos wall time and reads it back", () => {
    expect(toLagosLocal("2026-12-31T22:00:00.000Z")).toBe("2026-12-31T23:00");
    expect(fromLagosLocal("2026-12-31T23:00")).toBe("2026-12-31T22:00:00.000Z");
    // Lagos midnight is 23:00 UTC the day before.
    expect(fromLagosLocal("2027-01-01T00:00")).toBe("2026-12-31T23:00:00.000Z");
    expect(toLagosLocal(fromLagosLocal("2026-06-15T09:30"))).toBe("2026-06-15T09:30");
  });

  it("treats empty as no end", () => {
    expect(toLagosLocal(null)).toBe("");
    expect(fromLagosLocal("")).toBeNull();
  });

  it("flags a switched-on bonus whose end time has passed", () => {
    const now = new Date("2026-12-15T10:00:00Z");
    expect(pickupBonusExpired({ pickupBonusEnabled: true, pickupBonusUntil: "2026-12-15T09:00:00Z" }, now)).toBe(true);
    expect(pickupBonusExpired({ pickupBonusEnabled: true, pickupBonusUntil: "2026-12-15T11:00:00Z" }, now)).toBe(false);
    expect(pickupBonusExpired({ pickupBonusEnabled: false, pickupBonusUntil: "2026-12-15T09:00:00Z" }, now)).toBe(
      false,
    );
    expect(pickupBonusExpired({ pickupBonusEnabled: true, pickupBonusUntil: null }, now)).toBe(false);
  });
});
