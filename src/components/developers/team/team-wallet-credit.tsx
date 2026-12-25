"use client";

import { HandCoins } from "lucide-react";
import { useEffect, useState } from "react";

import { Button, ConfirmDialog, Drawer, Field, Input, Textarea } from "@/components/kit";
import type { DeveloperDetail } from "@/lib/admin/api";
import { naira as nairaWhole } from "@/lib/admin/format";
import { useCreditDeveloperWallet } from "@/lib/admin/hooks";
import { useCan } from "@/lib/admin/use-can";
import { baseUnitToSubUnit } from "@/utils";

/** Kobo as naira with kobo shown: a confirmation must show the exact amount, not a rounded one. */
const naira = (kobo: number) => nairaWhole(kobo, 2);

/** The most one credit can add, in kobo (₦10,000,000): the backend refuses more. */
export const MAX_CREDIT_KOBO = 1_000_000_000;
export const REASON_MIN = 5;
export const REASON_MAX = 500;

/** Naira typed by staff → whole kobo; 0 when it isn't a positive number. */
export const nairaToKobo = (value: string) => {
  const kobo = Math.round(baseUnitToSubUnit(value.trim()));
  return Number.isFinite(kobo) && kobo > 0 ? kobo : 0;
};

/** What's wrong with the form, or null when it can be sent. */
export function creditProblem(kobo: number, reason: string): string | null {
  if (kobo <= 0) return "Enter an amount in naira.";
  if (kobo > MAX_CREDIT_KOBO) return `At most ${naira(MAX_CREDIT_KOBO)} per credit.`;
  const length = reason.trim().length;
  if (length < REASON_MIN) return `Give a reason of at least ${REASON_MIN} characters.`;
  if (length > REASON_MAX) return `Keep the reason under ${REASON_MAX} characters.`;
  return null;
}

/**
 * Staff credit to the team's live wallet: how Pickriders pays a business back after a dispute it settled in the
 * business's favour (the delivery fee and the package's value). A form in a drawer, then a confirmation.
 */
export function CreditWalletAction({ team }: { team: DeveloperDetail }) {
  const { can } = useCan();
  const [open, setOpen] = useState(false);
  if (!can("developer.creditWallet") || !team.live.wallet) return null;
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <HandCoins size={15} aria-hidden /> Credit wallet
      </Button>
      <CreditWalletDrawer team={team} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

export function CreditWalletDrawer({
  team,
  open,
  onClose,
}: {
  team: DeveloperDetail;
  open: boolean;
  onClose: () => void;
}) {
  const [amount, setAmount] = useState("");
  const [orderId, setOrderId] = useState("");
  const [reason, setReason] = useState("");
  const [confirming, setConfirming] = useState(false);
  useEffect(() => {
    if (open) {
      setAmount("");
      setOrderId("");
      setReason("");
      setConfirming(false);
    }
  }, [open]);

  const kobo = nairaToKobo(amount);
  const problem = creditProblem(kobo, reason);
  const wallet = team.live.wallet;
  const order = orderId.trim();
  const action = useCreditDeveloperWallet(team.id, () => {
    setConfirming(false);
    onClose();
  });

  return (
    <>
      <Drawer
        open={open}
        onClose={onClose}
        width="sm"
        title="Credit live wallet"
        subtitle="For a refund Pickriders owes the business, such as the delivery fee and package value after a dispute. The platform wallet pays it, and the business sees it in its wallet history."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button disabled={Boolean(problem)} onClick={() => setConfirming(true)}>
              {kobo > 0 ? `Review credit of ${naira(kobo)}` : "Review credit"}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-line bg-surface px-4 py-3 text-sm">
            <p className="text-xs font-semibold text-ink-muted">Available in the live wallet</p>
            <p className="mt-0.5 text-lg font-black tracking-tight text-ink">
              {wallet ? naira(wallet.available) : "No live wallet"}
            </p>
            {wallet && kobo > 0 ? (
              <p className="mt-0.5 text-xs text-ink-faint">After this credit: {naira(wallet.available + kobo)}</p>
            ) : null}
          </div>
          <Field label="Amount (naira)" hint="For example 2500. At most ₦10,000,000.">
            <Input
              type="number"
              min={0}
              step="0.01"
              inputMode="decimal"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
          <Field
            label="Order (optional)"
            hint="Its order number (PR-1042) or id. It must be one of this team's live orders."
          >
            <Input value={orderId} onChange={(e) => setOrderId(e.target.value)} placeholder="PR-1042" maxLength={64} />
          </Field>
          <Field
            label="Reason"
            hint={`Required, ${REASON_MIN}–${REASON_MAX} characters. The business sees it in the transaction description.`}
          >
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={REASON_MAX}
              placeholder="Rider damaged the package: delivery fee and package value"
            />
          </Field>
          {kobo > 0 && problem ? <p className="text-xs text-danger">{problem}</p> : null}
        </div>
      </Drawer>

      <ConfirmDialog
        open={open && confirming}
        onClose={() => setConfirming(false)}
        loading={action.isPending}
        title={`Credit ${naira(kobo)} to ${team.name}'s live wallet`}
        description={
          order
            ? `For order ${order}. The platform wallet pays it and the business is told at once. This can't be undone from here.`
            : "The platform wallet pays it and the business is told at once. This can't be undone from here."
        }
        confirmLabel={`Credit ${naira(kobo)}`}
        onConfirm={() => action.mutate({ amount: kobo, reason: reason.trim(), ...(order ? { orderId: order } : {}) })}
      >
        <p className="rounded-lg bg-surface px-3 py-2 text-xs text-ink">&ldquo;{reason.trim()}&rdquo;</p>
      </ConfirmDialog>
    </>
  );
}
