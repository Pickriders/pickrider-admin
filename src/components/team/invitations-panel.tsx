"use client";

import { Mail, MailPlus, PenLine, RotateCw, Search, Trash2, UserCheck } from "lucide-react";
import { useEffect, useState } from "react";

import {
  ActionMenu,
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  Drawer,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Panel,
  Skeleton,
  Tabs,
  Textarea,
} from "@/components/kit";
import { staffInvitations, type StaffInvitation, type StaffInvitationFilter, type StaffRoles } from "@/lib/admin/api";
import { ago, day } from "@/lib/admin/format";
import { useAction, useStaffInvitations } from "@/lib/admin/hooks";
import { errorMessage } from "@/lib/admin/http";
import { INVITE_MESSAGE_MAX, invitationState, roleNames, sameRoles, sortRoles } from "@/lib/admin/team";

import { RoleBadges, RolePicker } from "./team-shared";

const FILTERS: { id: StaffInvitationFilter; label: string }[] = [
  { id: "OPEN", label: "Open" },
  { id: "EXPIRED", label: "Expired" },
  { id: "ACCEPTED", label: "Joined" },
  { id: "DECLINED", label: "Declined" },
  { id: "REVOKED", label: "Withdrawn" },
  { id: "ALL", label: "All" },
];

/**
 * Invitations: the open ones to chase (resend, change roles, withdraw) and the history of who
 * joined, declined or was withdrawn. The filter and search live in the URL with the rest of the tab.
 */
export function InvitationsPanel({
  roles,
  status,
  search,
  onStatus,
  onSearch,
  onInvite,
  onOpenMember,
}: {
  roles: StaffRoles | undefined;
  status: StaffInvitationFilter;
  search: string;
  onStatus: (next: StaffInvitationFilter) => void;
  onSearch: (next: string) => void;
  onInvite: () => void;
  onOpenMember: (userId: string) => void;
}) {
  const [term, setTerm] = useState(search);
  useEffect(() => setTerm(search), [search]);
  useEffect(() => {
    if (term === search) return;
    const timer = window.setTimeout(() => onSearch(term.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [term, search, onSearch]);

  const list = useStaffInvitations({ status, search: search || undefined });
  const [editing, setEditing] = useState<StaffInvitation | null>(null);
  const [withdrawing, setWithdrawing] = useState<StaffInvitation | null>(null);
  const catalog = roles?.roles ?? [];
  const canManage = Boolean(roles?.canManage);

  const resend = useAction((id: string) => staffInvitations.resend(id), {
    invalidate: ["staff"],
    success: (data) => `A fresh link is on its way to ${data.email}`,
  });
  const revoke = useAction((id: string) => staffInvitations.revoke(id), {
    invalidate: ["staff"],
    success: (data) => `Invitation to ${data.email} withdrawn`,
    onSuccess: () => setWithdrawing(null),
  });

  const rows = list.data ?? [];

  return (
    <Panel className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-line px-4 py-3 md:flex-row md:items-center md:justify-between">
        <Tabs value={status} onChange={onStatus} items={FILTERS} />
        <div className="md:w-72">
          <Input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Search by email"
            left={<Search size={14} />}
            aria-label="Search invitations"
          />
        </div>
      </div>

      {list.isError ? (
        <div className="p-4">
          <ErrorState message={errorMessage(list.error)} onRetry={() => void list.refetch()} />
        </div>
      ) : list.isLoading ? (
        <div className="space-y-3 p-4">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : !rows.length ? (
        <EmptyState
          icon={Mail}
          title={status === "OPEN" ? "No open invitations" : "Nothing here"}
          description={
            status === "OPEN"
              ? "Everyone you've invited has answered. Invite someone new to grow the team."
              : "No invitations match this filter."
          }
          action={
            canManage && status === "OPEN" ? (
              <Button icon={MailPlus} onClick={onInvite}>
                Invite people
              </Button>
            ) : null
          }
        />
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((invitation) => {
            const state = invitationState(invitation);
            const open = invitation.status === "PENDING";
            const lockedForMe = !canManage || (invitation.roles.includes("SUPER_ADMIN") && !roles?.isOwner);
            return (
              <li key={invitation.id} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar name={invitation.accountName || invitation.email} size={36} />
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-bold text-ink">{invitation.email}</span>
                      {invitation.accountExists ? (
                        <Badge tone="info">
                          <UserCheck size={11} />
                          {invitation.accountName ? `Account: ${invitation.accountName}` : "Has an account"}
                        </Badge>
                      ) : null}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-ink-muted">
                      Invited by {invitation.invitedBy.name || "an admin"} {ago(invitation.createdAt)}
                      {invitation.sendCount > 1
                        ? ` · sent ${invitation.sendCount}×, last ${ago(invitation.lastSentAt)}`
                        : ""}
                      {invitation.revokedBy ? ` · withdrawn by ${invitation.revokedBy.name}` : ""}
                    </p>
                    {invitation.declineReason ? (
                      <p className="mt-1 text-xs italic text-ink-muted">“{invitation.declineReason}”</p>
                    ) : null}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  <RoleBadges roles={invitation.roles} catalog={catalog} max={2} />
                  <span className="flex flex-col items-end">
                    <Badge tone={state.tone} dot>
                      {state.label}
                    </Badge>
                    <span className="mt-0.5 hidden text-[10px] text-ink-faint sm:block">{state.detail}</span>
                  </span>
                  {invitation.status === "ACCEPTED" && invitation.acceptedBy ? (
                    <Button size="sm" variant="ghost" onClick={() => onOpenMember(invitation.acceptedBy!)}>
                      View
                    </Button>
                  ) : null}
                  {open && !lockedForMe ? (
                    <>
                      <Button
                        size="sm"
                        variant={state.label === "Expired" ? "primary" : "outline"}
                        icon={RotateCw}
                        loading={resend.isPending && resend.variables === invitation.id}
                        onClick={() => resend.mutate(invitation.id)}
                      >
                        Resend
                      </Button>
                      <ActionMenu
                        iconOnly
                        title={`More for ${invitation.email}`}
                        sections={[
                          {
                            id: "manage",
                            items: [
                              {
                                id: "edit",
                                label: "Change roles or note",
                                icon: PenLine,
                                onSelect: () => setEditing(invitation),
                              },
                              {
                                id: "withdraw",
                                label: "Withdraw invitation",
                                icon: Trash2,
                                tone: "danger",
                                onSelect: () => setWithdrawing(invitation),
                              },
                            ],
                          },
                        ]}
                      />
                    </>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <EditInvitationDrawer invitation={editing} roles={roles} onClose={() => setEditing(null)} />
      <ConfirmDialog
        open={Boolean(withdrawing)}
        onClose={() => setWithdrawing(null)}
        onConfirm={() => withdrawing && revoke.mutate(withdrawing.id)}
        loading={revoke.isPending}
        tone="danger"
        title={`Withdraw the invitation to ${withdrawing?.email ?? ""}?`}
        description="The link in their email stops working straight away. You can invite them again later."
        confirmLabel="Withdraw"
      />
    </Panel>
  );
}

function EditInvitationDrawer({
  invitation,
  roles,
  onClose,
}: {
  invitation: StaffInvitation | null;
  roles: StaffRoles | undefined;
  onClose: () => void;
}) {
  const [picked, setPicked] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  useEffect(() => {
    setPicked(sortRoles(invitation?.roles ?? []));
    setMessage(invitation?.message ?? "");
  }, [invitation]);
  const catalog = roles?.roles ?? [];

  const save = useAction(
    (body: { roles?: string[]; message?: string }) => staffInvitations.update(invitation!.id, body),
    { invalidate: ["staff"], success: "Invitation updated", onSuccess: onClose },
  );
  const rolesChanged = invitation ? !sameRoles(picked, invitation.roles) : false;
  const messageChanged = invitation ? message.trim() !== (invitation.message ?? "") : false;

  return (
    <Drawer
      open={Boolean(invitation)}
      onClose={onClose}
      title="Change invitation"
      subtitle={invitation ? `${invitation.email} · sent ${day(invitation.lastSentAt)}` : undefined}
      footer={
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-ink-muted">The same link keeps working and grants the new roles.</p>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button
              loading={save.isPending}
              disabled={!picked.length || (!rolesChanged && !messageChanged)}
              onClick={() =>
                save.mutate({
                  ...(rolesChanged ? { roles: picked } : {}),
                  ...(messageChanged ? { message: message.trim() } : {}),
                })
              }
            >
              Save
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        <div>
          <p className="mb-2 text-sm font-bold text-ink">Roles</p>
          <RolePicker catalog={catalog} value={picked} onChange={setPicked} compact />
          {picked.length ? (
            <p className="mt-2 text-xs text-ink-muted">They&apos;ll join as {roleNames(picked, catalog)}.</p>
          ) : null}
        </div>
        <Field label="Note" hint={`${message.length}/${INVITE_MESSAGE_MAX}`}>
          <Textarea
            value={message}
            maxLength={INVITE_MESSAGE_MAX}
            rows={3}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="Shown on the invite page"
          />
        </Field>
      </div>
    </Drawer>
  );
}
