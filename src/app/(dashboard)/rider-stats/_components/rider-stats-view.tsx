"use client";

import { Download, ImageDown, Trophy } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Field,
  Input,
  PageHeader,
  Panel,
  PanelHeader,
  Select,
  Skeleton,
  Tabs,
} from "@/components/kit";
import type { RiderMonthlyStatEntry, RiderMonthlyStats } from "@/lib/admin/api";
import { useRiderMonthlyStats } from "@/lib/admin/hooks";
import { errorMessage } from "@/lib/admin/http";
import {
  CATEGORY_META,
  FIRST_STATS_MONTH,
  RIDER_CATEGORIES,
  cardFileName,
  currentLagosMonth,
  downloadCard,
  drawCategoryCard,
  drawRiderCard,
  metricText,
  monthFromParam,
  monthLabel,
  supportingText,
  type RiderCategory,
} from "@/lib/admin/rider-cards";
import { useTabParam, useTableState } from "@/lib/admin/url-state";

const TAB_IDS = RIDER_CATEGORIES.map((category) => CATEGORY_META[category].tab);
type TabId = (typeof TAB_IDS)[number];
const categoryOf = (tab: string): RiderCategory =>
  RIDER_CATEGORIES.find((category) => CATEGORY_META[category].tab === tab) ?? "fastest";

/**
 * Rider stats: a month's top five riders in four categories, for one state or all, with a branded PNG
 * card per category or per rider for staff to share. Month and state live in the URL (?month=&state=),
 * the category in ?tab=.
 */
export function RiderStatsView() {
  const table = useTableState();
  const month = monthFromParam(table.state.filters.month);
  const stateCode = table.state.filters.state || undefined;
  const [tab, setTab] = useTabParam<TabId>("fastest", TAB_IDS);
  const category = categoryOf(tab);
  const meta = CATEGORY_META[category];
  const stats = useRiderMonthlyStats({ month, stateCode });
  const data = stats.data as RiderMonthlyStats | undefined;
  const entries = (data?.[category] ?? []) as RiderMonthlyStatEntry[];
  const stateName = stateCode ? (data?.states.find((s) => s.code === stateCode)?.name ?? stateCode) : null;
  const [busy, setBusy] = useState<string | null>(null);

  const save = async (key: string, run: () => Promise<void>) => {
    setBusy(key);
    try {
      await run();
      toast.success("Card downloaded");
    } catch (error) {
      toast.error(errorMessage(error, "The card couldn't be made. Try again."));
    } finally {
      setBusy(null);
    }
  };

  const downloadCategory = () =>
    save("category", () =>
      downloadCard(
        cardFileName(category, month, stateName),
        (ctx, photos) => drawCategoryCard(ctx, { category, month, stateName, entries }, photos),
        entries,
      ),
    );
  const downloadRider = (entry: RiderMonthlyStatEntry) =>
    save(entry.riderId, () =>
      downloadCard(
        cardFileName(category, month, stateName, entry.name),
        (ctx, photos) => drawRiderCard(ctx, { category, month, stateName, entry }, photos),
        [entry],
      ),
    );

  return (
    <div>
      <PageHeader
        title="Rider stats"
        description="The month's top riders, with cards you can download and share."
        actions={
          <div className="flex flex-wrap items-end gap-2">
            <Field label="Month">
              <Input
                type="month"
                aria-label="Month"
                value={month}
                min={FIRST_STATS_MONTH}
                max={currentLagosMonth()}
                onChange={(event) => table.update({ month: event.target.value || undefined })}
                className="w-40"
              />
            </Field>
            <Field label="State">
              <Select
                aria-label="State"
                value={stateCode ?? ""}
                onChange={(event) => table.update({ state: event.target.value || undefined })}
                className="w-44"
              >
                <option value="">All states</option>
                {(data?.states ?? []).map((state) => (
                  <option key={state.code} value={state.code}>
                    {state.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        }
      />

      <Tabs
        value={tab}
        onChange={setTab}
        className="mb-4"
        items={RIDER_CATEGORIES.map((key) => ({ id: CATEGORY_META[key].tab, label: CATEGORY_META[key].label }))}
      />

      <Panel>
        <PanelHeader
          title={
            <span className="flex flex-wrap items-center gap-2">
              {meta.title}, {monthLabel(month)}
              {data && !data.complete ? <Badge tone="info">Month in progress</Badge> : null}
            </span>
          }
          subtitle={
            <>
              {stateName ?? "All states"}. {meta.blurb}.
              {category === "fastest" || category === "mostReliable"
                ? ` Riders need ${data?.minDeliveries ?? 5} deliveries in the month to rank here.`
                : ""}
            </>
          }
          action={
            <Button
              size="sm"
              icon={Download}
              loading={busy === "category"}
              disabled={!entries.length || Boolean(busy)}
              onClick={downloadCategory}
            >
              Download card
            </Button>
          }
        />
        <div className="px-3 pb-3 pt-4 sm:px-6 sm:pb-5">
          {stats.isError ? (
            <ErrorState message={errorMessage(stats.error)} onRetry={() => stats.refetch()} />
          ) : stats.isLoading ? (
            <ul className="space-y-2" aria-busy="true">
              {Array.from({ length: 5 }, (_, index) => (
                <li key={index} className="flex items-center gap-3 rounded-xl px-3 py-3">
                  <Skeleton className="h-8 w-8 rounded-full" />
                  <Skeleton className="h-10 w-10 rounded-full" />
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="ml-auto h-5 w-20" />
                </li>
              ))}
            </ul>
          ) : entries.length ? (
            <ol className="space-y-2">
              {entries.map((entry) => (
                <li
                  key={entry.riderId}
                  className="flex items-center gap-3 rounded-xl border border-line px-3 py-3 sm:gap-4 sm:px-4"
                >
                  <span
                    className={
                      entry.rank === 1
                        ? "grid h-8 w-8 shrink-0 place-items-center rounded-full bg-warning text-sm font-black text-white"
                        : "grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-black text-brand-dark"
                    }
                    aria-label={`Rank ${entry.rank}`}
                  >
                    {entry.rank}
                  </span>
                  <Avatar src={entry.photo} name={entry.name} size={40} />
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/couriers/${entry.riderId}`}
                      className="block truncate text-sm font-bold text-ink hover:underline"
                    >
                      {entry.name}
                    </Link>
                    <p className="truncate text-xs text-ink-muted">{supportingText(category, entry)}</p>
                  </div>
                  <span className="shrink-0 text-right text-base font-black text-ink">
                    {metricText(category, entry)}
                  </span>
                  <Button
                    size="icon"
                    variant="ghost"
                    icon={ImageDown}
                    loading={busy === entry.riderId}
                    disabled={Boolean(busy)}
                    onClick={() => downloadRider(entry)}
                    aria-label={`Download ${entry.name}'s card`}
                    title="Download this rider's card"
                  />
                </li>
              ))}
            </ol>
          ) : (
            <EmptyState
              icon={Trophy}
              compact
              title="No riders ranked yet"
              description={
                category === "fastest" || category === "mostReliable"
                  ? "Nobody has enough deliveries this month to rank here yet."
                  : "No deliveries were completed in this month and state."
              }
            />
          )}
        </div>
      </Panel>
    </div>
  );
}
