"use client";

import type { ColumnDef } from "@tanstack/react-table";

import { Badge, type ColumnMeta } from "@/components/kit";
import type { ReferralProgram } from "@/lib/admin/api";
import { count, day } from "@/lib/admin/format";
import {
  AUDIENCE_LABEL,
  PROGRAM_STATUS_LABEL,
  PROGRAM_STATUS_TONE,
  REFERRAL_STATUS_LABEL,
  REFERRAL_STATUS_TONE,
  ReferralAudience,
  budgetLabel,
  newPersonLabel,
  qualifyWords,
  rewardWords,
  type ReferralProgramStatus,
  type ReferralStatus,
} from "@/lib/admin/referrals";

export type ProgramRow = ReferralProgram & Record<string, unknown>;

export function ProgramStatusBadge({ status }: { status: ReferralProgramStatus }) {
  return (
    <Badge tone={PROGRAM_STATUS_TONE[status]} dot>
      {PROGRAM_STATUS_LABEL[status]}
    </Badge>
  );
}

export function ReferralStatusBadge({ status }: { status: ReferralStatus }) {
  return (
    <Badge tone={REFERRAL_STATUS_TONE[status]} dot>
      {REFERRAL_STATUS_LABEL[status]}
    </Badge>
  );
}

export function AudienceBadge({ audience }: { audience: ReferralAudience }) {
  return <Badge tone={audience === ReferralAudience.RIDER ? "brand" : "info"}>{AUDIENCE_LABEL[audience]}</Badge>;
}

/** "Inviter: ₦500 cash · New rider: nothing". */
export function RewardsLine({ program }: { program: ReferralProgram }) {
  return (
    <span className="block text-xs text-ink-muted">
      <span className="font-semibold text-ink">Inviter:</span> {rewardWords(program.referrerReward, program.currency)}
      <span className="mx-1.5 text-ink-faint">·</span>
      <span className="font-semibold capitalize text-ink">{newPersonLabel(program.audience)}:</span>{" "}
      {rewardWords(program.refereeReward, program.currency)}
    </span>
  );
}

/** "3 waiting · 12 paid · 2 expired · 1 stopped". */
export function CountsLine({ counts }: { counts: ReferralProgram["counts"] }) {
  return (
    <span className="block whitespace-nowrap text-xs text-ink-muted">
      <span className="font-semibold text-ink">{count(counts.pending)}</span> waiting ·{" "}
      <span className="font-semibold text-ink">{count(counts.earned)}</span> paid
      <span className="block text-[11px] text-ink-faint">
        {count(counts.expired)} expired · {count(counts.rejected)} stopped
      </span>
    </span>
  );
}

const meta = (value: ColumnMeta) => value;

export const PROGRAM_COLUMNS: ColumnDef<ProgramRow, unknown>[] = [
  {
    id: "headline",
    header: "Programme",
    meta: meta({ csv: { key: "headline", label: "Headline" } }),
    cell: ({ row }) => (
      <span className="block max-w-[22rem]">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs font-bold text-ink">{row.original.countryCode}</span>
          <AudienceBadge audience={row.original.audience} />
        </span>
        <span className="mt-0.5 block truncate text-sm font-semibold text-ink">{row.original.headline}</span>
        <span className="block truncate text-[11px] text-ink-faint">{row.original.name}</span>
      </span>
    ),
  },
  {
    id: "rewards",
    header: "Rewards",
    meta: meta({ hideBelow: "md" }),
    cell: ({ row }) => (
      <span className="block max-w-[18rem]">
        <RewardsLine program={row.original} />
        <span className="block text-[11px] text-ink-faint">
          {qualifyWords(row.original.audience, row.original.qualify, row.original.currency)}
        </span>
      </span>
    ),
  },
  {
    id: "budget",
    header: "Budget used",
    meta: meta({
      hideBelow: "lg",
      csv: {
        key: "rewardsIssued",
        label: "Budget used",
        value: (row) => budgetLabel((row as ProgramRow).rewardsIssued, (row as ProgramRow).maxRewards),
      },
    }),
    cell: ({ row }) => (
      <span className="whitespace-nowrap text-sm text-ink">
        {budgetLabel(row.original.rewardsIssued, row.original.maxRewards)}
      </span>
    ),
  },
  {
    id: "counts",
    header: "Referrals",
    meta: meta({ hideBelow: "lg" }),
    cell: ({ row }) => <CountsLine counts={row.original.counts} />,
  },
  {
    id: "status",
    header: "Status",
    meta: meta({ csv: { key: "status", label: "Status" } }),
    cell: ({ row }) => (
      <span className="block">
        <ProgramStatusBadge status={row.original.status} />
        {row.original.endsAt ? (
          <span className="mt-1 block whitespace-nowrap text-[11px] text-ink-faint">
            Closes {day(row.original.endsAt)}
          </span>
        ) : null}
      </span>
    ),
  },
];

export function ProgramMobileCard({ program }: { program: ReferralProgram }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2">
          <span className="font-mono text-xs font-bold text-ink">{program.countryCode}</span>
          <AudienceBadge audience={program.audience} />
        </span>
        <ProgramStatusBadge status={program.status} />
      </div>
      <p className="text-sm font-semibold text-ink">{program.headline}</p>
      <RewardsLine program={program} />
      <div className="flex items-center justify-between gap-2 text-[11px] text-ink-muted">
        <span>Budget {budgetLabel(program.rewardsIssued, program.maxRewards)}</span>
        <span>
          {count(program.counts.pending)} waiting · {count(program.counts.earned)} paid
        </span>
      </div>
    </div>
  );
}
