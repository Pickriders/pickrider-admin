"use client";

import Link from "next/link";
import { Suspense } from "react";

import { PageHeader, Skeleton, Tabs } from "@/components/kit";
import { useTabParam } from "@/lib/admin/url-state";

import { ExpiringTab } from "./_components/expiring-tab";
import { QueueTab } from "./_components/queue-tab";
import { StatesTab } from "./_components/states-tab";
import { TypesTab } from "./_components/types-tab";

const TABS = ["review", "expiring", "states", "types"] as const;
type Tab = (typeof TABS)[number];

/**
 * Rider documents (backend-api src/rider-documents): what riders send waiting on staff, what is about
 * to expire, what each state requires, and the document types. Reminders and pausing run daily on the
 * core behind the "Rider document reminders and pausing" feature (Settings, Features).
 */
function Documents() {
  const [tab, setTab] = useTabParam<Tab>("review", TABS);
  return (
    <div className="space-y-4">
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { id: "review", label: "To review" },
          { id: "expiring", label: "Expiring" },
          { id: "states", label: "By state" },
          { id: "types", label: "Document types" },
        ]}
      />
      {tab === "review" ? <QueueTab /> : null}
      {tab === "expiring" ? <ExpiringTab /> : null}
      {tab === "states" ? <StatesTab /> : null}
      {tab === "types" ? <TypesTab /> : null}
    </div>
  );
}

export default function RiderDocumentsPage() {
  return (
    <div>
      <PageHeader
        breadcrumb={<Link href="/couriers">Couriers</Link>}
        title="Rider documents"
        description="What each state requires riders to hold, and reviewing what they send."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Documents />
      </Suspense>
    </div>
  );
}
