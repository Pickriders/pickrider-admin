"use client";

import { AlertCircle, CheckCircle2, MailPlus, Send, Sparkles, X } from "lucide-react";
import { useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";

import { Badge, Button, Drawer, Field, Textarea, UserPicker, cx } from "@/components/kit";
import { staffInvitations, type StaffInvitationSkipped, type StaffRoles } from "@/lib/admin/api";
import { formatEmail, fullName } from "@/lib/admin/format";
import { useAction } from "@/lib/admin/hooks";
import {
  INVITE_BATCH_LIMIT,
  INVITE_MESSAGE_MAX,
  SKIP_REASON,
  capabilitiesFor,
  isEmail,
  parseEmails,
  roleNames,
} from "@/lib/admin/team";

import { RolePicker } from "./team-shared";

type Recipient = { email: string; name?: string };
type Result = { invited: string[]; skipped: StaffInvitationSkipped[] };

/**
 * Invite people to the team: type or paste any number of addresses (or find an existing
 * Pickriders account), pick one or more roles, add a note. Existing accounts join with one click
 * from the email; new people set up an account. Addresses that can't be invited come back with
 * the reason, and a shortcut to what to do instead.
 */
export function InviteDrawer({
  open,
  onClose,
  roles,
  onOpenMember,
  onShowInvitations,
}: {
  open: boolean;
  onClose: () => void;
  roles: StaffRoles | undefined;
  onOpenMember: (userId: string) => void;
  onShowInvitations: () => void;
}) {
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [draft, setDraft] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const catalog = useMemo(() => roles?.roles ?? [], [roles]);

  const reset = () => {
    setRecipients([]);
    setDraft("");
    setPicked([]);
    setMessage("");
    setError(null);
    setResult(null);
  };
  const close = () => {
    reset();
    onClose();
  };

  const send = useAction(
    (body: { emails: string[]; roles: string[]; message?: string }) => staffInvitations.create(body),
    {
      invalidate: ["staff"],
      success: (data) =>
        data.invited.length
          ? `${data.invited.length} invitation${data.invited.length === 1 ? "" : "s"} sent`
          : "Nobody new to invite",
      onSuccess: (data) => {
        if (!data.skipped.length) return close();
        setResult({ invited: data.invited.map((i) => i.email), skipped: data.skipped });
      },
    },
  );

  /** Adds what was typed or pasted; anything that isn't an address stays in the box to fix. */
  const commit = (text: string) => {
    const { emails, invalid } = parseEmails(text);
    setRecipients((current) => {
      const have = new Set(current.map((r) => r.email));
      return [...current, ...emails.filter((email) => !have.has(email)).map((email) => ({ email }))];
    });
    setDraft(invalid.join(", "));
    setError(
      invalid.length ? `${invalid.join(", ")} ${invalid.length === 1 ? "isn't" : "aren't"} an email address.` : null,
    );
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (["Enter", ",", ";", " ", "Tab"].includes(event.key) && draft.trim()) {
      event.preventDefault();
      commit(draft);
    } else if (event.key === "Backspace" && !draft && recipients.length) {
      setRecipients((current) => current.slice(0, -1));
    }
  };
  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const text = event.clipboardData.getData("text");
    if (/[\s,;<]/.test(text)) {
      event.preventDefault();
      commit(`${draft} ${text}`);
    }
  };

  const pending = draft.trim() && isEmail(draft) ? [draft.trim().toLowerCase()] : [];
  const emails = [...new Set([...recipients.map((r) => r.email), ...pending])];
  const tooMany = emails.length > INVITE_BATCH_LIMIT;
  const capabilities = capabilitiesFor(picked, catalog);

  const submit = () => {
    if (draft.trim() && !isEmail(draft)) return commit(draft);
    if (!emails.length) return setError("Add at least one email address.");
    if (tooMany) return setError(`Invite up to ${INVITE_BATCH_LIMIT} people at a time.`);
    if (!picked.length) return setError("Pick at least one role.");
    setError(null);
    send.mutate({ emails, roles: picked, message: message.trim() || undefined });
  };

  return (
    <Drawer
      open={open}
      onClose={close}
      width="lg"
      title={result ? "Invitations sent" : "Invite people to the team"}
      subtitle={
        result
          ? undefined
          : "Anyone with an email can join. Existing Pickriders accounts accept with one click, no password."
      }
      footer={
        result ? (
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={reset}>
              Invite more
            </Button>
            <Button onClick={close}>Done</Button>
          </div>
        ) : (
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-ink-muted">
              {emails.length && picked.length
                ? `${emails.length} ${emails.length === 1 ? "person" : "people"} as ${roleNames(picked, catalog)}`
                : "Links work once and expire in 7 days."}
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={close}>
                Cancel
              </Button>
              <Button
                icon={Send}
                onClick={submit}
                loading={send.isPending}
                disabled={!emails.length || !picked.length || tooMany}
              >
                {emails.length > 1 ? `Send ${emails.length} invitations` : "Send invitation"}
              </Button>
            </div>
          </div>
        )
      }
    >
      {result ? (
        <InviteResult
          result={result}
          onOpenMember={(id) => {
            close();
            onOpenMember(id);
          }}
          onShowInvitations={() => {
            close();
            onShowInvitations();
          }}
        />
      ) : (
        <div className="space-y-6">
          <section className="space-y-3">
            <SectionTitle
              step={1}
              title="Who"
              hint="Type or paste addresses, or find someone who already has an account."
            />
            <div
              onClick={() => inputRef.current?.focus()}
              className={cx(
                "flex min-h-[3rem] cursor-text flex-wrap items-center gap-1.5 rounded-xl border bg-card px-2 py-1.5 transition-colors",
                "focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/25",
                tooMany ? "border-danger" : "border-line",
              )}
            >
              {recipients.map((recipient) => (
                <span
                  key={recipient.email}
                  className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-brand-soft py-1 pl-2.5 pr-1 text-xs font-semibold text-brand-dark"
                >
                  <span className="truncate">
                    {recipient.name ? `${recipient.name} · ` : ""}
                    {recipient.email}
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove ${recipient.email}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      setRecipients((current) => current.filter((r) => r.email !== recipient.email));
                    }}
                    className="grid h-5 w-5 place-items-center rounded-md hover:bg-brand/20"
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
              <input
                ref={inputRef}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={onKeyDown}
                onPaste={onPaste}
                onBlur={() => draft.trim() && commit(draft)}
                placeholder={recipients.length ? "Add another" : "name@company.com, another@gmail.com"}
                aria-label="Email addresses"
                type="text"
                autoComplete="off"
                className="h-8 min-w-[12rem] flex-1 bg-transparent px-1 text-sm text-ink outline-none placeholder:text-ink-faint"
              />
            </div>
            <p className={cx("text-xs", tooMany ? "font-semibold text-danger" : "text-ink-faint")}>
              {tooMany
                ? `That's ${emails.length}. Invite up to ${INVITE_BATCH_LIMIT} at a time.`
                : "Separate addresses with commas, spaces or new lines. Paste a whole list at once."}
            </p>
            <UserPicker
              value={null}
              label="Or find an existing Pickriders account"
              hint="Customers, couriers or developers join with the account they already have."
              onChange={(user) => {
                if (!user?.email) return;
                const email = formatEmail(user.email).toLowerCase();
                setRecipients((current) =>
                  current.some((r) => r.email === email) ? current : [...current, { email, name: fullName(user) }],
                );
              }}
            />
          </section>

          <section className="space-y-3">
            <SectionTitle
              step={2}
              title="Roles"
              hint="Pick as many as they need. Access is the sum of the roles; you can change it any time."
            />
            {catalog.length ? (
              <RolePicker catalog={catalog} value={picked} onChange={setPicked} />
            ) : (
              <div className="space-y-2">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-16 animate-pulse rounded-2xl bg-line" />
                ))}
              </div>
            )}
          </section>

          {capabilities.length ? (
            <section className="rounded-2xl border border-line bg-surface px-4 py-3">
              <p className="flex items-center gap-1.5 text-xs font-bold text-ink">
                <Sparkles size={13} className="text-brand-dark" /> They&apos;ll be able to
              </p>
              <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                {capabilities.map((line) => (
                  <li key={line} className="flex items-start gap-1.5 text-xs text-ink-muted">
                    <CheckCircle2 size={12} className="mt-0.5 shrink-0 text-success" />
                    {line}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="space-y-3">
            <SectionTitle step={3} title="A note (optional)" hint="Shown in the email and on the invite page." />
            <Field hint={`${message.length}/${INVITE_MESSAGE_MAX}`}>
              <Textarea
                value={message}
                maxLength={INVITE_MESSAGE_MAX}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="Welcome aboard! Start with the Orders page, and ping me with questions."
                rows={3}
              />
            </Field>
          </section>

          {error ? (
            <p className="flex items-center gap-1.5 text-xs font-semibold text-danger" role="alert">
              <AlertCircle size={13} />
              {error}
            </p>
          ) : null}
        </div>
      )}
    </Drawer>
  );
}

function SectionTitle({ step, title, hint }: { step: number; title: string; hint: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ink text-[11px] font-black text-card">
        {step}
      </span>
      <div>
        <p className="text-sm font-bold text-ink">{title}</p>
        <p className="text-xs text-ink-muted">{hint}</p>
      </div>
    </div>
  );
}

/** Who got an invitation, and who didn't with what to do about it. */
export function InviteResult({
  result,
  onOpenMember,
  onShowInvitations,
}: {
  result: Result;
  onOpenMember: (userId: string) => void;
  onShowInvitations: () => void;
}) {
  return (
    <div className="space-y-5">
      {result.invited.length ? (
        <div className="rounded-2xl border border-success/30 bg-success-soft px-4 py-3">
          <p className="flex items-center gap-1.5 text-sm font-bold text-success">
            <MailPlus size={15} /> {result.invited.length} invitation{result.invited.length === 1 ? "" : "s"} on the way
          </p>
          <p className="mt-1 text-xs text-ink-muted">{result.invited.join(", ")}</p>
        </div>
      ) : null}
      <div>
        <p className="text-sm font-bold text-ink">
          {result.skipped.length} {result.skipped.length === 1 ? "address was" : "addresses were"} skipped
        </p>
        <ul className="mt-2 divide-y divide-line rounded-2xl border border-line">
          {result.skipped.map((skip) => (
            <li key={skip.email} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-ink">{skip.email}</span>
                <span className="block text-xs text-ink-muted">{skip.message}</span>
              </span>
              <Badge tone="warning">{SKIP_REASON[skip.reason] ?? skip.reason}</Badge>
              {skip.reason === "ALREADY_STAFF" && skip.userId ? (
                <Button size="sm" variant="outline" onClick={() => onOpenMember(skip.userId!)}>
                  Open member
                </Button>
              ) : skip.reason === "INVITATION_PENDING" ? (
                <Button size="sm" variant="outline" onClick={onShowInvitations}>
                  See invitation
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
