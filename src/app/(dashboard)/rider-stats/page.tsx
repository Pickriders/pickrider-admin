"use client";

import { Suspense } from "react";

import { RiderStatsView } from "./_components/rider-stats-view";

/** Rider stats: the month's top riders per category, with shareable ranking cards. */
export default function RiderStatsPage() {
  return (
    <Suspense>
      <RiderStatsView />
    </Suspense>
  );
}
