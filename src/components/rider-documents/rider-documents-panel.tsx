"use client";

import { FileText } from "lucide-react";
import { useState } from "react";

import { Badge, Button, EmptyState, ErrorState, Panel, PanelHeader, Skeleton } from "@/components/kit";
import { RiderDocumentState, type RiderDocumentStatus } from "@/lib/admin/api";
import { day } from "@/lib/admin/format";
import { useRiderDocuments } from "@/lib/admin/hooks";
import { errorMessage } from "@/lib/admin/http";
import { DOCUMENT_STATE_LABEL, documentStateTone } from "@/lib/admin/rider-documents";
import { useCan } from "@/lib/admin/use-can";

import { ReviewDocumentDrawer, type DocumentForReview } from "./review-drawer";

function detail(doc: RiderDocumentStatus): string {
  const parts: string[] = [];
  if (doc.expiresAt)
    parts.push(`${doc.state === RiderDocumentState.EXPIRED ? "Expired" : "Expires"} ${day(doc.expiresAt)}`);
  if (doc.renewalPending) parts.push("a renewal is waiting");
  if (doc.state === RiderDocumentState.REJECTED && doc.pending?.comment)
    parts.push(`turned down: ${doc.pending.comment}`);
  if (doc.pauseAt) parts.push(`paused from ${day(doc.pauseAt)} if nothing changes`);
  return parts.join(" · ");
}

/** A rider's documents against their state's requirements, with review for anything waiting. */
export function RiderDocumentsPanel({ riderId, riderName }: { riderId: string; riderName: string }) {
  const { can } = useCan();
  const query = useRiderDocuments(riderId);
  const [reviewing, setReviewing] = useState<DocumentForReview | null>(null);
  const data = query.data;

  return (
    <Panel>
      <PanelHeader
        title="Documents"
        subtitle={
          data
            ? data.stateName
              ? `What ${data.stateName} requires${data.compliant ? ": all in order" : ""}`
              : "This rider has no state set, so nothing is required"
            : "What the rider's state requires"
        }
        action={
          data && data.documents.length ? (
            <Badge tone={data.compliant ? "success" : "warning"}>
              {data.compliant ? "In order" : "Needs attention"}
            </Badge>
          ) : null
        }
      />
      <div className="px-6 pb-5 pt-3">
        {query.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : query.isError ? (
          <ErrorState
            message={errorMessage(query.error, "Could not load the documents.")}
            onRetry={() => void query.refetch()}
          />
        ) : !data?.documents.length ? (
          <EmptyState
            icon={FileText}
            title="Nothing required"
            description="Set a state's documents under Couriers, Documents."
          />
        ) : (
          <ul className="divide-y divide-line">
            {data.documents.map((doc) => {
              const waiting = doc.pending?.status === "SUBMITTED";
              return (
                <li key={doc.type.key} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-ink">{doc.type.name}</span>
                      <Badge tone={documentStateTone(doc.state)} dot>
                        {DOCUMENT_STATE_LABEL[doc.state]}
                      </Badge>
                    </div>
                    {detail(doc) ? <p className="mt-0.5 text-xs text-ink-muted">{detail(doc)}</p> : null}
                  </div>
                  {waiting && doc.pending && can("riderDocument.review") ? (
                    <Button
                      size="sm"
                      onClick={() =>
                        setReviewing({
                          riderId,
                          riderName,
                          type: doc.type,
                          pending: doc.pending!,
                          renewal: Boolean(doc.approved),
                        })
                      }
                    >
                      Review
                    </Button>
                  ) : doc.approved?.files?.[0] ? (
                    <a
                      href={doc.approved.files[0]}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-bold text-brand-dark underline"
                    >
                      View
                    </a>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <ReviewDocumentDrawer doc={reviewing} onClose={() => setReviewing(null)} />
    </Panel>
  );
}
