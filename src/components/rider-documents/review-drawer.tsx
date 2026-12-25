"use client";

import { Check, ExternalLink, X } from "lucide-react";
import { useEffect, useState } from "react";

import { Badge, Button, Drawer, Field, Input, KeyValue, Textarea } from "@/components/kit";
import { RiderDocumentDecision, riderDocuments, type RiderDocumentType } from "@/lib/admin/api";
import { day, when } from "@/lib/admin/format";
import { useAction } from "@/lib/admin/hooks";
import { dateInputValue } from "@/lib/admin/rider-documents";

/** What a review needs about the version waiting: the queue and a rider's page both have it. */
export type DocumentForReview = {
  riderId: string;
  riderName: string;
  type: RiderDocumentType;
  pending: { number?: string | null; files: string[]; expiresAt?: string | null; submittedAt: string };
  /** An approved version is on file; turning this one down leaves it standing. */
  renewal: boolean;
};

const REASONS = ["Photo unclear or unreadable", "Expired", "Name doesn't match the rider", "Wrong document"];

export function riderDocumentInvalidations(riderId: string) {
  return [["rider-documents"], ["rider-documents", "rider", riderId], ["user", riderId], "users"];
}

/**
 * Approve or turn down one document a rider sent. Staff can correct the expiry date and the number as
 * they read them off the photo; turning it down needs a reason, which the rider sees.
 */
export function ReviewDocumentDrawer({ doc, onClose }: { doc: DocumentForReview | null; onClose: () => void }) {
  const [mode, setMode] = useState<"review" | "reject">("review");
  const [expiresAt, setExpiresAt] = useState("");
  const [number, setNumber] = useState("");
  const [reasons, setReasons] = useState<string[]>([]);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!doc) return;
    setMode("review");
    setExpiresAt(dateInputValue(doc.pending.expiresAt));
    setNumber(doc.pending.number ?? "");
    setReasons([]);
    setNote("");
  }, [doc]);

  const review = useAction(
    (body: Parameters<typeof riderDocuments.review>[2]) => riderDocuments.review(doc!.riderId, doc!.type.key, body),
    {
      success: (_, body) =>
        body.decision === RiderDocumentDecision.APPROVE
          ? `${doc?.type.name} approved`
          : `${doc?.type.name} turned down`,
      invalidate: doc ? riderDocumentInvalidations(doc.riderId) : [],
      onSuccess: onClose,
    },
  );

  if (!doc)
    return (
      <Drawer open={false} onClose={onClose}>
        {null}
      </Drawer>
    );
  const { type, pending } = doc;
  const comment = [...reasons, note.trim()].filter(Boolean).join("; ");
  const needsDate = type.hasExpiry && !expiresAt;
  const today = new Date().toISOString().slice(0, 10);
  const expiredDate = Boolean(expiresAt) && expiresAt <= today;

  const approve = () =>
    review.mutate({
      decision: RiderDocumentDecision.APPROVE,
      ...(expiresAt && expiresAt !== dateInputValue(pending.expiresAt) && { expiresAt }),
      ...(number.trim() && number.trim() !== (pending.number ?? "") && { number: number.trim() }),
    });
  const reject = () => review.mutate({ decision: RiderDocumentDecision.REJECT, comment });

  return (
    <Drawer
      open
      onClose={onClose}
      width="lg"
      title={`${type.name}: ${doc.riderName || "Rider"}`}
      subtitle={`Sent ${when(pending.submittedAt)}${doc.renewal ? " · a renewal: the approved one stands until you decide" : ""}`}
      footer={
        mode === "review" ? (
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" icon={X} className="text-danger" onClick={() => setMode("reject")}>
              Turn down
            </Button>
            <Button icon={Check} onClick={approve} loading={review.isPending} disabled={needsDate || expiredDate}>
              Approve
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setMode("review")}>
              Back
            </Button>
            <Button variant="danger" icon={X} onClick={reject} loading={review.isPending} disabled={!comment}>
              Turn down
            </Button>
          </div>
        )
      }
    >
      <div className="space-y-5">
        <div className={pending.files.length > 1 ? "grid grid-cols-1 gap-3 sm:grid-cols-2" : ""}>
          {pending.files.map((file, index) => (
            <a
              key={file}
              href={file}
              target="_blank"
              rel="noreferrer"
              className="group relative block overflow-hidden rounded-xl border border-line bg-surface"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={file}
                alt={`${type.name}, photo ${index + 1}`}
                className="mx-auto max-h-80 w-auto object-contain"
              />
              <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-lg bg-ink/80 px-2 py-1 text-[11px] font-semibold text-card opacity-0 transition-opacity group-hover:opacity-100">
                <ExternalLink size={12} /> Open
              </span>
            </a>
          ))}
        </div>

        {mode === "review" ? (
          <>
            <KeyValue
              items={[
                ...(type.hasNumber ? [{ label: type.numberLabel, value: pending.number || null }] : []),
                ...(type.hasExpiry
                  ? [
                      {
                        label: "Expires (as the rider typed it)",
                        value: pending.expiresAt ? day(pending.expiresAt) : null,
                      },
                    ]
                  : []),
              ]}
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {type.hasNumber ? (
                <Field label={type.numberLabel} hint="Correct it if the photo says otherwise.">
                  <Input value={number} onChange={(e) => setNumber(e.target.value)} />
                </Field>
              ) : null}
              {type.hasExpiry ? (
                <Field
                  label="Expiry date"
                  hint={expiredDate ? undefined : "As printed on the document."}
                  error={
                    needsDate
                      ? "Needed to approve"
                      : expiredDate
                        ? "This date has passed: turn it down instead"
                        : undefined
                  }
                >
                  <Input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
                </Field>
              ) : null}
            </div>
            {type.instructions ? (
              <p className="rounded-xl bg-surface px-4 py-3 text-xs text-ink-muted">
                <span className="font-semibold text-ink">What riders are asked for: </span>
                {type.instructions}
              </p>
            ) : null}
          </>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-ink-muted">
              The rider is told why by push, SMS and email, and asked to send it again.
              {doc.renewal ? " The approved one stays in force." : ""}
            </p>
            <div className="flex flex-wrap gap-2">
              {REASONS.map((reason) => {
                const on = reasons.includes(reason);
                return (
                  <button
                    key={reason}
                    type="button"
                    onClick={() => setReasons((prev) => (on ? prev.filter((r) => r !== reason) : [...prev, reason]))}
                    aria-pressed={on}
                  >
                    <Badge tone={on ? "danger" : "neutral"}>{reason}</Badge>
                  </button>
                );
              })}
            </div>
            <Field label="Anything else" hint="Shown to the rider.">
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={250} />
            </Field>
          </div>
        )}
      </div>
    </Drawer>
  );
}
