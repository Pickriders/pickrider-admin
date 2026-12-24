import {
  ReferralAudience,
  ReferralCouponType,
  ReferralProgramStatus,
  ReferralRewardKind,
  ReferralStatus,
  type AdminReferralItemDto,
  type AdminReferralProgramDto,
  type CreateReferralProgramRequestDto,
  type ListAdminReferralsResponseDto,
  type ReferralQualifyRuleDto,
  type ReferralRewardSpecDto,
} from "@/services";
import { baseUnitToSubUnit, subUnitToBaseUnit } from "@/utils/money";

import type { Paged } from "./api";
import { count, money } from "./format";

/**
 * Referral programmes as pure functions: rewards in words, the form draft and the body it sends,
 * and the same checks the core runs (backend-api `src/referrals/referral-rules.ts`), so staff see
 * a problem before they press Save. The core is still the authority. Amounts are typed in major
 * units (naira) and sent in sub-units (kobo).
 */

export { ReferralAudience, ReferralCouponType, ReferralProgramStatus, ReferralRewardKind, ReferralStatus };

/** Bounds every programme must stay inside (REFERRAL_LIMITS on the core). */
export const REFERRAL_LIMITS = {
  completionsRequired: { min: 1, max: 50 },
  withinDays: { min: 1, max: 365 },
  couponValidDays: { min: 1, max: 365 },
  percentOff: { min: 1, max: 100 },
  textMax: { name: 80, headline: 90, description: 280, terms: 4000, shareMessage: 300 },
} as const;

/** The code the preview uses in the share text. */
export const EXAMPLE_CODE = "ADA7K2";

// ── Labels ──────────────────────────────────────────────────────────────────────

export const AUDIENCE_LABEL: Record<ReferralAudience, string> = {
  [ReferralAudience.CUSTOMER]: "Bring a customer",
  [ReferralAudience.RIDER]: "Bring a rider",
};

export const PROGRAM_STATUS_LABEL: Record<ReferralProgramStatus, string> = {
  [ReferralProgramStatus.DRAFT]: "Draft",
  [ReferralProgramStatus.ACTIVE]: "Live",
  [ReferralProgramStatus.PAUSED]: "Paused",
  [ReferralProgramStatus.ENDED]: "Ended",
};

export const PROGRAM_STATUS_TONE: Record<ReferralProgramStatus, "neutral" | "success" | "warning" | "info"> = {
  [ReferralProgramStatus.DRAFT]: "info",
  [ReferralProgramStatus.ACTIVE]: "success",
  [ReferralProgramStatus.PAUSED]: "warning",
  [ReferralProgramStatus.ENDED]: "neutral",
};

export const REFERRAL_STATUS_LABEL: Record<ReferralStatus, string> = {
  [ReferralStatus.PENDING]: "Waiting",
  [ReferralStatus.EARNED]: "Paid",
  [ReferralStatus.EXPIRED]: "Expired",
  [ReferralStatus.REJECTED]: "Stopped",
};

export const REFERRAL_STATUS_TONE: Record<ReferralStatus, "neutral" | "success" | "warning" | "danger"> = {
  [ReferralStatus.PENDING]: "warning",
  [ReferralStatus.EARNED]: "success",
  [ReferralStatus.EXPIRED]: "neutral",
  [ReferralStatus.REJECTED]: "danger",
};

/** "order" / "orders" for customers, "delivery" / "deliveries" for riders. */
export function completionNoun(audience: ReferralAudience, n: number) {
  if (audience === ReferralAudience.RIDER) return n === 1 ? "delivery" : "deliveries";
  return n === 1 ? "order" : "orders";
}

/** Who the new person is, in words. */
export const newPersonLabel = (audience: ReferralAudience) =>
  audience === ReferralAudience.RIDER ? "new rider" : "new customer";

// ── Money ───────────────────────────────────────────────────────────────────────

/** "500" or "1,250.5" typed by staff, in major units, to sub-units; undefined when blank or not a number. */
export function toSubUnits(major: string | number | null | undefined): number | undefined {
  if (major === null || major === undefined) return undefined;
  const text = String(major).replace(/,/g, "").trim();
  if (!text) return undefined;
  const value = Number(text);
  if (!Number.isFinite(value)) return undefined;
  return Math.round(baseUnitToSubUnit(value));
}

/** Sub-units to the major-unit string a form input shows ("" when there is nothing). */
export function fromSubUnits(sub: number | null | undefined): string {
  if (sub === null || sub === undefined) return "";
  return String(subUnitToBaseUnit(sub));
}

// ── Rewards in words ─────────────────────────────────────────────────────────────

/** A reward that gives nothing (isNoReward on the core). */
export function isNoReward(spec?: Partial<ReferralRewardSpecDto> | null): boolean {
  if (!spec || spec.kind === ReferralRewardKind.NONE) return true;
  if (spec.kind === ReferralRewardKind.WALLET_CASH) return !(Number(spec.amount) > 0);
  if (spec.couponType === ReferralCouponType.PERCENTAGE) return !(Number(spec.percentOff) > 0);
  return !(Number(spec.amount) > 0);
}

/** "₦500 cash", "₦500 coupon", "20% off up to ₦1,000", "20% off"; "Nothing" when it gives nothing. */
export function rewardWords(spec: Partial<ReferralRewardSpecDto> | null | undefined, currency: string): string {
  if (!spec || isNoReward(spec)) return "Nothing";
  if (spec.kind === ReferralRewardKind.WALLET_CASH) return `${money(spec.amount, currency)} cash`;
  if (spec.couponType === ReferralCouponType.PERCENTAGE) {
    const cap = Number(spec.maxDiscount) > 0 ? ` up to ${money(spec.maxDiscount, currency)}` : "";
    return `${spec.percentOff}% off${cap}`;
  }
  return `${money(spec.amount, currency)} coupon`;
}

/** rewardWords plus how long a coupon lasts: "₦500 coupon, valid 14 days". */
export function rewardDetail(spec: Partial<ReferralRewardSpecDto> | null | undefined, currency: string): string {
  const words = rewardWords(spec, currency);
  if (!spec || isNoReward(spec) || spec.kind !== ReferralRewardKind.COUPON || !spec.validDays) return words;
  return `${words}, valid ${spec.validDays} day${spec.validDays === 1 ? "" : "s"}`;
}

/** "after 3 deliveries within 30 days", "after 1 order of at least ₦2,000 within 30 days". */
export function qualifyWords(
  audience: ReferralAudience,
  qualify: Partial<ReferralQualifyRuleDto> | null | undefined,
  currency: string,
): string {
  const n = Number(qualify?.completionsRequired) || 0;
  const days = Number(qualify?.withinDays) || 0;
  const min =
    audience === ReferralAudience.CUSTOMER && Number(qualify?.minOrderAmount) > 0
      ? ` of at least ${money(qualify?.minOrderAmount, currency)}`
      : "";
  return `after ${count(n)} ${completionNoun(audience, n)}${min} within ${count(days)} day${days === 1 ? "" : "s"}`;
}

/** The share text with a code in it (renderShareMessage on the core); null when the apps use their own. */
export function shareExample(template: string | null | undefined, code = EXAMPLE_CODE): string | null {
  const text = (template ?? "").trim();
  if (!text) return null;
  return text.includes("{code}") ? text.split("{code}").join(code) : `${text} ${code}`;
}

/** "12 of 100" against a budget, or "12 used, no limit". */
export function budgetLabel(issued: number | null | undefined, max: number | null | undefined) {
  return max ? `${count(issued ?? 0)} of ${count(max)}` : `${count(issued ?? 0)} used, no limit`;
}

/** 0.4567 -> "45.7%". */
export function conversionLabel(conversion: number | null | undefined) {
  return `${(Math.max(0, conversion ?? 0) * 100).toFixed(1)}%`;
}

// ── The form ────────────────────────────────────────────────────────────────────

export type RewardDraft = {
  kind: ReferralRewardKind;
  /** Major units: the cash, or a FIXED coupon's value. */
  amount: string;
  couponType: ReferralCouponType;
  percentOff: string;
  /** Major units. */
  maxDiscount: string;
  validDays: string;
};

export type ProgramDraft = {
  countryCode: string;
  audience: ReferralAudience;
  name: string;
  headline: string;
  description: string;
  terms: string;
  shareMessage: string;
  referrer: RewardDraft;
  referee: RewardDraft;
  completionsRequired: string;
  withinDays: string;
  /** Major units; customer programmes only. */
  minOrderAmount: string;
  maxRewardsPerReferrer: string;
  maxRewards: string;
  /** yyyy-mm-dd, local time. */
  startsAt: string;
  endsAt: string;
};

const cash = (amount: string): RewardDraft => ({
  kind: ReferralRewardKind.WALLET_CASH,
  amount,
  couponType: ReferralCouponType.FIXED,
  percentOff: "",
  maxDiscount: "",
  validDays: "14",
});
const none = (): RewardDraft => ({ ...cash(""), kind: ReferralRewardKind.NONE });
const fixedCoupon = (amount: string, validDays: string): RewardDraft => ({
  ...cash(amount),
  kind: ReferralRewardKind.COUPON,
  validDays,
});

/**
 * A new programme's starting point. Riders: the inviter gets ₦500 cash, the new rider nothing, after
 * 3 deliveries within 30 days. Customers: the inviter gets ₦500 cash, the new customer a ₦500 coupon
 * for 14 days, after 1 order within 30 days.
 */
export function defaultDraft(audience: ReferralAudience, countryCode = "NG", currency = "NGN"): ProgramDraft {
  const rider = audience === ReferralAudience.RIDER;
  const five = money(50_000, currency);
  return {
    countryCode,
    audience,
    name: rider ? "Bring a rider" : "Bring a customer",
    headline: rider ? `Earn ${five} for every rider you bring` : `Give ${five}, get ${five}`,
    description: rider
      ? `Share your code with a friend who rides. When they finish 3 deliveries in their first 30 days, you get ${five}.`
      : `Share your code with a friend. They get ${five} off their first delivery, and you get ${five} when they complete it.`,
    terms: "",
    shareMessage: rider
      ? "Ride with Pickriders and earn on your own time. Sign up with my code {code}."
      : `Send anything across town with Pickriders. Use my code {code} and get ${five} off your first delivery.`,
    referrer: cash("500"),
    referee: rider ? none() : fixedCoupon("500", "14"),
    completionsRequired: rider ? "3" : "1",
    withinDays: "30",
    minOrderAmount: "",
    maxRewardsPerReferrer: "",
    maxRewards: "",
    startsAt: "",
    endsAt: "",
  };
}

/** Which reward kinds the form offers. Riders are paid in cash; a new rider never gets a coupon. */
export function rewardKinds(audience: ReferralAudience): ReferralRewardKind[] {
  return audience === ReferralAudience.RIDER
    ? [ReferralRewardKind.WALLET_CASH, ReferralRewardKind.NONE]
    : [ReferralRewardKind.WALLET_CASH, ReferralRewardKind.COUPON, ReferralRewardKind.NONE];
}

const pad = (n: number) => String(n).padStart(2, "0");
/** An ISO instant as the yyyy-mm-dd a date input shows, in the browser's time zone. */
export function toDateInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
/** A date input to an ISO instant: the start of the day for a start, the last second for an end. */
export function fromDateInput(value: string, edge: "start" | "end"): string | undefined {
  if (!value) return undefined;
  const date = new Date(`${value}T${edge === "start" ? "00:00:00" : "23:59:59"}`);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function rewardToDraft(spec: ReferralRewardSpecDto | undefined): RewardDraft {
  if (!spec || spec.kind === ReferralRewardKind.NONE) return none();
  return {
    kind: spec.kind,
    amount: fromSubUnits(spec.amount),
    couponType: spec.couponType ?? ReferralCouponType.FIXED,
    percentOff: spec.percentOff ? String(spec.percentOff) : "",
    maxDiscount: fromSubUnits(spec.maxDiscount),
    validDays: spec.validDays ? String(spec.validDays) : "14",
  };
}

export function draftFromProgram(program: AdminReferralProgramDto): ProgramDraft {
  return {
    countryCode: program.countryCode,
    audience: program.audience,
    name: program.name,
    headline: program.headline,
    description: program.description,
    terms: program.terms ?? "",
    shareMessage: program.shareMessage ?? "",
    referrer: rewardToDraft(program.referrerReward),
    referee: rewardToDraft(program.refereeReward),
    completionsRequired: String(program.qualify.completionsRequired),
    withinDays: String(program.qualify.withinDays),
    minOrderAmount: fromSubUnits(program.qualify.minOrderAmount),
    maxRewardsPerReferrer: program.maxRewardsPerReferrer ? String(program.maxRewardsPerReferrer) : "",
    maxRewards: program.maxRewards ? String(program.maxRewards) : "",
    startsAt: toDateInput(program.startsAt),
    endsAt: toDateInput(program.endsAt),
  };
}

const int = (text: string): number | undefined => {
  if (!text.trim()) return undefined;
  const value = Number(text);
  return Number.isFinite(value) ? value : NaN;
};

/** Only the parts of a reward that apply to its kind (cleanReward on the core). */
export function rewardFromDraft(draft: RewardDraft): ReferralRewardSpecDto {
  if (draft.kind === ReferralRewardKind.NONE) return { kind: ReferralRewardKind.NONE };
  if (draft.kind === ReferralRewardKind.WALLET_CASH) return { kind: draft.kind, amount: toSubUnits(draft.amount) };
  if (draft.couponType === ReferralCouponType.PERCENTAGE) {
    const maxDiscount = toSubUnits(draft.maxDiscount);
    return {
      kind: draft.kind,
      couponType: ReferralCouponType.PERCENTAGE,
      percentOff: int(draft.percentOff),
      ...(maxDiscount ? { maxDiscount } : {}),
      validDays: int(draft.validDays),
    };
  }
  return {
    kind: draft.kind,
    couponType: ReferralCouponType.FIXED,
    amount: toSubUnits(draft.amount),
    validDays: int(draft.validDays),
  };
}

const within = (value: unknown, { min, max }: { min: number; max: number }) =>
  Number.isInteger(value) && (value as number) >= min && (value as number) <= max;

function rewardProblems(spec: ReferralRewardSpecDto, who: string): string[] {
  if (spec.kind === ReferralRewardKind.NONE) return [];
  const amountOk = Number.isInteger(spec.amount) && (spec.amount as number) > 0;
  if (spec.kind === ReferralRewardKind.WALLET_CASH) return amountOk ? [] : [`${who}: the cash amount must be above 0.`];
  const problems: string[] = [];
  if (!within(spec.validDays, REFERRAL_LIMITS.couponValidDays))
    problems.push(`${who}: the coupon must last 1 to 365 days.`);
  if (spec.couponType === ReferralCouponType.PERCENTAGE) {
    if (!within(spec.percentOff, REFERRAL_LIMITS.percentOff)) problems.push(`${who}: the percentage must be 1 to 100.`);
    if (spec.maxDiscount != null && !(Number.isInteger(spec.maxDiscount) && spec.maxDiscount > 0))
      problems.push(`${who}: the most it takes off must be above 0.`);
  } else if (!amountOk) {
    problems.push(`${who}: the coupon amount must be above 0.`);
  }
  return problems;
}

/** Everything wrong with the draft, in the core's words; empty when it can be saved. */
export function draftProblems(draft: ProgramDraft): string[] {
  const problems: string[] = [];
  const text: [keyof typeof REFERRAL_LIMITS.textMax, string, string, boolean][] = [
    ["name", draft.name, "Name", true],
    ["headline", draft.headline, "Headline", true],
    ["description", draft.description, "Description", true],
    ["terms", draft.terms, "Terms", false],
    ["shareMessage", draft.shareMessage, "Share message", false],
  ];
  for (const [key, value, label, required] of text) {
    const trimmed = value.trim();
    if (required && !trimmed) problems.push(`${label} is required.`);
    else if (trimmed.length > REFERRAL_LIMITS.textMax[key])
      problems.push(`${label} can be at most ${REFERRAL_LIMITS.textMax[key]} characters.`);
  }
  if (!/^[A-Za-z]{2,3}$/.test(draft.countryCode.trim())) problems.push("Choose a country.");

  const referrer = rewardFromDraft(draft.referrer);
  const referee = rewardFromDraft(draft.referee);
  problems.push(...rewardProblems(referrer, "Reward for the person who invites"));
  problems.push(...rewardProblems(referee, "Reward for the new person"));
  if (isNoReward(referrer) && isNoReward(referee)) problems.push("Give at least one of the two people a reward.");
  if (draft.audience === ReferralAudience.RIDER && referee.kind === ReferralRewardKind.COUPON)
    problems.push("A new rider is rewarded in cash, not a coupon.");

  if (!within(int(draft.completionsRequired), REFERRAL_LIMITS.completionsRequired))
    problems.push("Orders or deliveries needed must be 1 to 50.");
  if (!within(int(draft.withinDays), REFERRAL_LIMITS.withinDays)) problems.push("Days to qualify must be 1 to 365.");
  if (draft.minOrderAmount.trim()) {
    const min = toSubUnits(draft.minOrderAmount);
    if (draft.audience !== ReferralAudience.CUSTOMER) problems.push("A smallest order only applies to customers.");
    else if (min === undefined || min < 0) problems.push("The smallest order must be 0 or more.");
  }
  for (const [value, label] of [
    [draft.maxRewardsPerReferrer, "Rewards per person"],
    [draft.maxRewards, "The total budget"],
  ] as const) {
    const n = int(value);
    if (n !== undefined && !(Number.isInteger(n) && n > 0)) problems.push(`${label} must be above 0.`);
  }
  const startsAt = fromDateInput(draft.startsAt, "start");
  const endsAt = fromDateInput(draft.endsAt, "end");
  if (startsAt && endsAt && new Date(endsAt) <= new Date(startsAt)) problems.push("The end must be after the start.");
  return problems;
}

/** The POST body for a new programme (a draft on the core; the currency follows the country). */
export function createBody(draft: ProgramDraft): CreateReferralProgramRequestDto {
  const minOrderAmount =
    draft.audience === ReferralAudience.CUSTOMER && draft.minOrderAmount.trim()
      ? toSubUnits(draft.minOrderAmount)
      : undefined;
  return {
    countryCode: draft.countryCode.trim().toUpperCase(),
    audience: draft.audience,
    name: draft.name.trim(),
    headline: draft.headline.trim(),
    description: draft.description.trim(),
    ...(draft.terms.trim() ? { terms: draft.terms.trim() } : {}),
    ...(draft.shareMessage.trim() ? { shareMessage: draft.shareMessage.trim() } : {}),
    referrerReward: rewardFromDraft(draft.referrer),
    refereeReward: rewardFromDraft(draft.referee),
    qualify: {
      completionsRequired: Number(draft.completionsRequired),
      withinDays: Number(draft.withinDays),
      ...(minOrderAmount !== undefined ? { minOrderAmount } : {}),
    },
    ...(int(draft.maxRewardsPerReferrer) ? { maxRewardsPerReferrer: int(draft.maxRewardsPerReferrer) } : {}),
    ...(int(draft.maxRewards) ? { maxRewards: int(draft.maxRewards) } : {}),
    ...(fromDateInput(draft.startsAt, "start") ? { startsAt: fromDateInput(draft.startsAt, "start") } : {}),
    ...(fromDateInput(draft.endsAt, "end") ? { endsAt: fromDateInput(draft.endsAt, "end") } : {}),
  };
}

/**
 * The PATCH body. Country and audience never change; limits and dates the staff member cleared go
 * as null so the core removes them. Text left empty is sent as "" so it clears too.
 */
export type ProgramUpdateBody = Omit<
  CreateReferralProgramRequestDto,
  "countryCode" | "audience" | "maxRewardsPerReferrer" | "maxRewards" | "startsAt" | "endsAt" | "terms" | "shareMessage"
> & {
  terms: string;
  shareMessage: string;
  maxRewardsPerReferrer: number | null;
  maxRewards: number | null;
  startsAt: string | null;
  endsAt: string | null;
};

export function updateBody(draft: ProgramDraft): ProgramUpdateBody {
  const { countryCode: _c, audience: _a, ...rest } = createBody(draft);
  return {
    ...rest,
    terms: draft.terms.trim(),
    shareMessage: draft.shareMessage.trim(),
    maxRewardsPerReferrer: int(draft.maxRewardsPerReferrer) || null,
    maxRewards: int(draft.maxRewards) || null,
    startsAt: fromDateInput(draft.startsAt, "start") ?? null,
    endsAt: fromDateInput(draft.endsAt, "end") ?? null,
  };
}

// ── Status changes ────────────────────────────────────────────────────────────────

export type ProgramStatusChange =
  ReferralProgramStatus.ACTIVE | ReferralProgramStatus.PAUSED | ReferralProgramStatus.ENDED;

/** What a programme in this status can move to. Ended is final. */
export function nextStatuses(status: ReferralProgramStatus): ProgramStatusChange[] {
  switch (status) {
    case ReferralProgramStatus.DRAFT:
      return [ReferralProgramStatus.ACTIVE, ReferralProgramStatus.ENDED];
    case ReferralProgramStatus.ACTIVE:
      return [ReferralProgramStatus.PAUSED, ReferralProgramStatus.ENDED];
    case ReferralProgramStatus.PAUSED:
      return [ReferralProgramStatus.ACTIVE, ReferralProgramStatus.ENDED];
    default:
      return [];
  }
}

// ── Lists ───────────────────────────────────────────────────────────────────────

/** The referrals list's envelope ({ results, page, limit, total }) as the table's Paged. */
export function toReferralPage(body: ListAdminReferralsResponseDto | undefined | null): Paged<AdminReferralItemDto> {
  const limit = body?.limit || 20;
  const total = body?.total ?? 0;
  return {
    items: body?.results ?? [],
    total,
    page: body?.page ?? 1,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

/** A bare array (the programmes list) as a single page for the kit DataTable. */
export function asSinglePage<T>(items: T[] | undefined | null): Paged<T> {
  const list = items ?? [];
  return { items: list, total: list.length, page: 1, limit: Math.max(list.length, 1), totalPages: 1 };
}

/** Problems the core sent with a 400 (`details.problems`), or none. */
export function serverProblems(details: unknown): string[] {
  const problems = (details as { problems?: unknown } | undefined)?.problems;
  return Array.isArray(problems) ? problems.filter((p): p is string => typeof p === "string") : [];
}
