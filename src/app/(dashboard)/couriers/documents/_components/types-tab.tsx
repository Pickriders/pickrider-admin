"use client";

import { FileText, Pencil, Plus } from "lucide-react";
import { useEffect, useState } from "react";

import {
  Badge,
  Button,
  Drawer,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Panel,
  PanelHeader,
  Select,
  Skeleton,
  Switch,
  Textarea,
} from "@/components/kit";
import { riderDocuments, type RiderDocumentType } from "@/lib/admin/api";
import { useAction, useRiderDocumentTypes } from "@/lib/admin/hooks";
import { errorMessage } from "@/lib/admin/http";
import { documentKeyFromName } from "@/lib/admin/rider-documents";
import { useCan } from "@/lib/admin/use-can";

type Form = {
  name: string;
  key: string;
  instructions: string;
  hasNumber: boolean;
  numberLabel: string;
  hasExpiry: boolean;
  photos: number;
  active: boolean;
};

const EMPTY: Form = {
  name: "",
  key: "",
  instructions: "",
  hasNumber: false,
  numberLabel: "Number",
  hasExpiry: true,
  photos: 1,
  active: true,
};

function features(type: RiderDocumentType) {
  return [
    type.photos === 2 ? "Front and back" : "One photo",
    type.hasNumber ? type.numberLabel : null,
    type.hasExpiry ? "Expires" : "Never expires",
  ]
    .filter(Boolean)
    .join(" · ");
}

function TypeDrawer({
  editing,
  open,
  onClose,
}: {
  editing: RiderDocumentType | null;
  open: boolean;
  onClose: () => void;
}) {
  const [form, setForm] = useState<Form>(EMPTY);
  const [keyTouched, setKeyTouched] = useState(false);
  useEffect(() => {
    if (!open) return;
    setKeyTouched(false);
    setForm(editing ? { ...editing, instructions: editing.instructions ?? "" } : EMPTY);
  }, [open, editing]);
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  const save = useAction(
    () => {
      const body = {
        name: form.name.trim(),
        instructions: form.instructions.trim(),
        hasNumber: form.hasNumber,
        numberLabel: form.numberLabel.trim() || "Number",
        hasExpiry: form.hasExpiry,
        photos: form.photos,
      };
      return editing
        ? riderDocuments.updateType(editing.key, { ...body, active: form.active })
        : riderDocuments.createType({ ...body, key: form.key });
    },
    {
      success: editing ? "Document type saved" : "Document type added",
      invalidate: [["rider-documents"]],
      onSuccess: onClose,
    },
  );
  const keyOk = /^[a-z0-9]+(-[a-z0-9]+)*$/.test(form.key);
  const valid = form.name.trim().length >= 2 && (editing || keyOk);

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={editing ? `Edit ${editing.name}` : "Add a document type"}
      subtitle={editing ? `Key ${editing.key} · never changes` : "Then require it in the states that need it."}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => save.mutate(undefined)} loading={save.isPending} disabled={!valid}>
            {editing ? "Save" : "Add"}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label="Name" hint="As riders see it, e.g. LASDRI card.">
          <Input
            value={form.name}
            maxLength={80}
            onChange={(e) => {
              const name = e.target.value;
              setForm((f) => ({ ...f, name, key: editing || keyTouched ? f.key : documentKeyFromName(name) }));
            }}
          />
        </Field>
        {!editing ? (
          <Field
            label="Key"
            hint="Lower-case letters, digits and dashes. It can't be changed later."
            error={form.key && !keyOk ? "Lower-case letters, digits and dashes only" : undefined}
          >
            <Input
              value={form.key}
              maxLength={40}
              onChange={(e) => {
                setKeyTouched(true);
                set("key", e.target.value);
              }}
            />
          </Field>
        ) : null}
        <Field label="What to upload" hint="Shown to riders above the camera.">
          <Textarea value={form.instructions} maxLength={500} onChange={(e) => set("instructions", e.target.value)} />
        </Field>
        <Field label="Photos">
          <Select value={String(form.photos)} onChange={(e) => set("photos", Number(e.target.value))}>
            <option value="1">One photo</option>
            <option value="2">Two: front and back</option>
          </Select>
        </Field>
        <div className="flex items-center justify-between gap-4 rounded-xl border border-line px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-ink">It expires</p>
            <p className="text-xs text-ink-muted">
              Riders give the expiry date; they&apos;re reminded and paused by it.
            </p>
          </div>
          <Switch checked={form.hasExpiry} onChange={(v) => set("hasExpiry", v)} ariaLabel="It expires" />
        </div>
        <div className="space-y-3 rounded-xl border border-line px-4 py-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-ink">It has a number</p>
              <p className="text-xs text-ink-muted">Riders type it in, and staff can correct it.</p>
            </div>
            <Switch checked={form.hasNumber} onChange={(v) => set("hasNumber", v)} ariaLabel="It has a number" />
          </div>
          {form.hasNumber ? (
            <Field label="What the number is called">
              <Input value={form.numberLabel} maxLength={40} onChange={(e) => set("numberLabel", e.target.value)} />
            </Field>
          ) : null}
        </div>
        {editing ? (
          <div className="flex items-center justify-between gap-4 rounded-xl border border-line px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-ink">In use</p>
              <p className="text-xs text-ink-muted">
                Switched off, no state can newly require it. States that already do keep it.
              </p>
            </div>
            <Switch checked={form.active} onChange={(v) => set("active", v)} ariaLabel="In use" />
          </div>
        ) : null}
      </div>
    </Drawer>
  );
}

/** The catalog: every document type a state can require. */
export function TypesTab() {
  const { can } = useCan();
  const canWrite = can("riderDocument.configure");
  const query = useRiderDocumentTypes();
  const [drawer, setDrawer] = useState<{ editing: RiderDocumentType | null } | null>(null);

  return (
    <Panel>
      <PanelHeader
        title="Document types"
        subtitle="Define a document once, then pick it for each state that needs it"
        action={
          canWrite ? (
            <Button size="sm" variant="outline" icon={Plus} onClick={() => setDrawer({ editing: null })}>
              Add
            </Button>
          ) : null
        }
      />
      <div className="px-6 pb-4 pt-3">
        {query.isLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : query.isError ? (
          <ErrorState
            message={errorMessage(query.error, "Could not load the document types.")}
            onRetry={() => void query.refetch()}
          />
        ) : !query.data?.length ? (
          <EmptyState icon={FileText} title="No document types" description="Add the first one." />
        ) : (
          <ul className="divide-y divide-line">
            {query.data.map((type) => (
              <li key={type.key} className="flex items-start justify-between gap-4 py-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-ink">{type.name}</span>
                    {!type.active ? <Badge>Switched off</Badge> : null}
                    <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink-muted">
                      {type.key}
                    </code>
                  </div>
                  <p className="mt-0.5 text-xs text-ink-muted">{features(type)}</p>
                  {type.instructions ? (
                    <p className="mt-1 max-w-2xl text-sm text-ink-muted">{type.instructions}</p>
                  ) : null}
                </div>
                {canWrite ? (
                  <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setDrawer({ editing: type })}>
                    Edit
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
      <TypeDrawer editing={drawer?.editing ?? null} open={drawer !== null} onClose={() => setDrawer(null)} />
    </Panel>
  );
}
