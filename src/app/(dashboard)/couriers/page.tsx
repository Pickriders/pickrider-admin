"use client";

import type { ColumnDef } from "@tanstack/react-table";
import {
  BadgeCheck,
  Banknote,
  Bike,
  Clock,
  FileText,
  Lock,
  Megaphone,
  Package,
  PauseCircle,
  ShieldCheck,
  Sparkles,
  Star,
  Trophy,
  Wifi,
} from "lucide-react";
import { Suspense, useMemo } from "react";

import {
  Avatar,
  Badge,
  Chip,
  ChipBarSkeleton,
  ChipDivider,
  DataTable,
  DataTableSkeleton,
  LinkButton,
  MenuFilters,
  MenuSelect,
  PageHeader,
  ProfileCardSkeleton,
  cx,
  statusTone,
  type ColumnMeta,
  type FilterSpec,
} from "@/components/kit";
import { phoneLabel } from "@/components/users/user-actions";
import { LICENCE_LABEL, licenceTone } from "@/components/users/user-panels";
import type { KycStatus, User } from "@/lib/admin/api";
import { ago, count, day, fullName, naira, statusLabel } from "@/lib/admin/format";
import { useAttention, useUsers } from "@/lib/admin/hooks";
import { useTableState } from "@/lib/admin/url-state";
import { errorMessage } from "@/lib/admin/http";
import { formatEmail } from "@/lib/admin/person";

import { DEFAULT_VERIFIED_WINDOW, VERIFIED_WINDOWS, ratingDisplay, verifiedLabel, verifiedWindow } from "./lib";

/**
 * The rider leaderboard: GET admins/users?isRider=true with lifetime
 * deliveries and earnings on every row. Sorted by deliveries by default, with
 * quick chips for the other rankings and for licences waiting on review.
 */
const STATUS_OPTIONS = ["ACTIVE", "INACTIVE", "SUSPENDED", "BANNED"].map((value) => ({
  value,
  label: statusLabel(value),
}));
const LICENCE_OPTIONS: { value: KycStatus; label: string }[] = [
  { value: "APPROVE", label: "Verified" },
  { value: "SUBMITTED", label: "Awaiting review" },
  { value: "PENDING", label: "Not submitted" },
  { value: "DISAPPROVE", label: "Rejected" },
  { value: "SUSPENDED", label: "Suspended" },
];

const FILTERS: FilterSpec[] = [
  { key: "status", label: "Account", options: STATUS_OPTIONS },
  { key: "driversLicenseVerified", label: "Licence", options: LICENCE_OPTIONS },
  {
    key: "isOnline",
    label: "Online",
    options: [
      { value: "true", label: "Online now" },
      { value: "false", label: "Offline" },
    ],
  },
  {
    key: "verifiedWithinDays",
    label: "Verified within",
    options: VERIFIED_WINDOWS.map((days) => ({ value: String(days), label: `Last ${days} days` })),
  },
  {
    key: "dispatchPaused",
    label: "Dispatch",
    options: [
      { value: "true", label: "Paused" },
      { value: "false", label: "Ringing" },
    ],
  },
  {
    key: "withdrawalRestricted",
    label: "Withdrawals",
    options: [
      { value: "true", label: "Restricted" },
      { value: "false", label: "Allowed" },
    ],
  },
  {
    key: "bvnVerified",
    label: "BVN",
    options: [
      { value: "true", label: "Verified" },
      { value: "false", label: "Not verified" },
    ],
  },
];

const SORTS = [
  { value: "completedDeliveries", label: "Deliveries", icon: Package },
  { value: "totalEarned", label: "Earned", icon: Banknote },
  { value: "deliveriesAndEarnings", label: "Deliveries + earned", icon: Trophy },
  { value: "rating", label: "Rating", icon: Star },
  { value: "lastLoginDate", label: "Last seen", icon: Clock },
  { value: "driversLicenseVerifiedAt", label: "Verified", icon: BadgeCheck },
  { value: "createdAt", label: "Newest", icon: Sparkles },
];

/** Star, average to one decimal and the review count; "No ratings" until the rider has one. */
function RatingCell({ rating, className }: { rating: User["rating"]; className?: string }) {
  const shown = ratingDisplay(rating);
  if (!shown) return <span className={cx("text-xs text-ink-faint", className)}>No ratings</span>;
  return (
    <span
      className={cx("inline-flex items-center gap-1 whitespace-nowrap tabular-nums", className)}
      title={shown.caption}
    >
      <Star size={13} aria-hidden className="shrink-0 fill-warning text-warning" />
      <span className="font-semibold text-ink">{shown.average}</span>
      <span className="text-xs text-ink-muted">({shown.reviews})</span>
    </span>
  );
}

const MEDAL: Record<number, string> = {
  1: "bg-warning-soft text-warning",
  2: "bg-surface text-ink",
  3: "bg-brand-soft text-brand-dark",
};

function shortLicence(status: KycStatus | undefined) {
  return LICENCE_LABEL[status ?? "PENDING"].replace("Licence ", "").replace(/^\w/, (c) => c.toUpperCase());
}

/** Rank needs the page offset, so the columns are built per page. */
const buildColumns = (offset: number): ColumnDef<User, unknown>[] => [
  {
    id: "rank",
    header: "#",
    cell: ({ row }) => {
      const n = offset + row.index + 1;
      return (
        <span
          className={cx(
            "grid h-6 w-6 place-items-center rounded-full text-xs font-bold tabular-nums",
            MEDAL[n] ?? "text-ink-faint",
          )}
        >
          {n}
        </span>
      );
    },
    meta: { width: "48px", skeleton: "line" } satisfies ColumnMeta,
  },
  {
    id: "rider",
    header: "Rider",
    cell: ({ row }) => {
      const u = row.original;
      const name = fullName(u) || "Unnamed";
      return (
        <div className="flex items-center gap-3">
          <span className="relative shrink-0">
            <Avatar src={u.photo} name={name} size={36} />
            <span
              className={cx(
                "absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-card",
                u.isOnline ? "bg-success" : "bg-line-strong",
              )}
              aria-label={u.isOnline ? "Online" : "Offline"}
            />
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold text-ink">{name}</p>
            <p className="truncate text-xs text-ink-muted">{phoneLabel(u.phone) || formatEmail(u.email)}</p>
          </div>
        </div>
      );
    },
    meta: {
      skeleton: "profile",
      csv: { key: "name", label: "Name", value: (r) => fullName(r as User) },
    } satisfies ColumnMeta,
  },
  {
    id: "status",
    header: "Account",
    cell: ({ row }) => (
      <span className="flex flex-col items-start gap-1">
        <Badge tone={statusTone(row.original.status)} dot>
          {statusLabel(row.original.status)}
        </Badge>
        {row.original.withdrawalRestriction?.active ? (
          <Badge tone="warning">
            <Lock size={10} />
            Withdrawals paused
          </Badge>
        ) : null}
      </span>
    ),
    meta: { skeleton: "pill", csv: { key: "status", label: "Account" } } satisfies ColumnMeta,
  },
  {
    id: "licence",
    header: "Licence",
    cell: ({ row }) => (
      <Badge tone={licenceTone(row.original.driversLicenseVerified)}>
        {shortLicence(row.original.driversLicenseVerified)}
      </Badge>
    ),
    meta: { skeleton: "pill", csv: { key: "driversLicenseVerified", label: "Licence" } } satisfies ColumnMeta,
  },
  {
    id: "verified",
    header: "Verified",
    cell: ({ row }) => {
      const label = verifiedLabel(row.original.driversLicenseVerifiedAt, row.original.driversLicenseVerifiedAtSource);
      if (!label) return <span className="text-xs text-ink-faint">Not yet</span>;
      const estimated = row.original.driversLicenseVerifiedAtSource === "ESTIMATED";
      return (
        <span
          className="whitespace-nowrap text-ink-muted"
          title={
            estimated
              ? "Approved before approval times were recorded: this is the latest it could have been"
              : day(row.original.driversLicenseVerifiedAt)
          }
        >
          {label.replace(/^Verified /, "")}
        </span>
      );
    },
    meta: {
      sortKey: "driversLicenseVerifiedAt",
      hideBelow: "lg",
      csv: { key: "driversLicenseVerifiedAt", label: "Licence verified" },
    } satisfies ColumnMeta,
  },
  {
    id: "dispatch",
    header: "Dispatch",
    cell: ({ row }) =>
      row.original.dispatchPaused ? (
        <Badge tone="warning" dot>
          Paused
        </Badge>
      ) : (
        <span className="text-xs text-ink-faint">Ringing</span>
      ),
    meta: {
      hideBelow: "lg",
      skeleton: "pill",
      csv: { key: "dispatchPaused", label: "Dispatch paused" },
    } satisfies ColumnMeta,
  },
  {
    id: "deliveries",
    header: "Deliveries",
    cell: ({ row }) => (
      <span className="font-semibold tabular-nums text-ink">{count(row.original.completedDeliveries)}</span>
    ),
    meta: {
      sortKey: "completedDeliveries",
      align: "right",
      csv: { key: "completedDeliveries", label: "Deliveries" },
    } satisfies ColumnMeta,
  },
  {
    id: "earned",
    header: "Earned",
    cell: ({ row }) => <span className="font-semibold tabular-nums text-ink">{naira(row.original.totalEarned)}</span>,
    meta: {
      sortKey: "totalEarned",
      align: "right",
      csv: { key: "totalEarned", label: "Earned (kobo)" },
    } satisfies ColumnMeta,
  },
  {
    id: "rating",
    header: "Rating",
    cell: ({ row }) => <RatingCell rating={row.original.rating} />,
    meta: {
      sortKey: "rating",
      hideBelow: "lg",
      csv: { key: "rating", label: "Rating", value: (r) => ratingDisplay((r as User).rating)?.average ?? "" },
    } satisfies ColumnMeta,
  },
  {
    id: "lastLogin",
    header: "Last seen",
    cell: ({ row }) => (
      <span className="whitespace-nowrap text-ink-muted">
        {row.original.lastLoginDate ? ago(row.original.lastLoginDate) : "Never"}
      </span>
    ),
    meta: {
      sortKey: "lastLoginDate",
      hideBelow: "xl",
      csv: { key: "lastLoginDate", label: "Last login" },
    } satisfies ColumnMeta,
  },
  {
    id: "joined",
    header: "Joined",
    cell: ({ row }) => <span className="whitespace-nowrap text-ink-muted">{day(row.original.createdAt)}</span>,
    meta: { sortKey: "createdAt", hideBelow: "xl", csv: { key: "createdAt", label: "Joined" } } satisfies ColumnMeta,
  },
];

function RiderCard({ row }: { row: User }) {
  const name = fullName(row) || "Unnamed";
  return (
    <div className="flex items-start gap-3">
      <span className="relative shrink-0">
        <Avatar src={row.photo} name={name} size={40} />
        <span
          className={cx(
            "absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-card",
            row.isOnline ? "bg-success" : "bg-line-strong",
          )}
        />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate font-semibold text-ink">{name}</p>
          <Badge tone={licenceTone(row.driversLicenseVerified)}>{shortLicence(row.driversLicenseVerified)}</Badge>
        </div>
        <p className="truncate text-xs text-ink-muted">{phoneLabel(row.phone) || formatEmail(row.email)}</p>
        <p className="mt-1 text-xs text-ink-faint">
          {count(row.completedDeliveries)} deliveries · {naira(row.totalEarned)} earned
          {row.dispatchPaused ? " · dispatch paused" : ""}
          {row.withdrawalRestriction?.active ? " · withdrawals paused" : ""}
        </p>
        {verifiedLabel(row.driversLicenseVerifiedAt, row.driversLicenseVerifiedAtSource) ? (
          <p className="mt-1 inline-flex items-center gap-1 text-xs text-success">
            <BadgeCheck size={12} aria-hidden className="shrink-0" />
            {verifiedLabel(row.driversLicenseVerifiedAt, row.driversLicenseVerifiedAtSource)}
          </p>
        ) : null}
        {ratingDisplay(row.rating) ? <RatingCell rating={row.rating} className="mt-1 text-xs" /> : null}
      </div>
    </div>
  );
}

/** 7 / 30 / 90 days for "Recently verified". */
function WindowChips({ value, onChange }: { value: number | undefined; onChange: (days: number) => void }) {
  return (
    <span role="group" aria-label="Verified in the last" className="inline-flex flex-wrap items-center gap-1.5">
      {VERIFIED_WINDOWS.map((days) => (
        <Chip key={days} active={value === days} onClick={() => onChange(days)}>
          {days} days
        </Chip>
      ))}
    </span>
  );
}

function CouriersList() {
  const table = useTableState({ limit: 20, sortBy: "completedDeliveries", order: "DESC" });
  const { state } = table;
  const attention = useAttention();
  const query = useMemo(
    () => ({
      page: state.page,
      limit: state.limit,
      sortBy: state.sortBy,
      order: state.order,
      isRider: true,
      userSearch: state.search,
      status: state.filters.status,
      driversLicenseVerified: state.filters.driversLicenseVerified,
      isOnline: state.filters.isOnline,
      dispatchPaused: state.filters.dispatchPaused,
      bvnVerified: state.filters.bvnVerified,
      withdrawalRestricted: state.filters.withdrawalRestricted,
      verifiedWithinDays: verifiedWindow(state.filters.verifiedWithinDays),
      dateRange: table.query.dateRange,
    }),
    [state, table.query.dateRange],
  );
  const riders = useUsers(query);
  const columns = useMemo(() => buildColumns((state.page - 1) * state.limit), [state.page, state.limit]);
  const reviewing = state.filters.driversLicenseVerified === "SUBMITTED";
  const onlineOnly = state.filters.isOnline === "true";
  const pausedOnly = state.filters.dispatchPaused === "true";
  const restrictedOnly = state.filters.withdrawalRestricted === "true";
  const recentWindow = verifiedWindow(state.filters.verifiedWithinDays);
  const recent = recentWindow !== undefined;
  const toReview = attention.data?.licencesAwaitingReview ?? 0;
  const pausedCount = attention.data?.ridersPausedFromDispatch ?? 0;

  const sortBy = (value: string) => table.update({ sortBy: value, order: "DESC" });
  // Licences to review and Recently verified ask for different licence statuses, so each one turns the other off.
  const toggleReview = () =>
    table.update({ driversLicenseVerified: reviewing ? undefined : "SUBMITTED", verifiedWithinDays: undefined });
  const showRecent = (days: number) =>
    table.update({
      driversLicenseVerified: "APPROVE",
      verifiedWithinDays: days,
      sortBy: "driversLicenseVerifiedAt",
      order: "DESC",
    });
  // Turning it off drops only what it set: the window, the licence filter and its sort.
  const toggleRecent = () =>
    recent
      ? table.update({
          verifiedWithinDays: undefined,
          driversLicenseVerified:
            state.filters.driversLicenseVerified === "APPROVE" ? undefined : state.filters.driversLicenseVerified,
          sortBy: state.sortBy === "driversLicenseVerifiedAt" ? undefined : state.sortBy,
          order: state.sortBy === "driversLicenseVerifiedAt" ? undefined : state.order,
        })
      : showRecent(DEFAULT_VERIFIED_WINDOW);
  const toggleOnline = () => table.setFilter("isOnline", onlineOnly ? undefined : "true");
  const togglePaused = () => table.setFilter("dispatchPaused", pausedOnly ? undefined : "true");
  const toggleRestricted = () => table.setFilter("withdrawalRestricted", restrictedOnly ? undefined : "true");
  // Clear only what the quick filters set, so a licence or dispatch filter picked in the panel survives.
  const clearQuick = () =>
    table.update({
      driversLicenseVerified: reviewing || recent ? undefined : state.filters.driversLicenseVerified,
      verifiedWithinDays: undefined,
      isOnline: onlineOnly ? undefined : state.filters.isOnline,
      dispatchPaused: pausedOnly ? undefined : state.filters.dispatchPaused,
      withdrawalRestricted: restrictedOnly ? undefined : state.filters.withdrawalRestricted,
    });

  return (
    <div className="space-y-3">
      {/* Phones and small tablets: two compact menus instead of wrapping chip rows. */}
      <div className="grid grid-cols-2 gap-2 md:hidden">
        <MenuSelect
          label="Sort"
          title="Top by"
          value={state.sortBy}
          options={SORTS}
          onChange={sortBy}
          placeholder="Custom"
        />
        <MenuFilters
          title="Quick filters"
          align="end"
          onClear={clearQuick}
          toggles={[
            {
              id: "review",
              label: "Licences to review",
              icon: ShieldCheck,
              tone: "warning",
              count: toReview ? count(toReview) : undefined,
              active: reviewing,
              onToggle: toggleReview,
            },
            {
              id: "recent",
              label: "Recently verified",
              icon: BadgeCheck,
              active: recent,
              onToggle: toggleRecent,
            },
            { id: "online", label: "Online now", icon: Wifi, active: onlineOnly, onToggle: toggleOnline },
            {
              id: "paused",
              label: "Paused from dispatch",
              icon: PauseCircle,
              tone: "warning",
              count: pausedCount ? count(pausedCount) : undefined,
              active: pausedOnly,
              onToggle: togglePaused,
            },
            {
              id: "restricted",
              label: "Withdrawals restricted",
              icon: Lock,
              tone: "warning",
              active: restrictedOnly,
              onToggle: toggleRestricted,
            },
          ]}
        />
        {recent ? (
          <div className="col-span-2 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-ink-faint">Verified in the last</span>
            <WindowChips value={recentWindow} onChange={showRecent} />
          </div>
        ) : null}
      </div>
      <div className="hidden flex-wrap items-center gap-2 md:flex">
        <span className="mr-1 text-xs font-semibold text-ink-faint">Top by</span>
        {SORTS.map((s) => (
          <Chip key={s.value} active={state.sortBy === s.value} onClick={() => sortBy(s.value)}>
            {s.label}
          </Chip>
        ))}
        <ChipDivider />
        <Chip tone="warning" active={reviewing} onClick={toggleReview}>
          <ShieldCheck size={13} />
          Licences to review{toReview ? ` · ${count(toReview)}` : ""}
        </Chip>
        <Chip active={recent} onClick={toggleRecent}>
          <BadgeCheck size={13} />
          Recently verified
        </Chip>
        {recent ? <WindowChips value={recentWindow} onChange={showRecent} /> : null}
        <Chip active={onlineOnly} onClick={toggleOnline}>
          <Wifi size={13} />
          Online now
        </Chip>
        <Chip tone="warning" active={pausedOnly} onClick={togglePaused}>
          <PauseCircle size={13} />
          Paused from dispatch{pausedCount ? ` · ${count(pausedCount)}` : ""}
        </Chip>
        <Chip tone="warning" active={restrictedOnly} onClick={toggleRestricted}>
          <Lock size={13} />
          Withdrawals restricted
        </Chip>
      </div>
      <DataTable
        columns={columns}
        data={riders.data}
        loading={riders.isLoading}
        error={riders.error ? errorMessage(riders.error, "Could not load riders.") : null}
        onRetry={() => riders.refetch()}
        filters={FILTERS}
        searchPlaceholder="Name, phone, email or NIN"
        csvName="riders"
        defaultSort={{ sortBy: "completedDeliveries", order: "DESC" }}
        emptyIcon={Bike}
        emptyTitle={table.activeFilterCount ? "No riders match" : "No riders yet"}
        emptyDescription={
          table.activeFilterCount
            ? "Try clearing a filter or the search."
            : "Riders who sign up on the rider app appear here."
        }
        rowHref={(row) => `/couriers/${row._id}/details`}
        mobileCard={(row) => <RiderCard row={row} />}
        mobileCardSkeleton={<ProfileCardSkeleton />}
        toolbarExtra={
          <LinkButton href="/messaging?audience=RIDERS" variant="outline" size="md" icon={Megaphone}>
            <span>Message riders</span>
          </LinkButton>
        }
      />
    </div>
  );
}

/** Until the search params resolve: the Sort and Quick filters menus (chips from md) and the table. */
function CouriersListFallback() {
  const columns = buildColumns(0).map((column) => ({
    ...(column.meta as ColumnMeta),
    header: typeof column.header === "string" ? column.header : undefined,
  }));
  return (
    <div className="space-y-3" aria-busy="true">
      <ChipBarSkeleton
        chips={["w-24", "w-20", "w-36", "w-20", "w-24", "w-32", "w-24"]}
        filters={["w-36", "w-36", "w-28", "w-40", "w-44"]}
      />
      <DataTableSkeleton columns={columns} mobileCard={<ProfileCardSkeleton />} />
    </div>
  );
}

export default function CouriersPage() {
  return (
    <div>
      <PageHeader
        title="Couriers"
        description="Riders ranked by what they deliver. Verify licences, pause dispatch and fix balances from here."
        actions={
          <LinkButton href="/couriers/documents" variant="outline" icon={FileText}>
            Documents
          </LinkButton>
        }
      />
      <Suspense fallback={<CouriersListFallback />}>
        <CouriersList />
      </Suspense>
    </div>
  );
}
