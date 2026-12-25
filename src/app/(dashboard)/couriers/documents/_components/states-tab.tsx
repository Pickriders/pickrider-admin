"use client";

import { MapPin, ShieldAlert } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Panel,
  PanelHeader,
  Select,
  Skeleton,
  cx,
} from "@/components/kit";
import { asArray, riderDocuments, type StateRiderDocuments } from "@/lib/admin/api";
import { day } from "@/lib/admin/format";
import { useAction, useCountries, useRiderDocumentTypes, useStateRiderDocuments, useStates } from "@/lib/admin/hooks";
import { errorMessage } from "@/lib/admin/http";
import { parseReminderDays, reminderDaysLabel } from "@/lib/admin/rider-documents";
import { useTableState } from "@/lib/admin/url-state";
import { useCan } from "@/lib/admin/use-can";

const whole = (text: string, max: number) => {
  const n = Number(text);
  return text.trim() !== "" && Number.isInteger(n) && n >= 0 && n <= max ? n : null;
};

function StateEditor({ stateId, rules }: { stateId: string; rules: StateRiderDocuments }) {
  const { can } = useCan();
  const canWrite = can("riderDocument.configure");
  const types = useRiderDocumentTypes();
  const current = useMemo(() => rules.requirements.map((r) => r.type.key), [rules]);
  const [selected, setSelected] = useState<string[]>(current);
  const [reminders, setReminders] = useState("");
  const [expiryGrace, setExpiryGrace] = useState("");
  const [newGrace, setNewGrace] = useState("");
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    setSelected(current);
    setReminders(rules.reminderDays.join(", "));
    setExpiryGrace(String(rules.expiryGraceDays));
    setNewGrace(String(rules.newRequirementGraceDays));
  }, [rules, current]);

  const parsed = parseReminderDays(reminders);
  const expiryDays = whole(expiryGrace, 90);
  const newDays = whole(newGrace, 180);
  const added = selected.filter((key) => !current.includes(key));
  const removed = current.filter((key) => !selected.includes(key));
  const changed =
    added.length > 0 ||
    removed.length > 0 ||
    ("days" in parsed && parsed.days.join() !== rules.reminderDays.join()) ||
    expiryDays !== rules.expiryGraceDays ||
    newDays !== rules.newRequirementGraceDays;
  const valid = "days" in parsed && expiryDays !== null && newDays !== null;

  const save = useAction(
    () =>
      riderDocuments.setStateRules(stateId, {
        // Keep the order staff see: what was required first, then what was added.
        typeKeys: [...current.filter((k) => selected.includes(k)), ...added],
        reminderDays: "days" in parsed ? parsed.days : undefined,
        expiryGraceDays: expiryDays ?? undefined,
        newRequirementGraceDays: newDays ?? undefined,
      }),
    {
      success: `${rules.stateName}'s documents saved`,
      invalidate: [["rider-documents"]],
      onSuccess: () => setConfirming(false),
    },
  );

  const typeName = (key: string) => types.data?.find((t) => t.key === key)?.name ?? key;
  const since = new Map(rules.requirements.map((r) => [r.type.key, r.since]));
  const choices = (types.data ?? []).filter((t) => t.active || current.includes(t.key));

  return (
    <Panel>
      <PanelHeader
        title={rules.stateName}
        subtitle="What riders here must hold, and when they're reminded and paused"
      />
      <div className="space-y-5 px-6 pb-5 pt-4">
        <div>
          <p className="mb-2 text-xs font-semibold text-ink-muted">Required documents</p>
          {types.isLoading ? (
            <Skeleton className="h-20 w-full" />
          ) : !choices.length ? (
            <p className="text-sm text-ink-muted">No document types yet: add them in the Document types tab.</p>
          ) : (
            <ul className="space-y-2">
              {choices.map((type) => {
                const on = selected.includes(type.key);
                return (
                  <li key={type.key}>
                    <label
                      className={cx(
                        "flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 transition-colors",
                        on ? "border-brand bg-brand-soft/40" : "border-line",
                        !canWrite && "cursor-default",
                      )}
                    >
                      <input
                        type="checkbox"
                        className="mt-1"
                        checked={on}
                        disabled={!canWrite}
                        onChange={() =>
                          setSelected((prev) => (on ? prev.filter((k) => k !== type.key) : [...prev, type.key]))
                        }
                      />
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
                          {type.name}
                          {!type.active ? <Badge>Switched off</Badge> : null}
                          {added.includes(type.key) ? <Badge tone="warning">New</Badge> : null}
                        </span>
                        <span className="block text-xs text-ink-muted">
                          {since.get(type.key)
                            ? `Required since ${day(since.get(type.key)!)}`
                            : type.hasExpiry
                              ? "Expires"
                              : "Never expires"}
                        </span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field
            label="Remind riders (days before)"
            hint={"days" in parsed ? reminderDaysLabel(parsed.days) : undefined}
            error={"error" in parsed ? parsed.error : undefined}
          >
            <Input
              value={reminders}
              disabled={!canWrite}
              onChange={(e) => setReminders(e.target.value)}
              placeholder="30, 7, 1"
            />
          </Field>
          <Field
            label="Pause after expiry (days)"
            hint="0 pauses the day it expires."
            error={expiryDays === null ? "A whole number from 0 to 90" : undefined}
          >
            <Input
              inputMode="numeric"
              value={expiryGrace}
              disabled={!canWrite}
              onChange={(e) => setExpiryGrace(e.target.value)}
            />
          </Field>
          <Field
            label="Time to send a new one (days)"
            hint="When a document is newly required, or has no expiry date."
            error={newDays === null ? "A whole number from 0 to 180" : undefined}
          >
            <Input
              inputMode="numeric"
              value={newGrace}
              disabled={!canWrite}
              onChange={(e) => setNewGrace(e.target.value)}
            />
          </Field>
        </div>

        {canWrite ? (
          <div className="flex justify-end">
            <Button
              disabled={!changed || !valid}
              loading={save.isPending && !confirming}
              onClick={() => (added.length ? setConfirming(true) : save.mutate(undefined))}
            >
              Save
            </Button>
          </div>
        ) : (
          <p className="text-xs text-ink-faint">Only admins can change what a state requires.</p>
        )}
      </div>

      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() => save.mutate(undefined)}
        tone="warning"
        icon={ShieldAlert}
        loading={save.isPending}
        title={`Require ${added.map(typeName).join(" and ")} in ${rules.stateName}?`}
        description={`Every rider in ${rules.stateName} has ${newDays ?? rules.newRequirementGraceDays} days from now to send it. With rider document reminders and pausing on (Settings, Features), riders who haven't are reminded first, then paused from dispatch until it's approved.`}
        confirmLabel="Require it"
      />
    </Panel>
  );
}

/** Each state's required documents and timings: pick a country, then a state. */
export function StatesTab() {
  const table = useTableState();
  const countryId = table.state.filters.country;
  const stateId = table.state.filters.state;
  const countries = useCountries();
  const countryList = asArray(countries.data);
  const states = useStates(countryId);
  const stateList = asArray(states.data);
  const rules = useStateRiderDocuments(stateId ?? "");

  useEffect(() => {
    if (!countryId && countryList.length) table.update({ country: countryList[0]._id }, { resetPage: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countryId, countryList.length]);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[18rem_1fr]">
      <Panel>
        <PanelHeader title="States" subtitle="Each sets its own documents" />
        <div className="space-y-3 px-4 pb-4 pt-3">
          <Select
            value={countryId ?? ""}
            onChange={(e) => table.update({ country: e.target.value, state: undefined }, { resetPage: false })}
            aria-label="Country"
          >
            {countryList.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </Select>
          {states.isLoading ? (
            <Skeleton className="h-40 w-full" />
          ) : (
            <ul className="space-y-1">
              {stateList.map((s) => (
                <li key={s._id}>
                  <button
                    type="button"
                    onClick={() => table.update({ state: s._id }, { resetPage: false })}
                    className={cx(
                      "w-full rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors",
                      s._id === stateId ? "bg-ink text-card" : "text-ink hover:bg-surface",
                    )}
                  >
                    {s.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Panel>
      {!stateId ? (
        <Panel>
          <EmptyState icon={MapPin} title="Pick a state" description="Choose the documents its riders must hold." />
        </Panel>
      ) : rules.isLoading ? (
        <Skeleton className="h-96 w-full" />
      ) : rules.isError || !rules.data ? (
        <ErrorState
          message={errorMessage(rules.error, "Could not load this state's documents.")}
          onRetry={() => void rules.refetch()}
        />
      ) : (
        <StateEditor stateId={stateId} rules={rules.data} />
      )}
    </div>
  );
}
