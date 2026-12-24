"use client";

import { Flag, Power, PowerOff } from "lucide-react";
import { useState } from "react";

import { Badge, ConfirmDialog, EmptyState, ErrorState, Panel, PanelHeader, Skeleton, Switch } from "@/components/kit";
import type { FeatureFlag } from "@/lib/admin/api";
import { featureFlags } from "@/lib/admin/api";
import { when } from "@/lib/admin/format";
import { useAction, useFeatureFlags } from "@/lib/admin/hooks";
import { errorMessage } from "@/lib/admin/http";
import { useCan } from "@/lib/admin/use-can";

/** Flags grouped by the product they belong to, in the order the core lists them (area, then name). */
export function groupFlagsByArea(flags: FeatureFlag[]): { area: string; flags: FeatureFlag[] }[] {
  const groups: { area: string; flags: FeatureFlag[] }[] = [];
  for (const flag of flags) {
    const group = groups.find((g) => g.area === flag.area);
    if (group) group.flags.push(flag);
    else groups.push({ area: flag.area, flags: [flag] });
  }
  return groups;
}

/** "Off by default" / "Changed by Ada Obi, 3 Dec 2026, 10:00": where the flag's state came from. */
export function flagHistory(flag: FeatureFlag, format: (date: string) => string = when): string {
  const byDefault = `${flag.defaultEnabled ? "On" : "Off"} by default`;
  if (!flag.updatedAt) return byDefault;
  const who = flag.updatedBy?.name || (flag.updatedBy ? "an admin" : null);
  return `${byDefault}. Changed${who ? ` by ${who}` : ""}, ${format(flag.updatedAt)}`;
}

/**
 * Settings, Features: every feature flag the core declares (backend-api's feature-flags.registry.ts),
 * and turning one on or off. A change asks for confirmation, then an authenticator code, and reaches
 * every API instance within about 15 seconds.
 */
export function FeaturesTab() {
  const { can } = useCan();
  const query = useFeatureFlags();
  const [pending, setPending] = useState<FeatureFlag | null>(null);
  const canWrite = can("feature.manage");

  const toggle = useAction((flag: FeatureFlag) => featureFlags.setEnabled(flag.key, !flag.enabled), {
    success: (data) => `${data.name} turned ${data.enabled ? "on" : "off"}`,
    invalidate: [["feature-flags"]],
    onSuccess: () => setPending(null),
    error: (error) => errorMessage(error, "Could not change the feature."),
  });

  if (query.isLoading) return <Skeleton className="h-40 w-full" />;
  if (query.isError)
    return (
      <ErrorState
        message={errorMessage(query.error, "Could not load the features.")}
        onRetry={() => void query.refetch()}
      />
    );
  const flags = query.data ?? [];
  if (!flags.length)
    return (
      <EmptyState icon={Flag} title="No feature flags" description="New features put behind a flag show up here." />
    );

  const turningOn = pending ? !pending.enabled : false;

  return (
    <div className="space-y-4">
      {groupFlagsByArea(flags).map((group) => (
        <Panel key={group.area}>
          <PanelHeader
            title={group.area}
            subtitle={`${group.flags.length} feature${group.flags.length === 1 ? "" : "s"}`}
          />
          <ul className="divide-y divide-line px-6 pb-2 pt-3">
            {group.flags.map((flag) => (
              <li key={flag.key} className="flex items-start justify-between gap-4 py-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-ink">{flag.name}</span>
                    <Badge tone={flag.enabled ? "success" : "neutral"} dot>
                      {flag.enabled ? "On" : "Off"}
                    </Badge>
                    <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink-muted">
                      {flag.key}
                    </code>
                  </div>
                  <p className="mt-1 max-w-2xl text-sm text-ink-muted">{flag.description}</p>
                  <p className="mt-1 text-xs text-ink-faint">{flagHistory(flag)}</p>
                </div>
                <Switch
                  checked={flag.enabled}
                  onChange={() => setPending(flag)}
                  disabled={!canWrite || toggle.isPending}
                  ariaLabel={`${flag.enabled ? "Turn off" : "Turn on"} ${flag.name}`}
                  title={canWrite ? undefined : "Only admins can change features"}
                />
              </li>
            ))}
          </ul>
        </Panel>
      ))}

      <ConfirmDialog
        open={pending !== null}
        onClose={() => setPending(null)}
        onConfirm={() => pending && toggle.mutate(pending)}
        tone={turningOn ? "primary" : "warning"}
        icon={turningOn ? Power : PowerOff}
        title={pending ? `Turn ${turningOn ? "on" : "off"} ${pending.name}?` : ""}
        description="It changes for everyone within about 15 seconds. You will be asked for an authenticator code, and the change is written to the audit log."
        confirmLabel={turningOn ? "Turn on" : "Turn off"}
        loading={toggle.isPending}
      />
    </div>
  );
}
