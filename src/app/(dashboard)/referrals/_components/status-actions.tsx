"use client";

import { Ban, Pause, Play } from "lucide-react";
import { useState } from "react";

import { Button, ConfirmDialog } from "@/components/kit";
import { referrals, type ReferralProgram } from "@/lib/admin/api";
import { useAction } from "@/lib/admin/hooks";
import { AUDIENCE_LABEL, ReferralProgramStatus, nextStatuses, type ProgramStatusChange } from "@/lib/admin/referrals";

const COPY: Record<
  ProgramStatusChange,
  {
    button: string;
    icon: typeof Play;
    variant: "success" | "outline" | "danger";
    title: string;
    description: string;
    confirm: string;
    tone: "primary" | "warning" | "danger";
    done: string;
  }
> = {
  [ReferralProgramStatus.ACTIVE]: {
    button: "Go live",
    icon: Play,
    variant: "success",
    title: "Make this programme live?",
    description:
      "The apps start showing it straight away, and new sign-ups with a code join it. Only one programme per country and audience can be live.",
    confirm: "Go live",
    tone: "primary",
    done: "Programme is live.",
  },
  [ReferralProgramStatus.PAUSED]: {
    button: "Pause",
    icon: Pause,
    variant: "outline",
    title: "Pause this programme?",
    description:
      "The apps stop showing it and nobody new joins. People already invited can still qualify and get paid. You can make it live again later.",
    confirm: "Pause programme",
    tone: "warning",
    done: "Programme paused.",
  },
  [ReferralProgramStatus.ENDED]: {
    button: "End",
    icon: Ban,
    variant: "danger",
    title: "End this programme for good?",
    description:
      "This is final: an ended programme cannot be made live or edited again. Nobody new joins, but people already invited can still qualify and get paid.",
    confirm: "End programme",
    tone: "danger",
    done: "Programme ended.",
  },
};

/** Go live / Pause / End for one programme, each behind an in-page confirmation. */
export function StatusActions({ program }: { program: ReferralProgram }) {
  const [pending, setPending] = useState<ProgramStatusChange | null>(null);
  const change = useAction((status: ProgramStatusChange) => referrals.setStatus(program._id, status), {
    success: (_, status) => COPY[status].done,
    invalidate: ["referral-programs", ["referral-program", program._id]],
    // A 409 (another programme is live here) toasts the core's own message.
    onSuccess: () => setPending(null),
  });
  const copy = pending ? COPY[pending] : null;

  return (
    <>
      {nextStatuses(program.status).map((status) => {
        const c = COPY[status];
        return (
          <Button key={status} variant={c.variant} icon={c.icon} onClick={() => setPending(status)}>
            {c.button}
          </Button>
        );
      })}
      <ConfirmDialog
        open={Boolean(copy)}
        onClose={() => setPending(null)}
        onConfirm={() => pending && change.mutate(pending)}
        title={copy?.title ?? ""}
        description={
          copy ? `${AUDIENCE_LABEL[program.audience]} in ${program.countryCode}. ${copy.description}` : undefined
        }
        confirmLabel={copy?.confirm}
        tone={copy?.tone}
        loading={change.isPending}
      />
    </>
  );
}
