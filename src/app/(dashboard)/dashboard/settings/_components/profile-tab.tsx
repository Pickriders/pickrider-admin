"use client";

import { Camera, Mail, Pencil, Phone } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import {
  Avatar,
  Badge,
  Button,
  CodeInput,
  Drawer,
  ErrorState,
  Field,
  Input,
  KeyValue,
  Panel,
  PanelHeader,
  Skeleton,
} from "@/components/kit";
import { me, type AdminOwnProfile, type ContactChangeStarted, type ContactKind } from "@/lib/admin/api";
import { day, fullName, when } from "@/lib/admin/format";
import { useAction, useMe, useOwnProfile } from "@/lib/admin/hooks";
import { errorMessage } from "@/lib/admin/http";
import { formatEmail } from "@/lib/admin/person";

import { CONTACT_COPY, contactError, displayPhone, nameError } from "./profile-contact";

/**
 * Settings, Profile tab: who the signed-in admin is. The photo and name save here straight away.
 * Email and phone change in two steps: the current password sends a code to the new one, and the
 * code makes the change (so a typo can't lock anyone out of their account).
 */
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

export function roleLabel(role: string) {
  return role
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function ProfileTab() {
  const profile = useMe();
  const user = profile.data;
  const name = fullName(user);
  const loading = profile.isLoading && !user;

  if (profile.error && !user) {
    return (
      <ErrorState
        message={errorMessage(profile.error, "Could not load your profile.")}
        onRetry={() => void profile.refetch()}
      />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
      <Panel className="lg:col-span-3">
        <PanelHeader title="Your details" subtitle="From your admin record" />
        <div className="space-y-6 p-5 pt-4">
          <PhotoBlock name={name} photo={user?.photo} loading={loading} />
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-9 w-full" />
              ))}
            </div>
          ) : (
            <OwnDetails status={user?.status} />
          )}
        </div>
      </Panel>

      <Panel className="lg:col-span-2">
        <PanelHeader title="Access" subtitle="What this account can do" />
        <div className="space-y-5 p-5 pt-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">Roles</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {loading ? (
                <Skeleton className="h-5 w-32" />
              ) : user?.roles?.length ? (
                user.roles.map((role) => (
                  <Badge key={role} tone="brand">
                    {roleLabel(role)}
                  </Badge>
                ))
              ) : (
                <span className="text-sm text-ink-faint">No roles assigned</span>
              )}
            </div>
          </div>
          {loading ? (
            <Skeleton className="h-16 w-full" />
          ) : (
            <KeyValue
              columns={1}
              items={[
                { label: "Last sign in", value: user?.lastLoginDate ? when(user.lastLoginDate) : undefined },
                { label: "Member since", value: user?.createdAt ? day(user.createdAt) : undefined },
              ]}
            />
          )}
        </div>
      </Panel>
    </div>
  );
}

function PhotoBlock({ name, photo, loading }: { name: string; photo?: string; loading: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const upload = useAction((body: { photo: string }) => me.updatePhoto(body), {
    success: "Profile photo updated.",
    invalidate: ["me"],
    onSuccess: () => setPreview(null),
  });

  const onPick = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Pick an image file.");
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      toast.error("Keep the photo under 2 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const data = typeof reader.result === "string" ? reader.result : null;
      if (!data) return;
      setPreview(data);
      upload.mutate({ photo: data });
    };
    reader.onerror = () => toast.error("Could not read that file.");
    reader.readAsDataURL(file);
  };

  return (
    <div className="flex items-center gap-4">
      <div className="relative shrink-0">
        {loading ? (
          <Skeleton className="h-20 w-20 rounded-full" />
        ) : (
          <Avatar src={preview ?? photo} name={name} size={80} />
        )}
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={upload.isPending || loading}
          aria-label="Change photo"
          className="absolute -bottom-1 -right-1 grid h-8 w-8 place-items-center rounded-full border-2 border-card bg-brand text-brand-ink shadow-sm transition-transform hover:scale-105 disabled:opacity-60"
        >
          <Camera size={14} />
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => onPick(e.target.files?.[0])}
        />
      </div>
      <div className="min-w-0">
        <div className="truncate text-lg font-black tracking-tight text-ink">
          {loading ? <Skeleton className="h-6 w-32" /> : name || "Admin"}
        </div>
        <Button
          variant="outline"
          size="sm"
          icon={Camera}
          loading={upload.isPending}
          onClick={() => inputRef.current?.click()}
          disabled={loading}
          className="mt-2"
        >
          {photo ? "Change photo" : "Upload photo"}
        </Button>
        <p className="mt-1.5 text-[11px] text-ink-faint">JPG or PNG, up to 2 MB.</p>
      </div>
    </div>
  );
}

/** Name (edited in place), then email and phone, each with its own two-step change. */
function OwnDetails({ status }: { status?: string }) {
  const own = useOwnProfile();
  const profile = own.data;
  const [changing, setChanging] = useState<ContactKind | null>(null);

  if (own.error && !profile) {
    return (
      <ErrorState
        message={errorMessage(own.error, "Could not load your details.")}
        onRetry={() => void own.refetch()}
      />
    );
  }
  if (!profile) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-full" />
        ))}
      </div>
    );
  }
  return (
    <div className="space-y-5">
      <NameForm profile={profile} />
      <div className="divide-y divide-line rounded-xl border border-line">
        <ContactRow
          kind="email"
          value={formatEmail(profile.email)}
          verified={profile.emailVerified}
          pending={profile.pendingEmail}
          onChange={() => setChanging("email")}
        />
        <ContactRow
          kind="phone"
          value={displayPhone(profile.phone)}
          verified={profile.phoneVerified}
          pending={profile.pendingPhone ? displayPhone(profile.pendingPhone) : null}
          onChange={() => setChanging("phone")}
        />
      </div>
      {status ? (
        <div className="flex items-center gap-2 text-xs text-ink-muted">
          Account status
          <Badge tone={status === "ACTIVE" ? "success" : "danger"}>{roleLabel(status)}</Badge>
        </div>
      ) : null}
      <ContactChangeDrawer kind={changing} profile={profile} onClose={() => setChanging(null)} />
    </div>
  );
}

function NameForm({ profile }: { profile: AdminOwnProfile }) {
  const [first, setFirst] = useState(profile.firstname);
  const [last, setLast] = useState(profile.lastname);
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    setFirst(profile.firstname);
    setLast(profile.lastname);
  }, [profile.firstname, profile.lastname]);

  const save = useAction((body: { firstname: string; lastname: string }) => me.updateName(body), {
    success: "Name saved.",
    invalidate: ["me"],
    onSuccess: () => setTouched(false),
  });
  const firstError = nameError(first, "first");
  const lastError = nameError(last, "last");
  const changed = first.trim() !== profile.firstname || last.trim() !== profile.lastname;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (firstError || lastError || !changed) return;
    save.mutate({ firstname: first.trim(), lastname: last.trim() });
  };
  return (
    <form onSubmit={submit} className="space-y-3" aria-label="Your name">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="First name" error={touched ? firstError : null}>
          <Input value={first} onChange={(e) => setFirst(e.target.value)} autoComplete="given-name" maxLength={50} />
        </Field>
        <Field label="Last name" error={touched ? lastError : null}>
          <Input value={last} onChange={(e) => setLast(e.target.value)} autoComplete="family-name" maxLength={50} />
        </Field>
      </div>
      {changed ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" size="sm" loading={save.isPending}>
            Save name
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setFirst(profile.firstname);
              setLast(profile.lastname);
              setTouched(false);
            }}
          >
            Undo
          </Button>
        </div>
      ) : null}
    </form>
  );
}

function ContactRow({
  kind,
  value,
  verified,
  pending,
  onChange,
}: {
  kind: ContactKind;
  value: string;
  verified: boolean;
  pending: string | null;
  onChange: () => void;
}) {
  const copy = CONTACT_COPY[kind];
  const Icon = kind === "email" ? Mail : Phone;
  return (
    <div className="flex flex-wrap items-center gap-3 px-4 py-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-surface text-ink-muted">
        <Icon size={16} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">{copy.label}</p>
        <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
          <span className="truncate">{value || "Not set"}</span>
          {value && verified ? <Badge tone="success">Verified</Badge> : null}
        </p>
        {pending ? (
          <p className="mt-1 text-xs text-warning">
            Waiting for the code sent to <span className="font-semibold">{pending}</span>
          </p>
        ) : null}
      </div>
      <Button size="sm" variant="outline" icon={Pencil} onClick={onChange}>
        {pending ? "Enter code" : "Change"}
      </Button>
    </div>
  );
}

/**
 * The two steps of an email or phone change. Opening it while a change is already waiting goes
 * straight to the code. The password is kept only while the drawer is open, to send a new code.
 */
function ContactChangeDrawer({
  kind,
  profile,
  onClose,
}: {
  kind: ContactKind | null;
  profile: AdminOwnProfile;
  onClose: () => void;
}) {
  const copy = kind ? CONTACT_COPY[kind] : null;
  const pending = kind === "email" ? profile.pendingEmail : kind === "phone" ? profile.pendingPhone : null;
  const current = kind === "email" ? profile.email : profile.phone;
  const [step, setStep] = useState<"details" | "code">("details");
  const [value, setValue] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState<ContactChangeStarted | null>(null);
  const [touched, setTouched] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [sentAt, setSentAt] = useState(0);

  // Fresh each time it opens: straight to the code when a change is already waiting.
  useEffect(() => {
    if (!kind) return;
    setStep(pending ? "code" : "details");
    setValue("");
    setPassword("");
    setCode("");
    setSent(null);
    setTouched(false);
    setSentAt(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  // The resend countdown.
  useEffect(() => {
    if (!kind || !sentAt) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [kind, sentAt]);

  const start = useAction(
    (vars: { kind: ContactKind; value: string; password: string }) =>
      me.startContactChange(vars.kind, { value: vars.value, password: vars.password }),
    {
      invalidate: [["me", "profile"]],
      onSuccess: (data) => {
        setSent(data);
        setSentAt(Date.now());
        setNow(Date.now());
        setCode("");
        setStep("code");
      },
    },
  );
  const confirm = useAction(
    (vars: { kind: ContactKind; code: string }) => me.confirmContactChange(vars.kind, vars.code),
    {
      success: () => (kind ? CONTACT_COPY[kind].changed : "Saved."),
      invalidate: ["me"],
      onSuccess: () => onClose(),
    },
  );
  const cancel = useAction((k: ContactKind) => me.cancelContactChange(k), {
    success: "Change cancelled.",
    invalidate: [["me", "profile"]],
    onSuccess: () => onClose(),
  });

  if (!kind || !copy) return null;

  const error = contactError(kind, value, current);
  const sendCode = (event?: FormEvent) => {
    event?.preventDefault();
    setTouched(true);
    if (error || !password) return;
    start.mutate({ kind, value: value.trim(), password });
  };
  const target = sent?.pending ?? pending ?? "";
  const shownTarget = kind === "phone" ? displayPhone(target) : target;
  const codeLength = sent?.codeLength ?? 6;
  const waitS = sent && sentAt ? Math.max(0, Math.ceil(sentAt / 1000 + sent.resendAfterS - now / 1000)) : 0;
  const canResend = Boolean(value && password);

  return (
    <Drawer
      open
      onClose={onClose}
      width="sm"
      title={copy.title}
      subtitle={step === "details" ? "We send a code to the new one. Nothing changes until you enter it." : undefined}
    >
      {step === "details" ? (
        <form onSubmit={sendCode} className="space-y-4" aria-label={copy.title}>
          <Field label={copy.field} error={touched ? error : null}>
            <Input
              autoFocus
              type={kind === "email" ? "email" : "tel"}
              inputMode={kind === "email" ? "email" : "tel"}
              autoComplete={kind === "email" ? "email" : "tel"}
              placeholder={copy.placeholder}
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          </Field>
          <Field
            label="Your current password"
            hint="To make sure it's you."
            error={touched && !password ? "Enter your password." : null}
          >
            <Input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          <Button type="submit" className="w-full" loading={start.isPending}>
            Send code
          </Button>
        </form>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-ink-muted">
            {copy.sentTo} <span className="font-semibold text-ink">{shownTarget}</span>. Enter it below.
          </p>
          <CodeInput
            label="Verification code"
            length={codeLength}
            value={code}
            onChange={setCode}
            autoFocus
            disabled={confirm.isPending}
            onComplete={(full) => confirm.mutate({ kind, code: full })}
          />
          <Button
            className="w-full"
            loading={confirm.isPending}
            disabled={code.length < codeLength}
            onClick={() => confirm.mutate({ kind, code })}
          >
            Confirm
          </Button>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            {canResend ? (
              <button
                type="button"
                className="font-semibold text-brand-dark disabled:text-ink-faint"
                disabled={waitS > 0 || start.isPending}
                onClick={() => sendCode()}
              >
                {waitS > 0 ? `Send a new code in ${waitS}s` : "Send a new code"}
              </button>
            ) : (
              <button type="button" className="font-semibold text-brand-dark" onClick={() => setStep("details")}>
                Send a new code
              </button>
            )}
            <button
              type="button"
              className="font-semibold text-ink-muted hover:text-danger"
              disabled={cancel.isPending}
              onClick={() => (pending ? cancel.mutate(kind) : setStep("details"))}
            >
              {pending ? "Cancel this change" : `Use a different ${kind === "email" ? "email" : "number"}`}
            </button>
          </div>
        </div>
      )}
    </Drawer>
  );
}
