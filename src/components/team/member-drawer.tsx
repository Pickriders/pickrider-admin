"use client";

import {
  Activity,
  KeyRound,
  Laptop,
  LogOut,
  PauseCircle,
  PlayCircle,
  ShieldAlert,
  ShieldCheck,
  UserMinus,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { Avatar, Badge, Button, ConfirmDialog, Drawer, KeyValue, Skeleton, cx } from "@/components/kit";
import { staff, type StaffMemberDetail, type StaffRoles } from "@/lib/admin/api";
import { ago, day, fullName, when } from "@/lib/admin/format";
import { useAction, useStaffActivity, useStaffMember } from "@/lib/admin/hooks";
import { errorMessage } from "@/lib/admin/http";
import { ROLE_LABEL } from "@/lib/admin/roles";
import { activitySentence, memberRules, roleNames, sameRoles, sortRoles } from "@/lib/admin/team";

import { MfaBadge, RoleBadges, RolePicker, StatusBadge } from "./team-shared";

type Confirm = "suspend" | "reactivate" | "signOut" | "resetMfa" | "remove";

/**
 * One team member: their roles (editable in place), security (authenticator, open sessions),
 * where they came from, what they've done and what was done to them, and the actions that end or
 * pause their access, each behind a confirmation. Opens from `?member=<id>`.
 */
export function MemberDrawer({
  userId,
  roles,
  onClose,
}: {
  userId?: string;
  roles: StaffRoles | undefined;
  onClose: () => void;
}) {
  const member = useStaffMember(userId ?? "");
  const data = member.data;

  return (
    <Drawer
      open={Boolean(userId)}
      onClose={onClose}
      width="lg"
      title={data ? fullName(data) || data.email : "Team member"}
      subtitle={data?.email}
    >
      {member.isError ? (
        <p className="text-sm font-semibold text-danger">{errorMessage(member.error)}</p>
      ) : !data ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : (
        <MemberBody member={data} roles={roles} onClose={onClose} />
      )}
    </Drawer>
  );
}

function MemberBody({
  member,
  roles,
  onClose,
}: {
  member: StaffMemberDetail;
  roles: StaffRoles | undefined;
  onClose: () => void;
}) {
  const catalog = roles?.roles ?? [];
  const rules = memberRules(member, { canManage: Boolean(roles?.canManage), isOwner: Boolean(roles?.isOwner) });
  const [draft, setDraft] = useState<string[]>(sortRoles(member.roles));
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  useEffect(() => setDraft(sortRoles(member.roles)), [member.roles]);
  const dirty = !sameRoles(draft, member.roles);
  const name = fullName(member) || member.email;
  const suspended = member.status !== "ACTIVE";

  const done = { invalidate: ["staff"], onSuccess: () => setConfirm(null) };
  const saveRoles = useAction((next: string[]) => staff.updateRoles(member.id, next), {
    ...done,
    success: (_data, next) => `${name} is now ${roleNames(next, catalog)}`,
  });
  const setStatus = useAction((status: "ACTIVE" | "SUSPENDED") => staff.setStatus(member.id, status), {
    ...done,
    success: (_data, status) => (status === "ACTIVE" ? `${name} can sign in again` : `${name} is suspended`),
  });
  const signOut = useAction(() => staff.signOut(member.id), {
    ...done,
    success: (data) => `Signed out of ${data.revoked} session${data.revoked === 1 ? "" : "s"}`,
  });
  const resetMfa = useAction(() => staff.resetMfa(member.id), {
    ...done,
    success: `${name} will set up a new authenticator at their next sign-in`,
  });
  const remove = useAction(() => staff.remove(member.id), {
    invalidate: ["staff"],
    success: `${name} is no longer on the team`,
    onSuccess: () => {
      setConfirm(null);
      onClose();
    },
  });

  const otherRoles = member.allRoles.filter((role) => role !== "USER" && !member.roles.includes(role));

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Avatar src={member.photo} name={name} size={56} />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2">
            <span className="truncate text-lg font-black tracking-tight text-ink">{name}</span>
            {member.isSelf ? <Badge tone="info">You</Badge> : null}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <StatusBadge status={member.status} />
            <MfaBadge enabled={member.mfaEnabled} />
          </div>
        </div>
      </div>

      <Section
        icon={ShieldCheck}
        title="Access"
        hint={rules.manage ? "Changes apply on their next click." : rules.reason}
        action={
          rules.manage && dirty ? (
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" onClick={() => setDraft(sortRoles(member.roles))}>
                Undo
              </Button>
              <Button
                size="sm"
                onClick={() => saveRoles.mutate(draft)}
                loading={saveRoles.isPending}
                disabled={!draft.length}
              >
                Save roles
              </Button>
            </div>
          ) : null
        }
      >
        {rules.manage && catalog.length ? (
          <>
            <RolePicker catalog={catalog} value={draft} onChange={setDraft} compact />
            {!draft.length ? (
              <p className="mt-2 text-xs font-semibold text-danger">
                Keep at least one role, or remove them from the team below.
              </p>
            ) : null}
          </>
        ) : (
          <RoleBadges roles={member.roles} catalog={catalog} />
        )}
      </Section>

      <Section
        icon={KeyRound}
        title="Security"
        action={
          rules.manage && member.sessions.length ? (
            <Button size="sm" variant="outline" icon={LogOut} onClick={() => setConfirm("signOut")}>
              Sign out everywhere
            </Button>
          ) : null
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line px-4 py-3">
          <div>
            <p className="text-sm font-bold text-ink">Authenticator app</p>
            <p className="text-xs text-ink-muted">
              {member.mfaEnabled
                ? `Set up ${member.mfaEnabledAt ? day(member.mfaEnabledAt) : ""}`.trim()
                : "Not set up yet. They'll be asked to at their next sign-in."}
            </p>
          </div>
          {rules.resetMfa && member.mfaEnabled ? (
            <Button size="sm" variant="outline" icon={ShieldAlert} onClick={() => setConfirm("resetMfa")}>
              Reset
            </Button>
          ) : null}
        </div>
        <div className="mt-3">
          <p className="text-xs font-semibold text-ink-muted">
            {member.sessions.length
              ? `${member.sessions.length} open session${member.sessions.length === 1 ? "" : "s"}`
              : "Not signed in anywhere right now."}
          </p>
          {member.sessions.length ? (
            <ul className="mt-2 divide-y divide-line rounded-2xl border border-line">
              {member.sessions.map((session) => (
                <li key={session.id} className="flex items-center gap-3 px-4 py-2.5">
                  <Laptop size={15} className="shrink-0 text-ink-faint" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-ink">{session.device || "Unknown browser"}</span>
                    <span className="block text-[11px] text-ink-muted">
                      {session.ip ? `${session.ip} · ` : ""}signed in {day(session.createdAt)}
                    </span>
                  </span>
                  <span className="shrink-0 text-[11px] text-ink-faint">active {ago(session.lastSeenAt)}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </Section>

      <Section title="Details">
        <KeyValue
          items={[
            { label: "Email", value: member.email },
            { label: "Phone", value: member.phone },
            { label: "Last sign-in", value: member.lastLoginDate ? when(member.lastLoginDate) : "Never" },
            {
              label: "Joined",
              value: member.joined
                ? `${day(member.joined.joinedAt)}, invited by ${member.joined.invitedBy.name || "an admin"}`
                : day(member.createdAt),
            },
            {
              label: "Also on Pickriders as",
              value: otherRoles.length ? otherRoles.map((role) => ROLE_LABEL[role] ?? role).join(", ") : undefined,
            },
          ]}
        />
      </Section>

      <MemberActivity userId={member.id} />

      {rules.manage ? (
        <Section title="Access controls" tone="danger">
          <div className="grid gap-2 sm:grid-cols-2">
            <DangerAction
              icon={suspended ? PlayCircle : PauseCircle}
              title={suspended ? "Reactivate" : "Suspend"}
              body={
                suspended
                  ? "They can sign in again with the roles they have."
                  : "Signs them out now and blocks sign-in. Roles are kept."
              }
              onClick={() => setConfirm(suspended ? "reactivate" : "suspend")}
            />
            <DangerAction
              icon={UserMinus}
              title="Remove from team"
              body="Takes every staff role away. Their Pickriders account stays."
              danger
              onClick={() => setConfirm("remove")}
            />
          </div>
        </Section>
      ) : null}

      <ConfirmDialog
        open={confirm === "suspend"}
        onClose={() => setConfirm(null)}
        onConfirm={() => setStatus.mutate("SUSPENDED")}
        loading={setStatus.isPending}
        tone="warning"
        title={`Suspend ${name}?`}
        description="They are signed out everywhere at once and can't sign in until reactivated. Their roles stay as they are."
        confirmLabel="Suspend"
      />
      <ConfirmDialog
        open={confirm === "reactivate"}
        onClose={() => setConfirm(null)}
        onConfirm={() => setStatus.mutate("ACTIVE")}
        loading={setStatus.isPending}
        title={`Reactivate ${name}?`}
        description={`They can sign in again as ${roleNames(member.roles, catalog)}.`}
        confirmLabel="Reactivate"
      />
      <ConfirmDialog
        open={confirm === "signOut"}
        onClose={() => setConfirm(null)}
        onConfirm={() => signOut.mutate(undefined)}
        loading={signOut.isPending}
        tone="warning"
        icon={LogOut}
        title={`Sign ${name} out everywhere?`}
        description="Every open session ends now. They can sign straight back in, for example after a lost laptop."
        confirmLabel="Sign out everywhere"
      />
      <ConfirmDialog
        open={confirm === "resetMfa"}
        onClose={() => setConfirm(null)}
        onConfirm={() => resetMfa.mutate(undefined)}
        loading={resetMfa.isPending}
        tone="warning"
        icon={ShieldAlert}
        title={`Reset ${name}'s authenticator?`}
        description="For a lost or replaced phone. Their authenticator and recovery codes stop working, they're signed out, and they set up a new one at their next sign-in. We'll email them."
        confirmLabel="Reset authenticator"
      />
      <ConfirmDialog
        open={confirm === "remove"}
        onClose={() => setConfirm(null)}
        onConfirm={() => remove.mutate(undefined)}
        loading={remove.isPending}
        tone="danger"
        icon={UserMinus}
        title={`Remove ${name} from the team?`}
        description="They lose every staff role and are signed out of the console now. Their Pickriders account and everything in it stays. You can invite them again later."
        confirmLabel="Remove from team"
      />
    </div>
  );
}

function MemberActivity({ userId }: { userId: string }) {
  const activity = useStaffActivity(userId);
  const rows = activity.data ?? [];
  return (
    <Section
      icon={Activity}
      title="Recent activity"
      hint="Changes they made and changes made to them. Reads are left out."
    >
      {activity.isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-3/4" />
        </div>
      ) : activity.isError ? (
        <p className="text-xs font-semibold text-danger">{errorMessage(activity.error)}</p>
      ) : !rows.length ? (
        <p className="text-xs text-ink-muted">Nothing yet.</p>
      ) : (
        <ol className="relative space-y-3 border-l border-line pl-4">
          {rows.slice(0, 20).map((row) => (
            <li key={row.id} className="relative">
              <span
                className={cx(
                  "absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-card",
                  row.direction === "TO" ? "bg-warning" : row.successful ? "bg-brand" : "bg-danger",
                )}
              />
              <p className="text-sm text-ink">{activitySentence(row as Parameters<typeof activitySentence>[0])}</p>
              <p className="text-[11px] text-ink-faint">{when(row.createdAt)}</p>
            </li>
          ))}
        </ol>
      )}
    </Section>
  );
}

function Section({
  icon: Icon,
  title,
  hint,
  action,
  tone,
  children,
}: {
  icon?: LucideIcon;
  title: string;
  hint?: ReactNode;
  action?: ReactNode;
  tone?: "danger";
  children: ReactNode;
}) {
  return (
    <section>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p
            className={cx(
              "flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide",
              tone === "danger" ? "text-danger" : "text-ink-faint",
            )}
          >
            {Icon ? <Icon size={13} /> : null}
            {title}
          </p>
          {hint ? <p className="mt-0.5 text-xs text-ink-muted">{hint}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      {children}
    </section>
  );
}

function DangerAction({
  icon: Icon,
  title,
  body,
  danger,
  onClick,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  danger?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "flex items-start gap-3 rounded-2xl border px-4 py-3 text-left transition-colors",
        danger ? "border-danger/30 hover:bg-danger-soft" : "border-line hover:bg-surface",
      )}
    >
      <Icon size={16} className={cx("mt-0.5 shrink-0", danger ? "text-danger" : "text-warning")} />
      <span>
        <span className={cx("block text-sm font-bold", danger ? "text-danger" : "text-ink")}>{title}</span>
        <span className="block text-xs text-ink-muted">{body}</span>
      </span>
    </button>
  );
}
