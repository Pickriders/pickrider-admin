"use client";

import { Check, Lock, ShieldCheck, ShieldOff, UserRound } from "lucide-react";

import { Badge, cx } from "@/components/kit";
import type { StaffRole } from "@/lib/admin/api";
import { ROLE_TONE, roleLabel, sortRoles } from "@/lib/admin/team";

const STATUS_TONE = { ACTIVE: "success", INACTIVE: "neutral", SUSPENDED: "warning", BANNED: "danger" } as const;

export const statusLabel = (status: string) => status.charAt(0) + status.slice(1).toLowerCase();

export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge tone={STATUS_TONE[status as keyof typeof STATUS_TONE] ?? "neutral"} dot>
      {statusLabel(status)}
    </Badge>
  );
}

/** A member's or invitation's staff roles, most senior first. */
export function RoleBadges({
  roles,
  catalog,
  max,
  className,
}: {
  roles: readonly string[];
  catalog?: StaffRole[];
  /** Show this many, then "+n". */
  max?: number;
  className?: string;
}) {
  const sorted = sortRoles(roles);
  const shown = max ? sorted.slice(0, max) : sorted;
  const more = sorted.length - shown.length;
  return (
    <span className={cx("flex flex-wrap gap-1", className)}>
      {shown.map((role) => (
        <Badge key={role} tone={ROLE_TONE[role] ?? "brand"}>
          {roleLabel(role, catalog)}
        </Badge>
      ))}
      {more > 0 ? <Badge>+{more}</Badge> : null}
      {!sorted.length ? <Badge>No staff role</Badge> : null}
    </span>
  );
}

export function MfaBadge({ enabled }: { enabled: boolean }) {
  return enabled ? (
    <Badge tone="success">
      <ShieldCheck size={11} />
      Authenticator on
    </Badge>
  ) : (
    <Badge tone="warning">
      <ShieldOff size={11} />
      No authenticator
    </Badge>
  );
}

/**
 * Pick one or more staff roles. Each card says what the role opens up; a role the signed-in admin
 * can't grant is locked with the reason. The base User role is shown as always included.
 */
export function RolePicker({
  catalog,
  value,
  onChange,
  disabled,
  compact,
}: {
  catalog: StaffRole[];
  value: readonly string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
  /** One line per role (no capability list), for the narrower edit forms. */
  compact?: boolean;
}) {
  const toggle = (role: string) =>
    onChange(sortRoles(value.includes(role) ? value.filter((r) => r !== role) : [...value, role]));

  return (
    <div className="space-y-2" role="group" aria-label="Roles">
      {catalog.map((entry) => {
        const checked = value.includes(entry.role);
        // A role already held stays removable by whoever may change this person.
        const locked = !entry.grantable && !checked;
        const off = disabled || locked || (!entry.grantable && checked);
        return (
          <button
            key={entry.role}
            type="button"
            role="checkbox"
            aria-checked={checked}
            disabled={off}
            title={locked ? "Only a super admin can give this role." : undefined}
            onClick={() => toggle(entry.role)}
            className={cx(
              "flex w-full items-start gap-3 rounded-2xl border px-4 py-3 text-left transition-all",
              checked ? "border-brand bg-brand-soft/60 shadow-sm" : "border-line bg-card hover:border-line-strong",
              off && "cursor-not-allowed opacity-60",
            )}
          >
            <span
              className={cx(
                "mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border transition-colors",
                checked ? "border-brand bg-brand text-brand-ink" : "border-line-strong bg-card",
              )}
            >
              {checked ? <Check size={13} strokeWidth={3} /> : locked ? <Lock size={11} /> : null}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2">
                <span className="text-sm font-bold text-ink">{entry.name}</span>
                {locked ? <span className="text-[11px] font-semibold text-ink-faint">Super admin only</span> : null}
              </span>
              <span className="mt-0.5 block text-xs text-ink-muted">Can {entry.summary}.</span>
              {!compact && checked && entry.capabilities.length ? (
                <span className="mt-2 grid gap-1">
                  {entry.capabilities.map((line) => (
                    <span key={line} className="flex items-start gap-1.5 text-[11px] text-ink-muted">
                      <Check size={11} className="mt-0.5 shrink-0 text-brand-dark" />
                      {line}
                    </span>
                  ))}
                </span>
              ) : null}
            </span>
          </button>
        );
      })}
      <div className="flex items-center gap-3 rounded-2xl border border-dashed border-line px-4 py-2.5">
        <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-surface text-ink-faint">
          <UserRound size={12} />
        </span>
        <span className="text-xs text-ink-muted">
          <span className="font-bold text-ink">User</span> is always included. Every team member keeps a normal
          Pickriders account.
        </span>
      </div>
    </div>
  );
}
