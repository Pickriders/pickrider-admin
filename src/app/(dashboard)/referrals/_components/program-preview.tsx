"use client";

import { Gift, Share2, Smartphone, UserPlus } from "lucide-react";

import {
  EXAMPLE_CODE,
  ReferralAudience,
  qualifyWords,
  rewardDetail,
  rewardFromDraft,
  shareExample,
  toSubUnits,
  type ProgramDraft,
} from "@/lib/admin/referrals";

/**
 * "How the app shows it": the referral card the customer or rider app renders, built from the
 * draft as staff type. It mirrors the layout, not the apps' exact styling.
 */
export function ProgramPreview({ draft, currency }: { draft: ProgramDraft; currency: string }) {
  const rider = draft.audience === ReferralAudience.RIDER;
  const qualify = {
    completionsRequired: Number(draft.completionsRequired) || 0,
    withinDays: Number(draft.withinDays) || 0,
    minOrderAmount: toSubUnits(draft.minOrderAmount),
  };
  const share = shareExample(draft.shareMessage);
  return (
    <div>
      <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
        <Smartphone size={13} /> How the {rider ? "rider" : "customer"} app shows it
      </p>
      <div className="mx-auto w-full max-w-[17rem] rounded-[2rem] border-4 border-ink/80 bg-ink/90 p-2 shadow-xl">
        <div className="space-y-3 overflow-hidden rounded-[1.5rem] bg-surface p-3">
          <div className="rounded-2xl bg-brand p-4 text-brand-ink">
            <Gift size={20} />
            <p className="mt-2 text-base font-black leading-tight">{draft.headline.trim() || "Your headline"}</p>
            <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed opacity-90">
              {draft.description.trim() || "One or two sentences on how it works."}
            </p>
          </div>

          <div className="space-y-2 rounded-2xl bg-card p-3">
            <RewardLine icon={Share2} who="You get" words={rewardDetail(rewardFromDraft(draft.referrer), currency)} />
            <RewardLine
              icon={UserPlus}
              who="Your friend gets"
              words={rewardDetail(rewardFromDraft(draft.referee), currency)}
            />
            <p className="border-t border-line pt-2 text-[11px] leading-snug text-ink-muted">
              Paid {qualifyWords(draft.audience, qualify, currency)} of joining.
            </p>
          </div>

          <div className="rounded-2xl bg-card p-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-faint">Your code</p>
            <p className="mt-0.5 font-mono text-lg font-black tracking-widest text-ink">{EXAMPLE_CODE}</p>
            <p className="mt-2 rounded-xl bg-surface p-2 text-[11px] leading-snug text-ink-muted">
              {share ?? "The app uses its own share text."}
            </p>
            <div className="mt-2 flex h-9 items-center justify-center rounded-xl bg-brand text-xs font-bold text-brand-ink">
              Share my code
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function RewardLine({ icon: Icon, who, words }: { icon: typeof Gift; who: string; words: string }) {
  return (
    <div className="flex items-start gap-2">
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-dark">
        <Icon size={14} />
      </span>
      <span className="min-w-0">
        <span className="block text-[10px] font-semibold uppercase tracking-wide text-ink-faint">{who}</span>
        <span className="block text-sm font-bold text-ink">{words}</span>
      </span>
    </div>
  );
}
