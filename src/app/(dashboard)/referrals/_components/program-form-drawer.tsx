"use client";

import { Banknote, Bike, CircleOff, Ticket, UserRound, type LucideIcon } from "lucide-react";
import { useEffect, useMemo, useState, type ChangeEvent } from "react";

import { Button, Drawer, Field, Input, Select, Textarea } from "@/components/kit";
import { asArray, referrals, type ReferralProgram } from "@/lib/admin/api";
import { apiErrorDetails } from "@/lib/admin/auth-errors";
import { useAction, useCountries } from "@/lib/admin/hooks";
import {
  REFERRAL_LIMITS,
  ReferralAudience,
  ReferralCouponType,
  ReferralRewardKind,
  completionNoun,
  createBody,
  defaultDraft,
  draftFromProgram,
  draftProblems,
  newPersonLabel,
  rewardKinds,
  serverProblems,
  updateBody,
  type ProgramDraft,
  type RewardDraft,
} from "@/lib/admin/referrals";

import { Choice, Section } from "../../coupons/_components/coupon-form-drawer";
import { ProgramPreview } from "./program-preview";

/**
 * Create a referral programme (it starts as a draft), or change one. Country and audience lock
 * once it exists, and edits only reach people who join afterwards. Amounts are typed in the
 * country's main unit (naira) and sent in sub-units (kobo).
 */
const KIND_OPTION: Record<ReferralRewardKind, { icon: LucideIcon; label: string; hint: (rider: boolean) => string }> = {
  [ReferralRewardKind.WALLET_CASH]: {
    icon: Banknote,
    label: "Cash",
    hint: (rider) =>
      rider ? "Paid into their wallet; riders can withdraw it" : "Paid into their wallet to spend in the app",
  },
  [ReferralRewardKind.COUPON]: { icon: Ticket, label: "Coupon", hint: () => "A personal coupon for deliveries" },
  [ReferralRewardKind.NONE]: { icon: CircleOff, label: "Nothing", hint: () => "No reward on this side" },
};

export function ProgramFormDrawer({
  open,
  onClose,
  program,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  program?: ReferralProgram | null;
  onSaved?: (programId: string) => void;
}) {
  const editing = Boolean(program);
  const countries = useCountries();
  const countryList = useMemo(() => asArray(countries.data).filter((c) => c.code), [countries.data]);
  const [draft, setDraft] = useState<ProgramDraft>(() => defaultDraft(ReferralAudience.CUSTOMER));
  const [tried, setTried] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTried(false);
    setDraft(program ? draftFromProgram(program) : defaultDraft(ReferralAudience.CUSTOMER));
  }, [open, program]);

  const currencyOf = (code: string) =>
    countryList.find((c) => c.code?.toUpperCase() === code.toUpperCase())?.currency ?? "NGN";
  const currency = program?.currency ?? currencyOf(draft.countryCode);

  const save = useAction(
    async (next: ProgramDraft) =>
      program
        ? (await referrals.updateProgram(program._id, updateBody(next)))._id
        : (await referrals.createProgram(createBody(next)))._id,
    {
      success: editing
        ? "Programme saved. New terms apply to people who join from now on."
        : "Draft programme created.",
      invalidate: ["referral-programs", ...(program ? [["referral-program", program._id]] : [])],
      onSuccess: (programId) => {
        onClose();
        onSaved?.(programId);
      },
    },
  );

  const problems = draftProblems(draft);
  const fromServer = save.error ? serverProblems(apiErrorDetails(save.error)) : [];
  const shown = tried ? problems : [];

  const set =
    (key: keyof ProgramDraft) => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setDraft((d) => ({ ...d, [key]: event.target.value }));
  const setReward = (side: "referrer" | "referee") => (patch: Partial<RewardDraft>) =>
    setDraft((d) => ({ ...d, [side]: { ...d[side], ...patch } }));

  const pickAudience = (audience: ReferralAudience) =>
    setDraft((d) => (d.audience === audience ? d : defaultDraft(audience, d.countryCode, currencyOf(d.countryCode))));

  const submit = () => {
    setTried(true);
    if (problems.length) return;
    save.reset();
    save.mutate(draft);
  };

  const rider = draft.audience === ReferralAudience.RIDER;
  const noun = completionNoun(draft.audience, 2);
  const textHint = (key: keyof typeof REFERRAL_LIMITS.textMax, value: string, hint?: string) =>
    `${hint ? `${hint} ` : ""}${value.trim().length}/${REFERRAL_LIMITS.textMax[key]}`;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width="lg"
      title={editing ? `Edit ${program?.name}` : "New programme"}
      subtitle={
        editing
          ? "Changes only apply to people who join from now on. Anyone already invited keeps the terms they joined on."
          : "It starts as a draft. Nothing shows in the apps until you make it live."
      }
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={save.isPending}>
            Cancel
          </Button>
          <Button onClick={submit} loading={save.isPending} disabled={tried && problems.length > 0}>
            {editing ? "Save changes" : "Create draft"}
          </Button>
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-6 md:grid-cols-[1fr_17rem]">
        <div className="space-y-6">
          <Section step={1} title="Who it's for" hint="One live programme per country and audience.">
            <Field label="Country" hint={editing ? "Fixed once a programme exists." : `Amounts are in ${currency}.`}>
              <Select value={draft.countryCode} onChange={set("countryCode")} disabled={editing}>
                {countryList.length === 0 ? <option value={draft.countryCode}>{draft.countryCode}</option> : null}
                {countryList.map((c) => (
                  <option key={c._id} value={c.code}>
                    {c.name} ({c.currency ?? c.code})
                  </option>
                ))}
              </Select>
            </Field>
            {editing ? null : (
              <Choice
                label="Audience"
                value={draft.audience}
                onChange={pickAudience}
                options={[
                  {
                    id: ReferralAudience.CUSTOMER,
                    icon: UserRound,
                    label: "Bring a customer",
                    hint: "People invite friends to send with Pickriders",
                  },
                  {
                    id: ReferralAudience.RIDER,
                    icon: Bike,
                    label: "Bring a rider",
                    hint: "People invite friends to ride with Pickriders",
                  },
                ]}
              />
            )}
          </Section>

          <Section step={2} title="What the app says" hint="The card people see on the referral screen.">
            <Field label="Internal name" hint={textHint("name", draft.name, "Staff only.")}>
              <Input value={draft.name} onChange={set("name")} maxLength={REFERRAL_LIMITS.textMax.name} />
            </Field>
            <Field label="Headline" hint={textHint("headline", draft.headline)}>
              <Input value={draft.headline} onChange={set("headline")} maxLength={REFERRAL_LIMITS.textMax.headline} />
            </Field>
            <Field label="Description" hint={textHint("description", draft.description)}>
              <Textarea
                rows={3}
                value={draft.description}
                onChange={set("description")}
                maxLength={REFERRAL_LIMITS.textMax.description}
              />
            </Field>
            <Field
              label="Share message"
              hint={textHint(
                "shareMessage",
                draft.shareMessage,
                "{code} becomes the sharer's code. Leave empty to use the app's own text.",
              )}
            >
              <Textarea
                rows={2}
                value={draft.shareMessage}
                onChange={set("shareMessage")}
                maxLength={REFERRAL_LIMITS.textMax.shareMessage}
              />
            </Field>
            <Field label="Terms" hint={textHint("terms", draft.terms, "Optional. Shown behind a Terms link.")}>
              <Textarea
                rows={3}
                value={draft.terms}
                onChange={set("terms")}
                maxLength={REFERRAL_LIMITS.textMax.terms}
              />
            </Field>
          </Section>

          <Section step={3} title="Rewards" hint="Give at least one of the two people something.">
            <RewardEditor
              title="The person who invites"
              audience={draft.audience}
              side="referrer"
              value={draft.referrer}
              onChange={setReward("referrer")}
              currency={currency}
            />
            <RewardEditor
              title={`The ${newPersonLabel(draft.audience)}`}
              audience={draft.audience}
              side="referee"
              value={draft.referee}
              onChange={setReward("referee")}
              currency={currency}
            />
          </Section>

          <Section
            step={4}
            title="When it pays"
            hint={`The inviter is paid once the ${newPersonLabel(draft.audience)} completes enough ${noun} in time.`}
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label={rider ? "Deliveries needed" : "Orders needed"} hint="1 to 50.">
                <Input
                  type="number"
                  min={1}
                  max={50}
                  value={draft.completionsRequired}
                  onChange={set("completionsRequired")}
                />
              </Field>
              <Field label="Within (days of joining)" hint="1 to 365. After that the referral expires.">
                <Input type="number" min={1} max={365} value={draft.withinDays} onChange={set("withinDays")} />
              </Field>
              {rider ? null : (
                <Field label={`Smallest order that counts (${currency})`} hint="Optional. Leave empty for any order.">
                  <Input
                    type="number"
                    min={0}
                    value={draft.minOrderAmount}
                    onChange={set("minOrderAmount")}
                    placeholder="Any amount"
                  />
                </Field>
              )}
            </div>
          </Section>

          <Section step={5} title="Limits and dates" hint="All optional. Empty means no limit.">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Rewards per inviter" hint="Most rewards one person can earn here.">
                <Input
                  type="number"
                  min={1}
                  value={draft.maxRewardsPerReferrer}
                  onChange={set("maxRewardsPerReferrer")}
                  placeholder="No limit"
                />
              </Field>
              <Field
                label="Total budget (rewards)"
                hint={program ? `${program.rewardsIssued} paid so far.` : "Inviter rewards across everyone."}
              >
                <Input
                  type="number"
                  min={1}
                  value={draft.maxRewards}
                  onChange={set("maxRewards")}
                  placeholder="No limit"
                />
              </Field>
              <Field label="Opens" hint="New referrals can join from this day.">
                <Input type="date" value={draft.startsAt} onChange={set("startsAt")} />
              </Field>
              <Field label="Closes" hint="No new referrals after this day.">
                <Input type="date" value={draft.endsAt} onChange={set("endsAt")} />
              </Field>
            </div>
          </Section>

          {shown.length || fromServer.length ? (
            <div className="rounded-2xl border border-danger/30 bg-danger-soft p-3 sm:ml-10" role="alert">
              <p className="text-xs font-bold text-danger">
                {fromServer.length ? "The server could not save this:" : "Fix these before saving:"}
              </p>
              <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-xs text-danger">
                {(fromServer.length ? fromServer : shown).map((problem) => (
                  <li key={problem}>{problem}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <div className="md:sticky md:top-0 md:self-start">
          <ProgramPreview draft={draft} currency={currency} />
        </div>
      </div>
    </Drawer>
  );
}

function RewardEditor({
  title,
  audience,
  side,
  value,
  onChange,
  currency,
}: {
  title: string;
  audience: ReferralAudience;
  side: "referrer" | "referee";
  value: RewardDraft;
  onChange: (patch: Partial<RewardDraft>) => void;
  currency: string;
}) {
  const rider = audience === ReferralAudience.RIDER;
  const kinds = rewardKinds(audience);
  // A draft loaded from an older programme may hold a kind the form no longer offers; keep it visible.
  const options = (kinds.includes(value.kind) ? kinds : [...kinds, value.kind]).map((kind) => ({
    id: kind,
    icon: KIND_OPTION[kind].icon,
    label: KIND_OPTION[kind].label,
    hint: KIND_OPTION[kind].hint(rider),
  }));
  const percentage = value.couponType === ReferralCouponType.PERCENTAGE;
  return (
    <div className="space-y-3 rounded-2xl border border-line p-3">
      <Choice label={title} value={value.kind} onChange={(kind) => onChange({ kind })} options={options} />
      {value.kind === ReferralRewardKind.WALLET_CASH ? (
        <Field label={`Cash (${currency})`}>
          <Input
            type="number"
            min={1}
            value={value.amount}
            onChange={(e) => onChange({ amount: e.target.value })}
            placeholder="500"
          />
        </Field>
      ) : null}
      {value.kind === ReferralRewardKind.COUPON ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Coupon type">
            <Select
              value={value.couponType}
              onChange={(e) => onChange({ couponType: e.target.value as ReferralCouponType })}
            >
              <option value={ReferralCouponType.FIXED}>Fixed amount</option>
              <option value={ReferralCouponType.PERCENTAGE}>Percentage</option>
            </Select>
          </Field>
          {percentage ? (
            <Field label="Percent off" hint="1 to 100.">
              <Input
                type="number"
                min={1}
                max={100}
                value={value.percentOff}
                onChange={(e) => onChange({ percentOff: e.target.value })}
                placeholder="20"
              />
            </Field>
          ) : (
            <Field label={`Amount off (${currency})`}>
              <Input
                type="number"
                min={1}
                value={value.amount}
                onChange={(e) => onChange({ amount: e.target.value })}
                placeholder="500"
              />
            </Field>
          )}
          {percentage ? (
            <Field label={`Cap (${currency})`} hint="Most it can take off. Optional.">
              <Input
                type="number"
                min={1}
                value={value.maxDiscount}
                onChange={(e) => onChange({ maxDiscount: e.target.value })}
                placeholder="No cap"
              />
            </Field>
          ) : null}
          <Field
            label="Valid for (days)"
            hint={side === "referee" ? "Counted from sign-up." : "Counted from when it is earned."}
          >
            <Input
              type="number"
              min={1}
              max={365}
              value={value.validDays}
              onChange={(e) => onChange({ validDays: e.target.value })}
            />
          </Field>
        </div>
      ) : null}
      {rider && side === "referee" ? (
        <p className="text-[11px] text-ink-faint">A new rider is rewarded in cash or not at all, never a coupon.</p>
      ) : null}
    </div>
  );
}
