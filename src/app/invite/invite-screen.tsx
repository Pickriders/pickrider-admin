"use client";

import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Hourglass,
  LinkIcon,
  MailX,
  PartyPopper,
  ShieldCheck,
  UserRoundCheck,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Badge, Button, Field, Input, Skeleton, Textarea, cx } from "@/components/kit/primitives";
import { AuthCard } from "@/components/layouts/AuthShell";
import type { StaffInvitationPreview } from "@/lib/admin/api";
import { apiErrorBody, apiErrorCode } from "@/lib/admin/auth-errors";
import { day } from "@/lib/admin/format";
import { errorMessage } from "@/lib/admin/http";
import { useAcceptStaffInvitation, useDeclineStaffInvitation, useStaffInvitationPreview } from "@/lib/admin/hooks";
import { MIN_PASSWORD_LENGTH, passwordStrength } from "@/lib/admin/password";
import { ROLE_TONE, capabilitiesFor } from "@/lib/admin/team";

type Dead = {
  icon: LucideIcon;
  tone: "warning" | "danger" | "success" | "neutral";
  title: string;
  body: string;
  signIn?: boolean;
};

/** Why a link can't be used, in words for the person holding it. */
export function deadInvitation(code: string | undefined): Dead {
  switch (code) {
    case "INVITATION_EXPIRED":
      return {
        icon: Hourglass,
        tone: "warning",
        title: "This invitation has expired",
        body: "Invitations last 7 days. Ask the person who invited you to send it again; the new email has a fresh link.",
      };
    case "INVITATION_ACCEPTED":
      return {
        icon: UserRoundCheck,
        tone: "success",
        title: "You've already joined",
        body: "This invitation has been accepted. Sign in to the admin console with the same email.",
        signIn: true,
      };
    case "INVITATION_DECLINED":
      return {
        icon: MailX,
        tone: "neutral",
        title: "This invitation was declined",
        body: "Changed your mind? Ask the person who invited you to send a new one.",
      };
    case "INVITATION_REVOKED":
      return {
        icon: MailX,
        tone: "neutral",
        title: "This invitation was withdrawn",
        body: "The admin who sent it has withdrawn it. If you think that's a mistake, ask them to invite you again.",
      };
    default:
      return {
        icon: LinkIcon,
        tone: "warning",
        title: "This link doesn't work",
        body: "It may be incomplete, or a newer invitation replaced it. Open the latest invitation email, or ask for a new one.",
      };
  }
}

const TONE_CHIP = {
  brand: "bg-brand-soft text-brand-dark",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  neutral: "bg-surface text-ink-muted",
} as const;

function Mark({ icon: Icon, tone }: { icon: LucideIcon; tone: keyof typeof TONE_CHIP }) {
  return (
    <span className={cx("grid h-12 w-12 place-items-center rounded-2xl", TONE_CHIP[tone])}>
      <Icon size={22} />
    </span>
  );
}

/** The API's own words: this page has no session, so the console's "your role" copy for a 403 doesn't fit. */
export const inviteError = (error: unknown) => {
  const message = apiErrorBody(error)?.message;
  return typeof message === "string" && message ? message : errorMessage(error);
};

const signInHref = (email: string, joined = false) =>
  `/auth/login?email=${encodeURIComponent(email)}${joined ? "&reason=joined" : ""}`;

export function InviteScreen() {
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const preview = useStaffInvitationPreview(token);
  const [mode, setMode] = useState<"accept" | "decline">(params.get("action") === "decline" ? "decline" : "accept");

  if (!token) return <DeadCard dead={deadInvitation(undefined)} />;
  if (preview.isLoading) {
    return (
      <AuthCard>
        <Skeleton className="h-12 w-12 rounded-2xl" />
        <Skeleton className="mt-4 h-7 w-3/4" />
        <Skeleton className="mt-3 h-4 w-full" />
        <Skeleton className="mt-6 h-24 w-full" />
        <Skeleton className="mt-6 h-11 w-full" />
      </AuthCard>
    );
  }
  if (preview.isError || !preview.data) return <DeadCard dead={deadInvitation(apiErrorCode(preview.error))} />;

  return mode === "decline" ? (
    <DeclineCard token={token} invitation={preview.data} onBack={() => setMode("accept")} />
  ) : (
    <AcceptCard token={token} invitation={preview.data} onDecline={() => setMode("decline")} />
  );
}

function DeadCard({ dead }: { dead: Dead }) {
  return (
    <AuthCard>
      <Mark icon={dead.icon} tone={dead.tone} />
      <h1 className="mt-4 text-2xl font-bold tracking-tight text-foreground">{dead.title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{dead.body}</p>
      <Link
        href="/auth/login"
        className={cx(
          "mt-6 inline-flex items-center gap-1.5 text-sm font-bold",
          dead.signIn ? "text-primary hover:underline" : "text-muted-foreground hover:text-foreground",
        )}
      >
        Go to sign in <ArrowRight size={14} />
      </Link>
    </AuthCard>
  );
}

/** Who invited them, as what, and what that lets them do. */
function InvitationSummary({ invitation }: { invitation: StaffInvitationPreview }) {
  const capabilities = capabilitiesFor(
    invitation.roles.map((r) => r.role),
    invitation.roles,
  );
  return (
    <div className="mt-6 space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {invitation.roles.map((role) => (
          <Badge key={role.role} tone={ROLE_TONE[role.role] ?? "brand"}>
            {role.name}
          </Badge>
        ))}
      </div>
      {invitation.message ? (
        <blockquote className="rounded-2xl border-l-4 border-primary bg-surface px-4 py-3 text-sm text-foreground">
          “{invitation.message}”
          <span className="mt-1 block text-xs font-semibold text-muted-foreground">{invitation.invitedByName}</span>
        </blockquote>
      ) : null}
      {capabilities.length ? (
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">You&apos;ll be able to</p>
          <ul className="mt-2 space-y-1.5">
            {capabilities.map((line) => (
              <li key={line} className="flex items-start gap-2 text-sm text-foreground">
                <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-success" />
                {line}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Clock size={12} /> This invitation expires on {day(invitation.expiresAt)} and works once.
      </p>
    </div>
  );
}

function PasswordInput({
  value,
  onChange,
  error,
  label,
  autoFocus,
}: {
  value: string;
  onChange: (next: string) => void;
  error?: string;
  label: string;
  autoFocus?: boolean;
}) {
  const [shown, setShown] = useState(false);
  const strength = passwordStrength(value);
  return (
    <Field
      label={label}
      error={error}
      hint={
        strength
          ? { weak: "Too short", ok: "Good. Longer with a symbol is stronger.", strong: "Strong password" }[strength]
          : `At least ${MIN_PASSWORD_LENGTH} characters.`
      }
    >
      <span className="relative block">
        <Input
          type={shown ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete="new-password"
          autoFocus={autoFocus}
          className="pr-10"
        />
        <button
          type="button"
          onClick={() => setShown((s) => !s)}
          aria-label={shown ? "Hide password" : "Show password"}
          className="absolute inset-y-0 right-2 grid w-8 place-items-center text-ink-faint hover:text-ink"
        >
          {shown ? <EyeOff size={15} /> : <Eye size={15} />}
        </button>
      </span>
      {strength ? (
        <span className="mt-1.5 grid grid-cols-3 gap-1" aria-hidden>
          {["weak", "ok", "strong"].map((level, i) => (
            <span
              key={level}
              className={cx(
                "h-1 rounded-full",
                i <= ["weak", "ok", "strong"].indexOf(strength)
                  ? strength === "weak"
                    ? "bg-danger"
                    : strength === "ok"
                      ? "bg-warning"
                      : "bg-success"
                  : "bg-line",
              )}
            />
          ))}
        </span>
      ) : null}
    </Field>
  );
}

function AcceptCard({
  token,
  invitation,
  onDecline,
}: {
  token: string;
  invitation: StaffInvitationPreview;
  onDecline: () => void;
}) {
  const accept = useAcceptStaffInvitation(token);
  const [form, setForm] = useState({ firstname: "", lastname: "", phone: "", password: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof typeof form, string>>>({});
  const set = (key: keyof typeof form) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };
  const newAccount = !invitation.accountExists;
  const needsPassword = newAccount || invitation.needsPassword;

  if (accept.isSuccess) {
    return (
      <AuthCard>
        <Mark icon={PartyPopper} tone="success" />
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-foreground">You&apos;re on the team</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {accept.data.accountCreated ? "Your account is ready. " : "Your Pickriders account now has team access. "}
          Sign in with <strong className="text-foreground">{accept.data.email}</strong>; you&apos;ll set up an
          authenticator app the first time to keep the console safe.
        </p>
        <Link
          href={signInHref(accept.data.email, true)}
          className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground shadow-sm transition-all hover:brightness-95"
        >
          Sign in to the console <ArrowRight size={16} />
        </Link>
      </AuthCard>
    );
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found: typeof errors = {};
    if (newAccount) {
      if (form.firstname.trim().length < 2) found.firstname = "Enter your first name.";
      if (form.lastname.trim().length < 2) found.lastname = "Enter your last name.";
    }
    if (needsPassword && form.password.length < MIN_PASSWORD_LENGTH) {
      found.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
    }
    setErrors(found);
    if (Object.keys(found).length) return;
    accept.mutate(
      newAccount
        ? {
            firstname: form.firstname.trim(),
            lastname: form.lastname.trim(),
            password: form.password,
            phone: form.phone.trim() || undefined,
          }
        : needsPassword
          ? { password: form.password }
          : {},
      {
        onError: (error) => {
          const param = apiErrorBody(error)?.param as keyof typeof form | undefined;
          if (param && param in form) setErrors({ [param]: inviteError(error) });
        },
      },
    );
  };
  const fieldError = accept.isError && !Object.values(errors).some(Boolean) ? inviteError(accept.error) : null;

  return (
    <AuthCard>
      <Mark icon={ShieldCheck} tone="brand" />
      <h1 className="mt-4 text-2xl font-bold tracking-tight text-foreground">
        {invitation.firstname ? `${invitation.firstname}, join` : "Join"} the Pickriders team
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        <strong className="text-foreground">{invitation.invitedByName}</strong> invited{" "}
        <strong className="text-foreground">{invitation.email}</strong> to the admin console as{" "}
        <strong className="text-foreground">{invitation.roleNames}</strong>.
      </p>

      <InvitationSummary invitation={invitation} />

      <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
        {invitation.accountExists ? (
          <div className="flex items-start gap-3 rounded-2xl border bg-surface px-4 py-3">
            <UserRoundCheck size={18} className="mt-0.5 shrink-0 text-success" />
            <p className="text-sm text-foreground">
              {invitation.needsPassword
                ? "You have a Pickriders account (signed up with Google). Set a password to sign in to the console with."
                : "You already have a Pickriders account, so there's nothing to fill in. It keeps everything it has."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="First name" error={errors.firstname}>
              <Input
                value={form.firstname}
                onChange={(e) => set("firstname")(e.target.value)}
                autoComplete="given-name"
                autoFocus
              />
            </Field>
            <Field label="Last name" error={errors.lastname}>
              <Input
                value={form.lastname}
                onChange={(e) => set("lastname")(e.target.value)}
                autoComplete="family-name"
              />
            </Field>
            <Field label="Phone (optional)" error={errors.phone} className="sm:col-span-2">
              <Input
                type="tel"
                value={form.phone}
                onChange={(e) => set("phone")(e.target.value)}
                autoComplete="tel"
                placeholder="0803 123 4567"
              />
            </Field>
          </div>
        )}
        {needsPassword ? (
          <PasswordInput
            label={newAccount ? "Create a password" : "Set a password"}
            value={form.password}
            onChange={set("password")}
            error={errors.password}
            autoFocus={!newAccount}
          />
        ) : null}

        {fieldError ? (
          <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm font-semibold text-danger" role="alert">
            {fieldError}
          </p>
        ) : null}

        <Button type="submit" size="lg" fullWidth loading={accept.isPending} icon={CheckCircle2}>
          {invitation.accountExists && !invitation.needsPassword ? "Accept and join" : "Create account and join"}
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          Not for you?{" "}
          <button type="button" onClick={onDecline} className="font-bold text-foreground hover:underline">
            Decline the invitation
          </button>
        </p>
      </form>
    </AuthCard>
  );
}

function DeclineCard({
  token,
  invitation,
  onBack,
}: {
  token: string;
  invitation: StaffInvitationPreview;
  onBack: () => void;
}) {
  const decline = useDeclineStaffInvitation(token);
  const [reason, setReason] = useState("");

  if (decline.isSuccess) {
    return (
      <AuthCard>
        <Mark icon={MailX} tone="neutral" />
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-foreground">Invitation declined</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {invitation.invitedByName} will see it on the team page. The link no longer works; if you change your mind,
          ask them to invite you again.
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard>
      <Mark icon={MailX} tone="warning" />
      <h1 className="mt-4 text-2xl font-bold tracking-tight text-foreground">Decline this invitation?</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {invitation.invitedByName} invited {invitation.email} to the Pickriders admin console as {invitation.roleNames}.
        Declining closes the invitation for good.
      </p>
      <div className="mt-6 space-y-4">
        <Field label="Anything to tell them? (optional)" hint="They'll see this on the team page.">
          <Textarea value={reason} maxLength={300} rows={3} onChange={(e) => setReason(e.target.value)} />
        </Field>
        {decline.isError ? (
          <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm font-semibold text-danger" role="alert">
            {inviteError(decline.error)}
          </p>
        ) : null}
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" size="lg" onClick={onBack}>
            Back
          </Button>
          <Button
            variant="danger"
            size="lg"
            loading={decline.isPending}
            onClick={() => decline.mutate(reason.trim() || undefined)}
          >
            Decline
          </Button>
        </div>
      </div>
    </AuthCard>
  );
}
