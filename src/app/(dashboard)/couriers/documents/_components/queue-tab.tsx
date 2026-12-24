"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { Inbox } from "lucide-react";
import { useMemo, useState } from "react";

import { Badge, DataTable, type ColumnMeta, type FilterSpec } from "@/components/kit";
import { ReviewDocumentDrawer, type DocumentForReview } from "@/components/rider-documents/review-drawer";
import { phoneLabel } from "@/components/users/user-actions";
import type { RiderDocumentQueueItem } from "@/lib/admin/api";
import { ago, day } from "@/lib/admin/format";
import { useRiderDocumentQueue, useRiderDocumentTypes } from "@/lib/admin/hooks";
import { errorMessage } from "@/lib/admin/http";
import { useTableState } from "@/lib/admin/url-state";
import { useCan } from "@/lib/admin/use-can";

type Row = RiderDocumentQueueItem & Record<string, unknown>;

const COLUMNS: ColumnDef<Row, unknown>[] = [
  {
    id: "rider",
    header: "Rider",
    cell: ({ row }) => (
      <div className="min-w-0">
        <p className="truncate font-semibold text-ink">{row.original.riderName || "Unnamed"}</p>
        <p className="truncate text-xs text-ink-muted">{phoneLabel(row.original.riderPhone ?? undefined)}</p>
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
    cell: ({ row }) => (
      <span className="flex flex-wrap items-center gap-2">
        <span className="font-semibold text-ink">{row.original.type.name}</span>
        {row.original.renewal ? <Badge tone="info">Renewal</Badge> : null}
      </span>
    ),
    meta: { csv: { key: "document", label: "Document", value: (r) => (r as Row).type.name } } satisfies ColumnMeta,
  },
  {
    id: "expires",
    header: "Expires",
    cell: ({ row }) =>
      row.original.pending.expiresAt ? (
        day(row.original.pending.expiresAt)
      ) : (
        <span className="text-ink-faint">No date</span>
      ),
    meta: { hideBelow: "md" } satisfies ColumnMeta,
  },
  {
    id: "sent",
    header: "Waiting",
    cell: ({ row }) => <span className="text-ink-muted">{ago(row.original.pending.submittedAt)}</span>,
    meta: { align: "right" } satisfies ColumnMeta,
  },
];

/** Documents riders sent, oldest first; a row opens the review. */
export function QueueTab() {
  const { can } = useCan();
  const table = useTableState();
  const queue = useRiderDocumentQueue(table.query);
  const types = useRiderDocumentTypes();
  const [reviewing, setReviewing] = useState<DocumentForReview | null>(null);
  const filters = useMemo<FilterSpec[]>(
    () => [
      { key: "typeKey", label: "Document", options: (types.data ?? []).map((t) => ({ value: t.key, label: t.name })) },
    ],
    [types.data],
  );

  return (
    <>
      <DataTable
        columns={COLUMNS}
        data={queue.data}
        loading={queue.isLoading}
        error={queue.error ? errorMessage(queue.error, "Could not load the review queue.") : null}
        onRetry={() => void queue.refetch()}
        filters={filters}
        searchable={false}
        dateFilter={false}
        emptyIcon={Inbox}
        emptyTitle="Nothing to review"
        emptyDescription="Documents riders send from the app wait here, oldest first."
        onRowClick={
          can("riderDocument.review")
            ? (row) =>
                setReviewing({
                  riderId: row.riderId,
                  riderName: row.riderName,
                  type: row.type,
                  pending: row.pending,
                  renewal: row.renewal,
                })
            : undefined
        }
        rowHref={can("riderDocument.review") ? undefined : (row) => `/couriers/${row.riderId}/verification`}
      />
      <ReviewDocumentDrawer doc={reviewing} onClose={() => setReviewing(null)} />
    </>
  );
}
