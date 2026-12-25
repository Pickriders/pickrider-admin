import { money } from "./format";
import {
  ReferralAudience,
  ReferralCouponType,
  ReferralProgramStatus,
  ReferralRewardKind,
  budgetLabel,
  conversionLabel,
  createBody,
  defaultDraft,
  draftFromProgram,
  draftProblems,
  fromSubUnits,
  nextStatuses,
  qualifyWords,
  rewardDetail,
  rewardFromDraft,
  rewardKinds,
  rewardWords,
  serverProblems,
  shareExample,
  toReferralPage,
  toSubUnits,
  updateBody,
  type ProgramDraft,
} from "./referrals";
import type { AdminReferralProgramDto } from "@/services";

const NGN = "NGN";

describe("money", () => {
  it("formats sub-units in the programme's currency", () => {
    expect(money(50_000, "NGN")).toBe("₦500");
    expect(money(125_050, "NGN")).toBe("₦1,250.50");
    expect(money(2_000, "GHS")).toBe("GH₵20");
    expect(money(null)).toBe("₦0");
  });
});

describe("naira and kobo", () => {
  it("converts typed major units to sub-units, rounding float noise", () => {
    expect(toSubUnits("500")).toBe(50_000);
    expect(toSubUnits("1,250.5")).toBe(125_050);
    expect(toSubUnits("19.99")).toBe(1_999);
    expect(toSubUnits("")).toBeUndefined();
    expect(toSubUnits("abc")).toBeUndefined();
    expect(toSubUnits(undefined)).toBeUndefined();
  });

  it("shows sub-units back as major units for the inputs", () => {
    expect(fromSubUnits(50_000)).toBe("500");
    expect(fromSubUnits(125_050)).toBe("1250.5");
    expect(fromSubUnits(undefined)).toBe("");
  });
});

describe("rewards in words", () => {
  it("says what each kind gives", () => {
    expect(rewardWords({ kind: ReferralRewardKind.WALLET_CASH, amount: 50_000 }, NGN)).toBe("₦500 cash");
    expect(
      rewardWords({ kind: ReferralRewardKind.COUPON, couponType: ReferralCouponType.FIXED, amount: 50_000 }, NGN),
    ).toBe("₦500 coupon");
    expect(
      rewardWords(
        {
          kind: ReferralRewardKind.COUPON,
          couponType: ReferralCouponType.PERCENTAGE,
          percentOff: 20,
          maxDiscount: 100_000,
        },
        NGN,
      ),
    ).toBe("20% off up to ₦1,000");
    expect(
      rewardWords({ kind: ReferralRewardKind.COUPON, couponType: ReferralCouponType.PERCENTAGE, percentOff: 20 }, NGN),
    ).toBe("20% off");
    expect(rewardWords({ kind: ReferralRewardKind.NONE }, NGN)).toBe("Nothing");
    expect(rewardWords({ kind: ReferralRewardKind.WALLET_CASH }, NGN)).toBe("Nothing");
    expect(rewardWords({ kind: ReferralRewardKind.WALLET_CASH, amount: 2_000 }, "GHS")).toBe("GH₵20 cash");
  });

  it("adds how long a coupon lasts", () => {
    expect(
      rewardDetail(
        { kind: ReferralRewardKind.COUPON, couponType: ReferralCouponType.FIXED, amount: 50_000, validDays: 14 },
        NGN,
      ),
    ).toBe("₦500 coupon, valid 14 days");
    expect(rewardDetail({ kind: ReferralRewardKind.WALLET_CASH, amount: 50_000, validDays: 14 }, NGN)).toBe(
      "₦500 cash",
    );
  });

  it("describes when it pays, in orders or deliveries", () => {
    expect(qualifyWords(ReferralAudience.RIDER, { completionsRequired: 3, withinDays: 30 }, NGN)).toBe(
      "after 3 deliveries within 30 days",
    );
    expect(
      qualifyWords(ReferralAudience.CUSTOMER, { completionsRequired: 1, withinDays: 1, minOrderAmount: 200_000 }, NGN),
    ).toBe("after 1 order of at least ₦2,000 within 1 day");
    // A smallest order never applies to riders.
    expect(
      qualifyWords(ReferralAudience.RIDER, { completionsRequired: 1, withinDays: 7, minOrderAmount: 200_000 }, NGN),
    ).toBe("after 1 delivery within 7 days");
  });

  it("puts a code into the share text like the core does", () => {
    expect(shareExample("Use my code {code} today", "ABC123")).toBe("Use my code ABC123 today");
    expect(shareExample("Join me", "ABC123")).toBe("Join me ABC123");
    expect(shareExample("  ")).toBeNull();
  });

  it("labels budget and conversion", () => {
    expect(budgetLabel(12, 100)).toBe("12 of 100");
    expect(budgetLabel(12, null)).toBe("12 used, no limit");
    expect(conversionLabel(0.4567)).toBe("45.7%");
    expect(conversionLabel(undefined)).toBe("0.0%");
  });
});

describe("defaults", () => {
  it("a rider programme: ₦500 cash to the inviter, nothing to the new rider, 3 deliveries in 30 days", () => {
    const draft = defaultDraft(ReferralAudience.RIDER);
    expect(rewardFromDraft(draft.referrer)).toEqual({ kind: ReferralRewardKind.WALLET_CASH, amount: 50_000 });
    expect(rewardFromDraft(draft.referee)).toEqual({ kind: ReferralRewardKind.NONE });
    expect([draft.completionsRequired, draft.withinDays]).toEqual(["3", "30"]);
    expect(draftProblems(draft)).toEqual([]);
  });

  it("a customer programme: ₦500 cash, a ₦500 coupon for 14 days, 1 order in 30 days", () => {
    const draft = defaultDraft(ReferralAudience.CUSTOMER);
    expect(rewardFromDraft(draft.referrer)).toEqual({ kind: ReferralRewardKind.WALLET_CASH, amount: 50_000 });
    expect(rewardFromDraft(draft.referee)).toEqual({
      kind: ReferralRewardKind.COUPON,
      couponType: ReferralCouponType.FIXED,
      amount: 50_000,
      validDays: 14,
    });
    expect([draft.completionsRequired, draft.withinDays]).toEqual(["1", "30"]);
    expect(draftProblems(draft)).toEqual([]);
    expect(draft.shareMessage).toContain("{code}");
  });

  it("riders are only offered cash or nothing", () => {
    expect(rewardKinds(ReferralAudience.RIDER)).not.toContain(ReferralRewardKind.COUPON);
    expect(rewardKinds(ReferralAudience.CUSTOMER)).toContain(ReferralRewardKind.COUPON);
  });
});

describe("draftProblems", () => {
  const base = () => defaultDraft(ReferralAudience.CUSTOMER);
  const withDraft = (patch: Partial<ProgramDraft>) => draftProblems({ ...base(), ...patch });

  it("needs at least one reward", () => {
    const draft = base();
    draft.referrer.kind = ReferralRewardKind.NONE;
    draft.referee.kind = ReferralRewardKind.NONE;
    expect(draftProblems(draft)).toContain("Give at least one of the two people a reward.");
  });

  it("never gives a new rider a coupon", () => {
    const draft = defaultDraft(ReferralAudience.RIDER);
    draft.referee = { ...draft.referee, kind: ReferralRewardKind.COUPON, amount: "500", validDays: "14" };
    expect(draftProblems(draft)).toContain("A new rider is rewarded in cash, not a coupon.");
  });

  it("checks amounts, percentages and coupon lifetimes", () => {
    const draft = base();
    draft.referrer.amount = "0";
    draft.referee = {
      ...draft.referee,
      couponType: ReferralCouponType.PERCENTAGE,
      percentOff: "120",
      validDays: "400",
    };
    expect(draftProblems(draft)).toEqual([
      "Reward for the person who invites: the cash amount must be above 0.",
      "Reward for the new person: the coupon must last 1 to 365 days.",
      "Reward for the new person: the percentage must be 1 to 100.",
    ]);
  });

  it("keeps the qualifying rule in bounds", () => {
    expect(withDraft({ completionsRequired: "0" })).toContain("Orders or deliveries needed must be 1 to 50.");
    expect(withDraft({ completionsRequired: "51" })).toContain("Orders or deliveries needed must be 1 to 50.");
    expect(withDraft({ withinDays: "366" })).toContain("Days to qualify must be 1 to 365.");
    expect(withDraft({ withinDays: "2.5" })).toContain("Days to qualify must be 1 to 365.");
  });

  it("only lets customers set a smallest order", () => {
    const rider = { ...defaultDraft(ReferralAudience.RIDER), minOrderAmount: "1000" };
    expect(draftProblems(rider)).toContain("A smallest order only applies to customers.");
    expect(withDraft({ minOrderAmount: "1000" })).toEqual([]);
  });

  it("checks text, limits and dates", () => {
    expect(withDraft({ headline: " " })).toContain("Headline is required.");
    expect(withDraft({ headline: "x".repeat(91) })).toContain("Headline can be at most 90 characters.");
    expect(withDraft({ maxRewards: "0" })).toContain("The total budget must be above 0.");
    expect(withDraft({ maxRewardsPerReferrer: "1.5" })).toContain("Rewards per person must be above 0.");
    expect(withDraft({ startsAt: "2027-02-01", endsAt: "2027-01-01" })).toContain("The end must be after the start.");
    expect(withDraft({ startsAt: "2027-01-01", endsAt: "2027-01-01" })).toEqual([]);
  });
});

describe("bodies", () => {
  it("creates in sub-units with only the parts each reward uses", () => {
    const draft: ProgramDraft = {
      ...defaultDraft(ReferralAudience.CUSTOMER, "ng"),
      terms: "  ",
      minOrderAmount: "1,500",
      maxRewards: "200",
    };
    draft.referee = {
      ...draft.referee,
      couponType: ReferralCouponType.PERCENTAGE,
      percentOff: "20",
      maxDiscount: "1000",
      amount: "500",
    };
    const body = createBody(draft);
    expect(body.countryCode).toBe("NG");
    expect(body.terms).toBeUndefined();
    expect(body.referrerReward).toEqual({ kind: ReferralRewardKind.WALLET_CASH, amount: 50_000 });
    expect(body.refereeReward).toEqual({
      kind: ReferralRewardKind.COUPON,
      couponType: ReferralCouponType.PERCENTAGE,
      percentOff: 20,
      maxDiscount: 100_000,
      validDays: 14,
    });
    expect(body.qualify).toEqual({ completionsRequired: 1, withinDays: 30, minOrderAmount: 150_000 });
    expect(body.maxRewards).toBe(200);
    expect("maxRewardsPerReferrer" in body).toBe(false);
    expect("startsAt" in body).toBe(false);
  });

  it("never sends a smallest order for riders", () => {
    const body = createBody({ ...defaultDraft(ReferralAudience.RIDER), minOrderAmount: "1000" });
    expect(body.qualify).toEqual({ completionsRequired: 3, withinDays: 30 });
  });

  it("updates without country or audience, clearing limits and dates with null", () => {
    const body = updateBody({ ...defaultDraft(ReferralAudience.RIDER), maxRewardsPerReferrer: "5" });
    expect(body).not.toHaveProperty("countryCode");
    expect(body).not.toHaveProperty("audience");
    expect(body.maxRewardsPerReferrer).toBe(5);
    expect(body.maxRewards).toBeNull();
    expect(body.startsAt).toBeNull();
    expect(body.endsAt).toBeNull();
    expect(body.terms).toBe("");
  });

  it("round-trips a stored programme through the form", () => {
    const program = {
      _id: "p1",
      countryCode: "NG",
      currency: "NGN",
      audience: ReferralAudience.CUSTOMER,
      status: ReferralProgramStatus.ACTIVE,
      name: "Bring a customer",
      headline: "Give ₦500, get ₦500",
      description: "d",
      referrerReward: {
        kind: ReferralRewardKind.COUPON,
        couponType: ReferralCouponType.PERCENTAGE,
        percentOff: 10,
        validDays: 7,
      },
      refereeReward: { kind: ReferralRewardKind.WALLET_CASH, amount: 25_050 },
      qualify: { completionsRequired: 2, withinDays: 14, minOrderAmount: 100_000 },
      maxRewards: 50,
      rewardsIssued: 3,
      startsAt: new Date(2027, 0, 5, 0, 0, 0).toISOString(),
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
      counts: { pending: 0, earned: 0, expired: 0, rejected: 0 },
    } as AdminReferralProgramDto;
    const draft = draftFromProgram(program);
    expect(draft.referee.amount).toBe("250.5");
    expect(draft.minOrderAmount).toBe("1000");
    expect(draft.startsAt).toBe("2027-01-05");
    const body = updateBody(draft);
    expect(body.referrerReward).toEqual(program.referrerReward);
    expect(body.refereeReward).toEqual(program.refereeReward);
    expect(body.qualify).toEqual(program.qualify);
    expect(body.maxRewards).toBe(50);
    expect(body.startsAt).toBe(program.startsAt);
  });
});

describe("status and lists", () => {
  it("only offers the moves the core allows; ended is final", () => {
    expect(nextStatuses(ReferralProgramStatus.DRAFT)).toEqual([
      ReferralProgramStatus.ACTIVE,
      ReferralProgramStatus.ENDED,
    ]);
    expect(nextStatuses(ReferralProgramStatus.ACTIVE)).toEqual([
      ReferralProgramStatus.PAUSED,
      ReferralProgramStatus.ENDED,
    ]);
    expect(nextStatuses(ReferralProgramStatus.PAUSED)).toEqual([
      ReferralProgramStatus.ACTIVE,
      ReferralProgramStatus.ENDED,
    ]);
    expect(nextStatuses(ReferralProgramStatus.ENDED)).toEqual([]);
  });

  it("turns the referrals envelope into a table page", () => {
    expect(toReferralPage({ results: [], page: 2, limit: 20, total: 41 })).toEqual({
      items: [],
      total: 41,
      page: 2,
      limit: 20,
      totalPages: 3,
    });
    expect(toReferralPage(undefined)).toEqual({ items: [], total: 0, page: 1, limit: 20, totalPages: 0 });
  });

  it("reads the problems a 400 carries", () => {
    expect(serverProblems({ problems: ["A", 1, "B"] })).toEqual(["A", "B"]);
    expect(serverProblems(undefined)).toEqual([]);
  });
});
