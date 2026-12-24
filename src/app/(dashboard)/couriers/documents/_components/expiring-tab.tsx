"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { CalendarClock } from "lucide-react";
import { useMemo } from "react";

import { Badge, DataTable, type ColumnMeta, type FilterSpec } from "@/components/kit";
import { phoneLabel } from "@/components/users/user-actions";
import type { RiderDocumentExpiringItem } from "@/lib/admin/api";
import { day } from "@/lib/admin/format";
import { useExpiringRiderDocuments, useRiderDocumentTypes } from "@/lib/admin/hooks";
import { errorMessage } from "@/lib/admin/http";
import { useTableState } from "@/lib/admin/url-state";

type Row = RiderDocumentExpiringItem & Record<string, unknown>;

const DAY_MS = 24 * 60 * 60 * 1000;

const COLUMNS: ColumnDef<Row, unknown>[] = [
  {
    id: "rider",
    header: "Rider",
    cell: ({ row }) => (
      <div className="min-w-0">
        <p className="truncate font-semibold text-ink">{row.original.riderName || "Unnamed"}</p>
        <p className="truncate text-xs text-ink-muted">
          {[phoneLabel(row.original.riderPhone ?? undefined), row.original.stateName].filter(Boolean).join(" · ")}
        </p>
      </div>
    ),
    meta: {
      skeleton: "profile",
      csv: { key: "rider", label: "Rider", value: (r) => (r as Row).riderName },
    } satisfies ColumnMeta,
  },
  {
    id: "document",
    header: "Document",
    cell: ({ row }) => <span className="font-semibold text-ink">{row.original.type.name}</span>,
    meta: { csv: { key: "document", label: "Document", value: (r) => (r as Row).type.name } } satisfies ColumnMeta,
  },
  {
    id: "expires",
    header: "Expires",
    cell: ({ row }) => {
      const r = row.original;
      const daysLeft = Math.ceil((new Date(r.expiresAt).getTime() - Date.now()) / DAY_MS);
      return (
        <span className="flex flex-wrap items-center gap-2">
          <span className="tabular-nums">{day(r.expiresAt)}</span>
          {r.expired ? (
            <Badge tone="danger">Expired</Badge>
          ) : (
            <Badge tone={daysLeft <= 7 ? "warning" : "neutral"}>
              {daysLeft <= 1 ? "Tomorrow" : `In ${daysLeft} days`}
            </Badge>
          )}
        </span>
      );
    },
    meta: { csv: { key: "expiresAt", label: "Expires", value: (r) => (r as Row).expiresAt } } satisfies ColumnMeta,
  },
  {
    id: "renewal",
    header: "Renewal",
    cell: ({ row }) =>
      row.original.renewalPending ? (
        <Badge tone="info">Waiting for review</Badge>
      ) : (
        <span className="text-ink-faint">Not sent</span>
      ),
    meta: { hideBelow: "md" } satisfies ColumnMeta,
  },
];

const WINDOWS = [7, 30, 60, 90].map((days) => ({ value: String(days), label: `Within ${days} days` }));

/** Approved documents running out (and those already expired), soonest first. */
export function ExpiringTab() {
  const table = useTableState();
  const expiring = useExpiringRiderDocuments({ days: 30, ...table.query });
  const types = useRiderDocumentTypes();
  const filters = useMemo<FilterSpec[]>(
    () => [
      { key: "days", label: "Expiring", options: WINDOWS },
      { key: "typeKey", label: "Document", options: (types.data ?? []).map((t) => ({ value: t.key, label: t.name })) },
    ],
    [types.data],
  );
  return (
    <DataTable
      columns={COLUMNS}
      data={expiring.data}
      loading={expiring.isLoading}
      error={expiring.error ? errorMessage(expiring.error, "Could not load expiring documents.") : null}
      onRetry={() => void expiring.refetch()}
      filters={filters}
      searchable={false}
      dateFilter={false}
      csvName="expiring-rider-documents"
      emptyIcon={CalendarClock}
      emptyTitle="Nothing expiring"
      emptyDescription="Approved documents expiring in the window you pick show here, with any already expired."
      rowHref={(row) => `/couriers/${row.riderId}/verification`}
    />
  );
}
