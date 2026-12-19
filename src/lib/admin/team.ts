import type { Tone } from "@/components/kit";

import { day } from "./format";
import { ROLE_LABEL } from "./roles";

/**
 * The console team's rules as the UI needs them: parsing pasted addresses, role picks, what an
 * invitation's state reads as, activity sentences and who may do what to whom. The core is the
 * real guard (src/staff/staff-policy.ts in backend-api); this only shapes what is offered.
 */

/** Staff roles, most senior first (STAFF_ROLE_ORDER on the core). */
export const STAFF_ROLE_ORDER = [
  "SUPER_ADMIN",
  "ADMIN",
  "PLATFORM_ADMIN",
  "PLATFORM_MANAGER",
  "PLATFORM_OPERATION",
  "PLATFORM_FINANCE",
] as const;

/** Every staff account also holds this; the API adds it. */
export const BASE_ROLE = "USER";

/** Most addresses one invite may carry (STAFF_INVITATION_BATCH_LIMIT on the core). */
export const INVITE_BATCH_LIMIT = 20;
export const INVITE_MESSAGE_MAX = 500;

const EMAIL = /^[^\s@,;<>()]+@[^\s@,;<>()]+\.[^\s@,;<>()]{2,}$/;

export const isEmail = (value: string) => EMAIL.test(value.trim());

/**
 * Addresses from whatever was pasted: commas, semicolons, spaces or new lines between them, and
 * "Name <address>" as mail apps copy them. Lowercased and deduplicated, in the order given.
 */
export function parseEmails(text: string): { emails: string[]; invalid: string[] } {
  const emails: string[] = [];
  const invalid: string[] = [];
  const withoutNames = text.replace(/[^<>,;\n]*<([^<>]+)>/g, " $1 ");
  for (const raw of withoutNames.split(/[\s,;]+/)) {
    const token = raw.trim().replace(/^["'(<]+|["')>.]+$/g, "");
    if (!token) continue;
    const email = token.toLowerCase();
    if (!isEmail(email)) {
      if (!invalid.includes(token)) invalid.push(token);
    } else if (!emails.includes(email)) {
      emails.push(email);
    }
  }
  return { emails, invalid };
}

/** Staff roles in `roles`, most senior first. */
export const sortRoles = (roles: readonly string[]) =>
  STAFF_ROLE_ORDER.filter((role) => roles.includes(role)) as string[];

export const toggleRole = (roles: readonly string[], role: string) =>
  sortRoles(roles.includes(role) ? roles.filter((r) => r !== role) : [...roles, role]);

export const sameRoles = (a: readonly string[], b: readonly string[]) => {
  const left = sortRoles(a);
  const right = sortRoles(b);
  return left.length === right.length && left.every((role, i) => role === right[i]);
};

export const roleLabel = (role: string, catalog?: { role: string; name: string }[]) =>
  catalog?.find((entry) => entry.role === role)?.name ?? ROLE_LABEL[role] ?? role;

/** "Operations", "Operations and Finance", "Admin, Operations and Finance". */
export function roleNames(roles: readonly string[], catalog?: { role: string; name: string }[]) {
  const names = sortRoles(roles).map((role) => roleLabel(role, catalog));
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** Everything the picked roles open up, once each, most senior role's first. */
export function capabilitiesFor(roles: readonly string[], catalog: { role: string; capabilities: string[] }[]) {
  const seen = new Set<string>();
  for (const role of sortRoles(roles)) {
    for (const line of catalog.find((entry) => entry.role === role)?.capabilities ?? []) seen.add(line);
  }
  return [...seen];
}

export const ROLE_TONE: Record<string, Tone> = {
  SUPER_ADMIN: "danger",
  ADMIN: "brand",
  PLATFORM_ADMIN: "brand",
  PLATFORM_MANAGER: "info",
  PLATFORM_OPERATION: "success",
  PLATFORM_FINANCE: "warning",
};

/** "in 6 days", "in 3 hours", "in 12 minutes"; "" once past. */
export function timeLeft(value: string | Date | null | undefined, now = Date.now()) {
  if (!value) return "";
  const ms = new Date(value).getTime() - now;
  if (Number.isNaN(ms) || ms <= 0) return "";
  const minutes = Math.ceil(ms / 60_000);
  if (minutes < 60) return `in ${minutes} minute${minutes === 1 ? "" : "s"}`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `in ${hours} hour${hours === 1 ? "" : "s"}`;
  const days = Math.round(hours / 24);
  return `in ${days} day${days === 1 ? "" : "s"}`;
}

type InvitationLike = {
  status: string;
  expired?: boolean;
  expiresAt: string;
  closedAt?: string;
};

/** What an invitation's state reads as in the list. */
export function invitationState(
  invitation: InvitationLike,
  now = Date.now(),
): { label: string; tone: Tone; detail: string } {
  switch (invitation.status) {
    case "ACCEPTED":
      return { label: "Joined", tone: "success", detail: `Accepted ${day(invitation.closedAt)}` };
    case "DECLINED":
      return { label: "Declined", tone: "danger", detail: `Declined ${day(invitation.closedAt)}` };
    case "REVOKED":
      return { label: "Withdrawn", tone: "neutral", detail: `Withdrawn ${day(invitation.closedAt)}` };
    default: {
      const left = timeLeft(invitation.expiresAt, now);
      if (invitation.expired || !left) return { label: "Expired", tone: "warning", detail: "Resend for a fresh link" };
      return { label: "Pending", tone: "info", detail: `Expires ${left}` };
    }
  }
}

/** Plain-language copy for the reasons the core gives for skipping an address. */
export const SKIP_REASON: Record<string, string> = {
  ALREADY_STAFF: "Already on the team",
  INVITATION_PENDING: "Already invited",
  ACCOUNT_SUSPENDED: "Account suspended",
  INVALID_EMAIL: "Not a valid email",
};

// ── Activity ─────────────────────────────────────────────────────────────────

type ActivityLike = {
  action: string;
  event?: string;
  direction: "BY" | "TO";
  actor?: { name?: string };
  requestMethod?: string;
  requestUrl?: string;
  target?: { label?: string };
  after?: Record<string, unknown>;
};

const listed = (value: unknown) => (Array.isArray(value) ? roleNames(value as string[]) : "");

/** One line per activity row: what happened, and who did it when it was done to the member. */
export function activitySentence(row: ActivityLike): string {
  const by = row.actor?.name ? ` by ${row.actor.name}` : "";
  const after = row.after ?? {};
  switch (row.event) {
    case "staff.roles_changed":
      return row.direction === "TO"
        ? `Roles changed to ${listed(after.roles) || "new roles"}${by}`
        : `Changed ${row.target?.label ?? "a member"}'s roles to ${listed(after.roles)}`;
    case "staff.status_changed": {
      const status = String(after.status ?? "").toLowerCase();
      return row.direction === "TO"
        ? `Account ${status === "active" ? "reactivated" : status}${by}`
        : `Set ${row.target?.label ?? "a member"} to ${status}`;
    }
    case "staff.signed_out":
      return row.direction === "TO"
        ? `Signed out everywhere${by}`
        : `Signed ${row.target?.label ?? "a member"} out everywhere`;
    case "staff.mfa_reset":
      return row.direction === "TO"
        ? `Authenticator reset${by}`
        : `Reset ${row.target?.label ?? "a member"}'s authenticator`;
    case "staff.removed":
      return row.direction === "TO"
        ? `Removed from the team${by}`
        : `Removed ${row.target?.label ?? "a member"} from the team`;
    case "staff.invitation_accepted":
      return `Joined the team as ${listed(after.roles) || "staff"}`;
    case "staff.invited":
      return `Invited ${row.target?.label ?? "someone"}${after.roles ? ` as ${listed(after.roles)}` : ""}`;
    case "staff.invitation_resent":
      return `Resent the invitation to ${row.target?.label ?? "someone"}`;
    case "staff.invitation_revoked":
      return `Withdrew the invitation to ${row.target?.label ?? "someone"}`;
    case "staff.invitation_updated":
      return `Changed the invitation to ${row.target?.label ?? "someone"}`;
    case "admin.login":
      return "Signed in";
    case "admin.login_failed":
      return "Failed sign-in";
    case "admin.mfa_enabled":
      return "Set up an authenticator";
    case "admin.mfa_disabled":
      return "Turned off their authenticator";
    case "admin.session_revoked":
      return "Signed a session out";
    case "admin.step_up_verified":
      return "Confirmed with an authenticator code";
    case "admin.name_changed":
      return after.firstname
        ? `Changed their name to ${String(after.firstname)} ${String(after.lastname ?? "")}`.trim()
        : "Changed their name";
    case "admin.email_changed":
      return after.email ? `Changed their email to ${String(after.email)}` : "Changed their email";
    case "admin.phone_changed":
      return "Changed their phone number";
    default:
      break;
  }
  if (row.action && !/^Made a request/i.test(row.action) && !row.action.includes(".")) return row.action;
  const path = (row.requestUrl ?? "").split("?")[0].replace(/^\/api\/v\d+/, "");
  return path ? `${row.requestMethod ?? ""} ${path}`.trim() : row.action;
}

// ── Who may do what ──────────────────────────────────────────────────────────

export type TeamViewer = { canManage: boolean; isOwner: boolean };
export type MemberRules = {
  /** Change roles, suspend, sign out, remove. */
  manage: boolean;
  resetMfa: boolean;
  /** Why the actions are off, when they are. */
  reason?: string;
};

/** The core's guard rails: nobody changes their own access; only a super admin touches one. */
export function memberRules(member: { roles: readonly string[]; isSelf?: boolean }, viewer: TeamViewer): MemberRules {
  if (!viewer.canManage) return { manage: false, resetMfa: false, reason: "Only admins can change the team." };
  if (member.isSelf) {
    return {
      manage: false,
      resetMfa: false,
      reason: "This is you. Another admin has to change your access; your own security is in Settings, Security.",
    };
  }
  if (member.roles.includes("SUPER_ADMIN") && !viewer.isOwner) {
    return { manage: false, resetMfa: false, reason: "Only a super admin can change a super admin." };
  }
  return { manage: true, resetMfa: viewer.isOwner };
}
