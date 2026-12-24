"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { ArrowLeft, Ban, Pencil, Users } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";

import {
  Button,
  ConfirmDialog,
  DataTable,
  ErrorState,
  Field,
  KeyValue,
  PageHeader,
  Panel,
  PanelHeader,
  Skeleton,
  StatCard,
  StatGrid,
  Textarea,
  type ColumnMeta,
} from "@/components/kit";
import { referrals, type ReferralProgram, type ReferralRow } from "@/lib/admin/api";
import { count, day, money, when } from "@/lib/admin/format";
import { useAction, useReferralProgram, useReferralProgramStats, useReferrals } from "@/lib/admin/hooks";
import { errorMessage } from "@/lib/admin/http";
import {
  REFERRAL_STATUS_LABEL,
  ReferralAudience,
  ReferralProgramStatus,
  ReferralRewardKind,
  ReferralStatus,
  budgetLabel,
  completionNoun,
  conversionLabel,
  newPersonLabel,
  qualifyWords,
  rewardDetail,
  shareExample,
} from "@/lib/admin/referrals";
import { useCan } from "@/lib/admin/use-can";
import { useTableState } from "@/lib/admin/url-state";

import { ProgramFormDrawer } from "../_components/program-form-drawer";
import { AudienceBadge, ProgramStatusBadge, ReferralStatusBadge } from "../_components/shared";
import { StatusActions } from "../_components/status-actions";

/** One referral programme: its terms, how it is doing, its best inviters and every referral in it. */
type Row = ReferralRow & Record<string, unknown>;
const meta = (value: ColumnMeta) => value;

function Person({ person, href }: { person: ReferralRow["referrer"]; href?: string }) {
  const body = (
    <>
      <span className="block text-sm font-semibold text-ink">{person?.name || "Unknown"}</span>
      <span className="block text-[11px] text-ink-muted">{person?.phone || "No phone"}</span>
    </>
  );
  return href ? (
    <Link href={href} onClick={(event) => event.stopPropagation()} className="block hover:underline">
      {body}
    </Link>
  ) : (
    <span className="block">{body}</span>
  );
}

/** Where a person's profile lives. Anyone can invite anyone, so it goes by the person, not the programme. */
const personHref = (person: { _id: string; isRider: boolean }) =>
  person.isRider ? `/couriers/${person._id}` : `/customers/${person._id}`;

function rewardCell(row: ReferralRow, fallbackCurrency: string) {
  const currency = row.currency || fallbackCurrency;
  if (!row.rewardKind || row.rewardKind === ReferralRewardKind.NONE) return "No inviter reward";
  if (row.rewardKind === ReferralRewardKind.COUPON)
    return row.value ? `${money(row.value, currency)} coupon` : "Coupon";
  return `${money(row.value, currency)} cash`;
}

function referralColumns(
  program: ReferralProgram,
  canManage: boolean,
  onStop: (row: ReferralRow) => void,
): ColumnDef<Row, unknown>[] {
  return [
    {
      id: "referrer",
      header: "Inviter",
      meta: meta({ csv: { key: "referrer", label: "Inviter", value: (r) => (r as Row).referrer?.name } }),
      cell: ({ row }) => <Person person={row.original.referrer} href={personHref(row.original.referrer)} />,
    },
    {
      id: "referred",
      header: newPersonLabel(program.audience).replace(/^\w/, (c) => c.toUpperCase()),
      meta: meta({ csv: { key: "referred", label: "Invited", value: (r) => (r as Row).referred?.name } }),
      cell: ({ row }) => <Person person={row.original.referred} href={personHref(row.original.referred)} />,
    },
    {
      id: "status",
      header: "Status",
      meta: meta({ csv: { key: "status", label: "Status" } }),
      cell: ({ row }) => (
        <span className="block max-w-[14rem]">
          <ReferralStatusBadge status={row.original.status} />
          {row.original.status === ReferralStatus.REJECTED && row.original.rejectedReason ? (
            <span className="mt-1 block text-[11px] text-ink-muted">{row.original.rejectedReason}</span>
          ) : null}
          {row.original.status === ReferralStatus.PENDING && row.original.qualifyBy ? (
            <span className="mt-1 block whitespace-nowrap text-[11px] text-ink-faint">
              {row.original.completionsRequired
                ? `${row.original.completionsRequired} ${completionNoun(program.audience, row.original.completionsRequired)} by `
                : "By "}
              {day(row.original.qualifyBy)}
            </span>
          ) : null}
          {row.original.status === ReferralStatus.EARNED && row.original.earnedAt ? (
            <span className="mt-1 block whitespace-nowrap text-[11px] text-ink-faint">
              Paid {day(row.original.earnedAt)}
            </span>
          ) : null}
        </span>
      ),
    },
    {
      id: "reward",
      header: "Inviter reward",
      meta: meta({
        hideBelow: "md",
        csv: { key: "value", label: "Inviter reward", value: (r) => rewardCell(r as Row, program.currency) },
      }),
      cell: ({ row }) => (
        <span className="whitespace-nowrap text-sm text-ink">{rewardCell(row.original, program.currency)}</span>
      ),
    },
    {
      id: "createdAt",
      header: "Joined",
      meta: meta({ hideBelow: "lg", csv: { key: "createdAt", label: "Joined" } }),
      cell: ({ row }) => (
        <span className="block whitespace-nowrap text-sm text-ink-muted">
          {when(row.original.createdAt)}
          <span className="block text-[11px] text-ink-faint">
            {row.original.source === "PROFILE" ? "Code added later" : "At sign-up"}
          </span>
        </span>
      ),
    },
    ...(canManage
      ? [
          {
            id: "actions",
            header: "",
            meta: meta({ align: "right" }),
            cell: ({ row }) =>
              row.original.status === ReferralStatus.PENDING ? (
                <Button
                  size="sm"
                  variant="outline"
                  icon={Ban}
                  onClick={(event) => {
                    event.stopPropagation();
                    onStop(row.original);
                  }}
                >
                  Stop payout
                </Button>
              ) : null,
          } as ColumnDef<Row, unknown>,
        ]
      : []),
  ];
}

function ReferralMobileCard({
  row,
  program,
  canManage,
  onStop,
}: {
  row: ReferralRow;
  program: ReferralProgram;
  canManage: boolean;
  onStop: (row: ReferralRow) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-start justify-between gap-2">
        <Person person={row.referrer} />
        <ReferralStatusBadge status={row.status} />
      </div>
      <p className="text-[11px] text-ink-muted">
        invited <span className="font-semibold text-ink">{row.referred?.name || "Unknown"}</span>{" "}
        {row.referred?.phone ? `(${row.referred.phone})` : null}
      </p>
      {row.status === ReferralStatus.REJECTED && row.rejectedReason ? (
        <p className="text-[11px] text-danger">{row.rejectedReason}</p>
      ) : null}
      <div className="flex items-center justify-between gap-2 text-[11px] text-ink-muted">
        <span>{rewardCell(row, program.currency)}</span>
        <span>{when(row.createdAt)}</span>
      </div>
      {canManage && row.status === ReferralStatus.PENDING ? (
        <Button
          size="sm"
          variant="outline"
          icon={Ban}
          onClick={(event) => {
            event.stopPropagation();
            onStop(row);
          }}
        >
          Stop payout
        </Button>
      ) : null}
    </div>
  );
}

function ProgramDetail({ id }: { id: string }) {
  const { data: program, isPending, error, refetch } = useReferralProgram(id);
  const stats = useReferralProgramStats(id);
  const { can } = useCan();
  const canManage = can("referral.manage");
  const table = useTableState();
  const status = table.state.filters.status;
  const list = useReferrals(
    useMemo(
      () => ({ programId: id, status, page: table.state.page, limit: table.state.limit }),
      [id, status, table.state.page, table.state.limit],
    ),
  );

  const [editing, setEditing] = useState(false);
  const [stopping, setStopping] = useState<ReferralRow | null>(null);
  const [reason, setReason] = useState("");
  const reject = useAction(
    ({ referralId, why }: { referralId: string; why: string }) => referrals.reject(referralId, why),
    {
      success: "Payout stopped. Nobody will be paid for this referral.",
      invalidate: ["referrals", ["referral-program", id], "referral-programs"],
      onSuccess: () => {
        setStopping(null);
        setReason("");
      },
    },
  );
  const openStop = (row: ReferralRow) => {
    setReason("");
    setStopping(row);
  };

  const columns = useMemo(
    () => (program ? referralColumns(program, canManage, openStop) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [program, canManage],
  );

  if (isPending) return <Skeleton className="h-96 w-full" />;
  if (error || !program)
    return <ErrorState message={error ? errorMessage(error) : "Programme not found"} onRetry={() => void refetch()} />;

  const s = stats.data;
  const currency = s?.currency ?? program.currency;
  const share = shareExample(program.shareMessage);
  const unit = completionNoun(program.audience, 2);

  return (
    <div>
      <PageHeader
        breadcrumb={
          <Link href="/referrals" className="inline-flex items-center gap-1 hover:text-ink">
            <ArrowLeft size={12} /> Referrals
          </Link>
        }
        title={
          <span className="flex flex-wrap items-center gap-2">
            <span>{program.name}</span>
            <ProgramStatusBadge status={program.status} />
          </span>
        }
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-bold text-ink">{program.countryCode}</span>
            <AudienceBadge audience={program.audience} />
            <span>{program.headline}</span>
          </span>
        }
        actions={
          canManage ? (
            <>
              {program.status !== ReferralProgramStatus.ENDED ? (
                <Button variant="outline" icon={Pencil} onClick={() => setEditing(true)}>
                  Edit
                </Button>
              ) : null}
              <StatusActions program={program} />
            </>
          ) : undefined
        }
      />

      <div className="space-y-5">
        <StatGrid columns={5}>
          <StatCard
            label="Joined"
            value={count(s?.joined)}
            hint={s ? `${count(s.counts.pending)} still waiting` : undefined}
            loading={stats.isPending}
          />
          <StatCard
            label="Conversion"
            value={conversionLabel(s?.conversion)}
            hint={s ? `${count(s.counts.earned)} paid, ${count(s.counts.expired)} expired` : undefined}
            loading={stats.isPending}
            tone="brand"
          />
          <StatCard
            label="Cash paid"
            value={money(s?.cashPaid, currency)}
            hint="To inviters and new people"
            loading={stats.isPending}
          />
          <StatCard
            label="Coupons"
            value={`${count(s?.couponsRedeemed)} of ${count(s?.couponsIssued)}`}
            hint="Redeemed of issued"
            loading={stats.isPending}
          />
          <StatCard
            label="Budget"
            value={budgetLabel(s?.rewardsIssued ?? program.rewardsIssued, s ? s.maxRewards : program.maxRewards)}
            hint="Inviter rewards paid"
            loading={stats.isPending}
          />
        </StatGrid>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_22rem]">
          <Panel>
            <PanelHeader
              title="Terms"
              subtitle="Changes only apply to people who join afterwards. Anyone already invited keeps the terms they joined on."
            />
            <div className="px-6 pb-5 pt-4">
              <KeyValue
                columns={2}
                items={[
                  { label: "Inviter gets", value: rewardDetail(program.referrerReward, program.currency) },
                  {
                    label: `The ${newPersonLabel(program.audience)} gets`,
                    value: rewardDetail(program.refereeReward, program.currency),
                  },
                  { label: "Pays", value: qualifyWords(program.audience, program.qualify, program.currency) },
                  {
                    label: "Rewards per inviter",
                    value: program.maxRewardsPerReferrer ? count(program.maxRewardsPerReferrer) : "No limit",
                  },
                  {
                    label: "Open",
                    value:
                      program.startsAt || program.endsAt
                        ? `${program.startsAt ? day(program.startsAt) : "Any time"} to ${program.endsAt ? day(program.endsAt) : "no end date"}`
                        : "No dates set",
                  },
                  { label: "Currency", value: program.currency },
                  { label: "Created", value: day(program.createdAt) },
                ]}
              />
              <div className="mt-4 space-y-3 text-sm">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">Description</p>
                  <p className="mt-0.5 whitespace-pre-wrap text-ink">{program.description}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">Share message</p>
                  <p className="mt-0.5 text-ink">{share ?? "The app uses its own text."}</p>
                </div>
                {program.terms ? (
                  <details>
                    <summary className="cursor-pointer text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                      Terms
                    </summary>
                    <p className="mt-1 whitespace-pre-wrap text-xs text-ink-muted">{program.terms}</p>
                  </details>
                ) : null}
              </div>
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              title="Top inviters"
              subtitle={`Most ${unit === "deliveries" ? "riders" : "customers"} brought in`}
            />
            <div className="px-6 pb-5 pt-3">
              {stats.isPending ? (
                <Skeleton className="h-32 w-full" />
              ) : s?.topReferrers.length ? (
                <ol className="divide-y divide-line">
                  {s.topReferrers.map((person, index) => (
                    <li key={person.userId} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="flex min-w-0 items-center gap-3">
                        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-surface text-[11px] font-black text-ink-muted">
                          {index + 1}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-ink">{person.name}</span>
                          <span className="block text-[11px] text-ink-muted">{person.phone || "No phone"}</span>
                        </span>
                      </span>
                      <span className="shrink-0 text-right text-xs text-ink-muted">
                        <span className="block text-sm font-bold text-ink">{count(person.earned)}</span>
                        rewarded
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="py-6 text-center text-xs text-ink-faint">Nobody has earned a reward here yet.</p>
              )}
            </div>
          </Panel>
        </div>

        <DataTable<Row>
          columns={columns}
          data={list.data as import("@/lib/admin/api").Paged<Row> | undefined}
          loading={list.isPending || list.isFetching}
          error={list.error ? errorMessage(list.error) : null}
          onRetry={() => void list.refetch()}
          searchable={false}
          dateFilter={false}
          filters={[
            {
              key: "status",
              label: "Status",
              options: Object.values(ReferralStatus).map((value) => ({ value, label: REFERRAL_STATUS_LABEL[value] })),
            },
          ]}
          csvName={`referrals-${program.countryCode}-${program.audience.toLowerCase()}`}
          mobileCard={(row) => (
            <ReferralMobileCard row={row} program={program} canManage={canManage} onStop={openStop} />
          )}
          emptyIcon={Users}
          emptyTitle="No referrals yet"
          emptyDescription="Each time someone signs up with a code while this programme is live, it shows here."
        />
      </div>

      <ProgramFormDrawer open={editing} onClose={() => setEditing(false)} program={program} />
      <ConfirmDialog
        open={Boolean(stopping)}
        onClose={() => setStopping(null)}
        onConfirm={() => stopping && reason.trim() && reject.mutate({ referralId: stopping._id, why: reason.trim() })}
        title="Stop this payout?"
        description={
          stopping
            ? `${stopping.referrer?.name || "The inviter"} will not be paid for inviting ${stopping.referred?.name || "this person"}, even if they qualify later. This cannot be undone.`
            : undefined
        }
        confirmLabel="Stop payout"
        tone="danger"
        loading={reject.isPending}
        disabled={!reason.trim()}
      >
        <Field label="Reason" hint="Staff only. For example: same phone as the inviter.">
          <Textarea rows={3} maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} />
        </Field>
      </ConfirmDialog>
    </div>
  );
}

export default function ReferralProgramPage() {
  const params = useParams<{ id: string }>();
  return (
    <Suspense>
      <ProgramDetail id={params.id} />
    </Suspense>
  );
}
