"use client";

import { Gauge } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { EmptyState, ErrorState, Panel, Skeleton, cx } from "@/components/kit";
import type { DeveloperPricingModeStats } from "@/lib/admin/api";
import { canAccessSection, getAdminRoles } from "@/lib/admin-access";
import { count, day, minutes, naira, percent } from "@/lib/admin/format";
import { useDeveloperPricingStats } from "@/lib/admin/hooks";
import { errorMessage } from "@/lib/admin/http";
import { PLATFORM_SECTION, settingsHref } from "@/lib/admin/settings-tabs";

import { PRICING_MODE } from "../developer-ui";
import { CardTitle } from "./team-shared";

/** Seconds to a rider, read at a glance: "45s", "12 min", "1h 5m"; a dash with no assigned order. */
export function timeToRider(seconds: number | null | undefined): string {
  if (seconds == null) return "—";
  if (seconds < 60) return `${Math.round(seconds)}s`;
  return minutes(seconds / 60);
}

/** The average final price and how it sits against the quote: "₦3,200 · 92.5% of quote". */
export function priceAgainstQuote(row: Pick<DeveloperPricingModeStats, "averageAmount" | "priceVsQuotePercent">) {
  if (row.averageAmount == null) return { price: "—", vsQuote: null };
  return {
    price: naira(row.averageAmount),
    vsQuote: row.priceVsQuotePercent == null ? null : `${percent(row.priceVsQuotePercent)} of quote`,
  };
}

function ModeRow({ row }: { row: DeveloperPricingModeStats }) {
  const mode = PRICING_MODE[row.pricingMode];
  const none = row.orders === 0;
  const { price, vsQuote } = priceAgainstQuote(row);
  const cell = "py-2.5 pr-4 text-right tabular-nums";
  return (
    <tr className={cx(none && "text-ink-faint")}>
      <th scope="row" className="py-2.5 pr-4 text-left font-medium">
        <span className={cx("block", none ? "text-ink-faint" : "text-ink")} title={mode?.hint}>
          {mode?.label ?? row.pricingMode}
        </span>
        {row.fellBack ? (
          <span className="block text-[11px] font-normal text-ink-muted">
            {count(row.fellBack)} found no offer and went at the quoted price
          </span>
        ) : null}
      </th>
      <td className={cx(cell, "font-semibold", !none && "text-ink")}>{count(row.orders)}</td>
      <td className={cx(cell, !none && "text-ink")}>{none ? "—" : count(row.assigned)}</td>
      <td className={cx(cell, !none && "text-ink")}>{none ? "—" : count(row.cancelled)}</td>
      <td className={cx(cell, "font-semibold", !none && "text-ink")}>{timeToRider(row.averageSecondsToRider)}</td>
      <td className={cell}>
        <span className={cx("block font-semibold", !none && "text-ink")}>{price}</span>
        {vsQuote ? <span className="block text-[11px] text-ink-muted">{vsQuote}</span> : null}
      </td>
    </tr>
  );
}

/** The Features tab lives under Settings' platform tabs; link it only for staff who can open them. */
function useCanSeeFeatures() {
  const [allowed, setAllowed] = useState(false);
  useEffect(() => setAllowed(canAccessSection(PLATFORM_SECTION, getAdminRoles())), []);
  return allowed;
}

/**
 * Read-only: the team's last 30 days of live orders by the pricing mode each used. The business picks
 * the mode per order through the API, so there is nothing to change here; this is where staff spot a
 * mode that isn't working for riders (bidding orders waiting long for a rider, auto orders falling back).
 */
export function TeamRiderPricing({ teamId }: { teamId: string }) {
  const stats = useDeveloperPricingStats(teamId);
  const canSeeFeatures = useCanSeeFeatures();
  const data = stats.data;
  const total = data?.modes.reduce((sum, m) => sum + m.orders, 0) ?? 0;

  const flag = <code className="font-mono text-[11px]">developer-api-bidding</code>;
  const hint = (
    <>
      The business chooses the mode on each order through the API; orders that send none are fixed. Bidding and auto
      only work while the {flag} feature is on
      {canSeeFeatures ? (
        <>
          {" "}
          (
          <Link href={settingsHref("features")} className="font-semibold text-brand-dark hover:underline">
            Features
          </Link>
          )
        </>
      ) : null}
      .
    </>
  );

  return (
    <Panel>
      <CardTitle
        title="Rider pricing"
        icon={Gauge}
        hint={data ? `Live orders, ${day(data.since)} to ${day(data.until)}` : "Live orders, last 30 days"}
      />
      <div className="px-5 pb-5 pt-3">
        {stats.isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-8" />
            ))}
          </div>
        ) : stats.isError || !data ? (
          <ErrorState
            message={errorMessage(stats.error, "Could not load rider pricing.")}
            onRetry={() => void stats.refetch()}
          />
        ) : total === 0 ? (
          <EmptyState compact icon={Gauge} title="No live orders in the last 30 days" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] text-sm">
              <thead>
                <tr className="text-left text-[11px] font-bold uppercase tracking-wide text-ink-faint">
                  <th scope="col" className="py-2 pr-4 font-bold">
                    Mode
                  </th>
                  <th scope="col" className="py-2 pr-4 text-right font-bold">
                    Orders
                  </th>
                  <th scope="col" className="py-2 pr-4 text-right font-bold">
                    Taken
                  </th>
                  <th scope="col" className="py-2 pr-4 text-right font-bold">
                    Cancelled
                  </th>
                  <th scope="col" className="py-2 pr-4 text-right font-bold">
                    Avg. time to a rider
                  </th>
                  <th scope="col" className="py-2 pr-4 text-right font-bold">
                    Avg. final price
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.modes.map((row) => (
                  <ModeRow key={row.pricingMode} row={row} />
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs leading-5 text-ink-muted">
          Compare each mode with fixed: bidding or auto orders that wait much longer for a rider, get cancelled more or
          often go at the quoted price mean riders aren&rsquo;t taking them up. {hint}
        </p>
      </div>
    </Panel>
  );
}
