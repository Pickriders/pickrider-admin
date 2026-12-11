"use client";

import type { ColumnDef } from "@tanstack/react-table";
import {
  Building2,
  ChevronRight,
  Mail,
  MailPlus,
  ShieldAlert,
  ShieldCheck,
  UserX,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useCallback, useMemo } from "react";

import {
  Avatar,
  Badge,
  Button,
  Chip,
  DataTable,
  Panel,
  Skeleton,
  cx,
  type ColumnMeta,
  type FilterSpec,
} from "@/components/kit";
import { InvitationsPanel } from "@/components/team/invitations-panel";
import { InviteDrawer } from "@/components/team/invite-drawer";
import { MemberDrawer } from "@/components/team/member-drawer";
import { MfaBadge, RoleBadges, StatusBadge } from "@/components/team/team-shared";
import { phoneLabel } from "@/components/users/user-actions";
import type { Paged, StaffInvitationFilter, StaffMember, StaffRoles, Team } from "@/lib/admin/api";
import { ago, fullName, when } from "@/lib/admin/format";
import { useStaff, useStaffRoles, useStaffSummary, useTeams } from "@/lib/admin/hooks";
import { errorMessage } from "@/lib/admin/http";
import { STAFF_ROLE_ORDER, roleLabel } from "@/lib/admin/team";
import { useTableState } from "@/lib/admin/url-state";
import { useCan } from "@/lib/admin/use-can";

import { pageFilter } from "./fields";
import { LockoutsPanel } from "./lockouts";

/**
 * Team: the people who run the console (members and invitations), plus the business and developer
 * organisations the core calls "teams". Everything lives in the URL: `?view=`, the member drawer
 * (`?member=<id>`), the invite drawer (`?invite=1`), the invitation filter (`?istatus=`, `?isearch=`)
 * and the member table's own filters.
 */
type View = "members" | "invitations" | "orgs";
const INVITATION_FILTERS: StaffInvitationFilter[] = ["OPEN", "EXPIRED", "ACCEPTED", "DECLINED", "REVOKED", "ALL"];

export function TeamTab() {
  const table = useTableState({ limit: 20 });
  const filters = table.state.filters;
  const view: View = filters.view === "invitations" ? "invitations" : filters.view === "orgs" ? "orgs" : "members";
  const roles = useStaffRoles();
  const summary = useStaffSummary();
  const { can } = useCan();
  // The role matrix hides the controls at once; the core's answer (roles.canManage) is the word.
  const canManage = can("staff.manage") && Boolean(roles.data?.canManage);
  const istatus = INVITATION_FILTERS.includes(filters.istatus as StaffInvitationFilter)
    ? (filters.istatus as StaffInvitationFilter)
    : "OPEN";

  const go = useCallback(
    (patch: Record<string, string | undefined>, resetPage = false) => table.update(patch, { resetPage }),
    [table],
  );
  const setView = (next: View) =>
    go(
      {
        view: next === "members" ? undefined : next,
        role: undefined,
        status: undefined,
        mfa: undefined,
        istatus: undefined,
        isearch: undefined,
      },
      true,
    );
  const openMember = (id: string) => go({ member: id, invite: undefined });
  const showInvitations = (status?: StaffInvitationFilter) =>
    go({ view: "invitations", istatus: status && status !== "OPEN" ? status : undefined, isearch: undefined }, true);

  const pending = summary.data?.pendingInvitations ?? 0;
  const expired = summary.data?.expiredInvitations ?? 0;

  return (
    <div className="space-y-4">
      <TeamOverview
        loading={summary.isLoading}
        members={summary.data?.members}
        active={summary.data?.active}
        suspended={summary.data?.suspended}
        withoutMfa={summary.data?.withoutMfa}
        pending={pending}
        expired={expired}
        onMembers={() => setView("members")}
        onSuspended={() => go({ view: undefined, status: "SUSPENDED", mfa: undefined, role: undefined }, true)}
        onWithoutMfa={() => go({ view: undefined, mfa: "DISABLED", status: "ACTIVE", role: undefined }, true)}
        onInvitations={() => showInvitations(pending ? "OPEN" : expired ? "EXPIRED" : "OPEN")}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 rounded-xl border border-line bg-card p-1" role="tablist">
          {(
            [
              { id: "members", label: "Members", icon: ShieldCheck, count: summary.data?.members },
              { id: "invitations", label: "Invitations", icon: Mail, count: pending + expired || undefined },
              { id: "orgs", label: "Business and developer teams", icon: Building2, count: undefined },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={view === item.id}
              onClick={() => setView(item.id)}
              className={cx(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors",
                view === item.id ? "bg-ink text-card" : "text-ink-muted hover:text-ink",
              )}
            >
              <item.icon size={13} />
              {item.label}
              {item.count ? (
                <span
                  className={cx(
                    "rounded-full px-1.5 text-[10px]",
                    view === item.id ? "bg-card/20 text-card" : "bg-line text-ink-muted",
                  )}
                >
                  {item.count}
                </span>
              ) : null}
            </button>
          ))}
        </div>
        {view !== "orgs" && canManage ? (
          <Button icon={MailPlus} onClick={() => go({ invite: "1" })}>
            Invite people
          </Button>
        ) : null}
      </div>

      {view === "members" ? (
        <>
          <RoleChips
            roles={roles.data}
            counts={summary.data?.byRole}
            active={filters.role}
            onPick={(role) => go({ role: filters.role === role ? undefined : role }, true)}
          />
          <MembersTable roles={roles.data} onOpen={openMember} />
          <LockoutsPanel />
        </>
      ) : view === "invitations" ? (
        <InvitationsPanel
          roles={roles.data}
          status={istatus}
          search={filters.isearch ?? ""}
          onStatus={(next) => go({ istatus: next === "OPEN" ? undefined : next })}
          onSearch={(next) => go({ isearch: next || undefined })}
          onInvite={() => go({ invite: "1" })}
          onOpenMember={openMember}
        />
      ) : (
        <TeamsTable />
      )}

      <MemberDrawer userId={filters.member} roles={roles.data} onClose={() => go({ member: undefined })} />
      <InviteDrawer
        open={filters.invite === "1" && canManage}
        roles={roles.data}
        onClose={() => go({ invite: undefined })}
        onOpenMember={(id) => go({ invite: undefined, member: id, view: undefined }, true)}
        onShowInvitations={() => go({ invite: undefined, view: "invitations", istatus: undefined }, true)}
      />
    </div>
  );
}

// ── Overview ─────────────────────────────────────────────────────────────────

function TeamOverview(props: {
  loading: boolean;
  members?: number;
  active?: number;
  suspended?: number;
  withoutMfa?: number;
  pending: number;
  expired: number;
  onMembers: () => void;
  onSuspended: () => void;
  onWithoutMfa: () => void;
  onInvitations: () => void;
}) {
  const tiles: {
    label: string;
    value?: number;
    hint: string;
    icon: LucideIcon;
    warn?: boolean;
    onClick: () => void;
  }[] = [
    {
      label: "Team members",
      value: props.members,
      hint: `${props.active ?? 0} active`,
      icon: Users,
      onClick: props.onMembers,
    },
    {
      label: "Invitations",
      value: props.pending,
      hint: props.expired ? `${props.expired} expired, resend them` : "waiting for an answer",
      icon: Mail,
      warn: props.expired > 0,
      onClick: props.onInvitations,
    },
    {
      label: "Without an authenticator",
      value: props.withoutMfa,
      hint: props.withoutMfa ? "asked to set one up at sign-in" : "everyone is protected",
      icon: ShieldAlert,
      warn: Boolean(props.withoutMfa),
      onClick: props.onWithoutMfa,
    },
    {
      label: "Suspended",
      value: props.suspended,
      hint: "can't sign in",
      icon: UserX,
      onClick: props.onSuspended,
    },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map((tile) => (
        <Panel
          key={tile.label}
          role="button"
          tabIndex={0}
          onClick={tile.onClick}
          onKeyDown={(event) => (event.key === "Enter" || event.key === " ") && tile.onClick()}
          className="cursor-pointer p-4 transition-shadow hover:shadow-pop focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-semibold text-ink-muted">{tile.label}</p>
            <span
              className={cx(
                "grid h-8 w-8 shrink-0 place-items-center rounded-xl",
                tile.warn ? "bg-warning-soft text-warning" : "bg-brand-soft text-brand-dark",
              )}
            >
              <tile.icon size={15} />
            </span>
          </div>
          <div className="mt-2 text-2xl font-black tracking-tight text-ink">
            {props.loading ? <Skeleton className="h-7 w-12" /> : (tile.value ?? 0)}
          </div>
          <p className={cx("mt-1 truncate text-[11px]", tile.warn ? "font-semibold text-warning" : "text-ink-faint")}>
            {tile.hint}
          </p>
        </Panel>
      ))}
    </div>
  );
}

function RoleChips({
  roles,
  counts,
  active,
  onPick,
}: {
  roles?: StaffRoles;
  counts?: { role: string; count: number }[];
  active?: string;
  onPick: (role: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {STAFF_ROLE_ORDER.map((role) => {
        const count = counts?.find((entry) => entry.role === role)?.count ?? 0;
        if (!count && active !== role) return null;
        return (
          <Chip key={role} active={active === role} onClick={() => onPick(role)}>
            {roleLabel(role, roles?.roles)}
            <span className="opacity-70">{count}</span>
          </Chip>
        );
      })}
    </div>
  );
}

// ── Members ──────────────────────────────────────────────────────────────────

const meta = (value: ColumnMeta) => value;

/** DataTable rows are plain records; the generated DTO has no index signature. */
type MemberRow = StaffMember & Record<string, unknown>;

const MEMBER_FILTERS = (roles?: StaffRoles): FilterSpec[] => [
  {
    key: "role",
    label: "Role",
    options: STAFF_ROLE_ORDER.map((value) => ({ value, label: roleLabel(value, roles?.roles) })),
  },
  {
    key: "status",
    label: "Status",
    options: ["ACTIVE", "SUSPENDED", "INACTIVE", "BANNED"].map((value) => ({
      value,
      label: value.charAt(0) + value.slice(1).toLowerCase(),
    })),
  },
  {
    key: "mfa",
    label: "Authenticator",
    options: [
      { value: "ENABLED", label: "Set up" },
      { value: "DISABLED", label: "Not set up" },
    ],
  },
];

const memberColumns = (roles?: StaffRoles): ColumnDef<MemberRow, unknown>[] => [
  {
    id: "member",
    header: "Member",
    meta: meta({
      sortKey: "firstname",
      csv: { key: "name", label: "Name", value: (row) => fullName(row as StaffMember) },
    }),
    cell: ({ row }) => (
      <span className="flex items-center gap-3">
        <Avatar src={row.original.photo} name={fullName(row.original)} size={34} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-bold text-ink">{fullName(row.original) || "Unnamed"}</span>
          <span className="block truncate text-[11px] text-ink-muted">{row.original.email}</span>
        </span>
      </span>
    ),
  },
  {
    id: "roles",
    header: "Roles",
    meta: meta({ csv: { key: "roles", label: "Roles", value: (row) => (row as StaffMember).roles.join(" ") } }),
    cell: ({ row }) => <RoleBadges roles={row.original.roles} catalog={roles?.roles} max={3} />,
  },
  {
    id: "mfa",
    header: "Security",
    meta: meta({
      hideBelow: "lg",
      csv: {
        key: "mfaEnabled",
        label: "Authenticator",
        value: (row) => ((row as StaffMember).mfaEnabled ? "Yes" : "No"),
      },
    }),
    cell: ({ row }) => <MfaBadge enabled={row.original.mfaEnabled} />,
  },
  {
    id: "status",
    header: "Status",
    meta: meta({ csv: { key: "status", label: "Status" } }),
    cell: ({ row }) => <StatusBadge status={row.original.status} />,
  },
  {
    id: "lastLogin",
    header: "Last sign-in",
    meta: meta({ sortKey: "lastLoginDate", hideBelow: "md", csv: { key: "lastLoginDate", label: "Last sign-in" } }),
    cell: ({ row }) => (
      <span className="whitespace-nowrap text-sm text-ink-muted">
        {row.original.lastLoginDate ? ago(row.original.lastLoginDate) : "Never"}
        {row.original.activeSessions ? (
          <span className="ml-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-success">
            <span className="h-1.5 w-1.5 rounded-full bg-success" />
            online
          </span>
        ) : null}
      </span>
    ),
  },
  {
    id: "createdAt",
    header: "Added",
    meta: meta({ sortKey: "createdAt", hideBelow: "xl", csv: { key: "createdAt", label: "Added" } }),
    cell: ({ row }) => <span className="whitespace-nowrap text-sm text-ink-muted">{when(row.original.createdAt)}</span>,
  },
  {
    id: "open",
    header: "",
    meta: meta({ align: "right", width: "2.5rem" }),
    cell: () => <ChevronRight size={16} className="text-ink-faint" />,
  },
];

function MembersTable({ roles, onOpen }: { roles?: StaffRoles; onOpen: (id: string) => void }) {
  const table = useTableState({ limit: 20, sortBy: "createdAt", order: "DESC" });
  const query = useMemo(() => {
    // Only the member filters go to the API; the drawers and view are URL state too.
    const { role, status, mfa } = table.state.filters;
    const { page, limit, sortBy, order } = table.query;
    return { page, limit, sortBy, order, role, status, mfa, search: table.state.search };
  }, [table.query, table.state.filters, table.state.search]);
  const staff = useStaff(query);
  const columns = useMemo(() => memberColumns(roles), [roles]);

  return (
    <DataTable<MemberRow>
      columns={columns}
      data={staff.data as Paged<MemberRow> | undefined}
      loading={staff.isLoading || staff.isFetching}
      error={staff.isError ? errorMessage(staff.error) : null}
      onRetry={() => void staff.refetch()}
      filters={MEMBER_FILTERS(roles)}
      dateFilter={false}
      searchPlaceholder="Search name, email or phone"
      csvName="team-members"
      defaultSort={{ sortBy: "createdAt", order: "DESC" }}
      emptyIcon={Users}
      emptyTitle="Nobody matches"
      emptyDescription="Try another filter, or invite someone new."
      onRowClick={(row) => onOpen(row.id)}
      mobileCard={(row) => (
        <div className="flex items-center gap-3">
          <Avatar src={row.photo} name={fullName(row)} size={38} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-ink">{fullName(row) || "Unnamed"}</p>
            <p className="truncate text-[11px] text-ink-muted">{row.email}</p>
            <RoleBadges roles={row.roles} catalog={roles?.roles} max={2} className="mt-1" />
          </div>
          <div className="flex flex-col items-end gap-1">
            <StatusBadge status={row.status} />
            {!row.mfaEnabled ? <Badge tone="warning">No 2FA</Badge> : null}
          </div>
        </div>
      )}
    />
  );
}

// ── Business and developer organisations ─────────────────────────────────────

const STATUS_TONE = { ACTIVE: "success", INACTIVE: "neutral", SUSPENDED: "warning", BANNED: "danger" } as const;

const TEAM_COLUMNS: ColumnDef<Team, unknown>[] = [
  {
    id: "name",
    header: "Team",
    meta: meta({ csv: { key: "name", label: "Name" } }),
    cell: ({ row }) => (
      <span className="flex items-center gap-3">
        <Avatar src={row.original.logo as string | undefined} name={row.original.name} size={32} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-bold text-ink">{row.original.name ?? "Unnamed"}</span>
          <span className="block truncate text-[11px] text-ink-muted">@{String(row.original.handle ?? "")}</span>
        </span>
      </span>
    ),
  },
  {
    id: "entityType",
    header: "Type",
    meta: meta({ csv: { key: "entityType", label: "Type" } }),
    cell: ({ row }) => (
      <Badge tone={row.original.entityType === "BUSINESS" ? "info" : "brand"}>
        {row.original.entityType === "BUSINESS" ? "Business" : "Developer"}
      </Badge>
    ),
  },
  {
    id: "contact",
    header: "Contact",
    meta: meta({ hideBelow: "md", csv: { key: "contactPersonEmail", label: "Contact email" } }),
    cell: ({ row }) => (
      <span className="min-w-0">
        <span className="block truncate text-sm text-ink">{String(row.original.contactPersonEmail ?? "")}</span>
        <span className="block text-[11px] text-ink-muted">
          {phoneLabel(row.original.contactPersonPhone as string | undefined)}
        </span>
      </span>
    ),
  },
  {
    id: "status",
    header: "Status",
    meta: meta({ csv: { key: "status", label: "Status" } }),
    cell: ({ row }) => {
      const status = String(row.original.status ?? "ACTIVE");
      return (
        <Badge tone={STATUS_TONE[status as keyof typeof STATUS_TONE] ?? "neutral"} dot>
          {status.charAt(0) + status.slice(1).toLowerCase()}
        </Badge>
      );
    },
  },
  {
    id: "createdAt",
    header: "Created",
    meta: meta({ hideBelow: "lg", csv: { key: "createdAt", label: "Created" } }),
    cell: ({ row }) => <span className="whitespace-nowrap text-sm text-ink-muted">{when(row.original.createdAt)}</span>,
  },
];

function TeamsTable() {
  const table = useTableState({ limit: 20 });
  const query = useMemo(() => {
    const { view: _view, member: _member, invite: _invite, ...filters } = table.state.filters;
    void _view;
    void _member;
    void _invite;
    const { page, limit, order, dateRange } = table.query;
    return { page, limit, order, dateRange, ...filters };
  }, [table.query, table.state.filters]);
  const teams = useTeams(query);
  // The teams endpoint has no text search, so the box filters the loaded page.
  const data = useMemo(
    () =>
      teams.data
        ? {
            ...teams.data,
            items: pageFilter(teams.data.items, table.state.search, (t) => [t.name, t.handle, t.contactPersonEmail]),
          }
        : undefined,
    [teams.data, table.state.search],
  );

  return (
    <DataTable<Team>
      columns={TEAM_COLUMNS}
      data={data}
      loading={teams.isLoading || teams.isFetching}
      error={teams.isError ? errorMessage(teams.error) : null}
      onRetry={() => void teams.refetch()}
      searchPlaceholder="Filter this page by name or handle"
      csvName="teams"
      emptyIcon={Building2}
      emptyTitle="No teams yet"
      emptyDescription="Business and developer organisations appear here once created through the API."
      mobileCard={(row) => (
        <div className="flex items-center gap-3">
          <Avatar src={row.logo as string | undefined} name={row.name} size={36} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-ink">{row.name}</p>
            <p className="truncate text-[11px] text-ink-muted">{String(row.contactPersonEmail ?? "")}</p>
          </div>
          <Badge tone={row.entityType === "BUSINESS" ? "info" : "brand"}>
            {row.entityType === "BUSINESS" ? "Business" : "Developer"}
          </Badge>
        </div>
      )}
    />
  );
}
