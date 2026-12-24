"use client";

import { Gift, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { Suspense, useMemo, useState } from "react";

import { Button, DataTable, PageHeader } from "@/components/kit";
import { asArray } from "@/lib/admin/api";
import { useCountries, useReferralPrograms } from "@/lib/admin/hooks";
import { errorMessage } from "@/lib/admin/http";
import {
  AUDIENCE_LABEL,
  PROGRAM_STATUS_LABEL,
  ReferralAudience,
  ReferralProgramStatus,
  asSinglePage,
} from "@/lib/admin/referrals";
import { useCan } from "@/lib/admin/use-can";
import { useTableState } from "@/lib/admin/url-state";

import { ProgramFormDrawer } from "./_components/program-form-drawer";
import { PROGRAM_COLUMNS, ProgramMobileCard, type ProgramRow } from "./_components/shared";

/**
 * Referral programmes: "bring a customer" and "bring a rider", one live per country and audience.
 * Every staff member can look; platform admins and managers create, edit and switch them.
 */
function ReferralsHub() {
  const router = useRouter();
  const { can } = useCan();
  const canManage = can("referral.manage");
  const table = useTableState();
  const [creating, setCreating] = useState(false);
  const countries = useCountries();

  const { countryCode, audience, status } = table.state.filters;
  const query = useMemo(() => ({ countryCode, audience, status }), [countryCode, audience, status]);
  const programs = useReferralPrograms(query);

  // Grouped by country, then audience, then newest first (the order the core sends).
  const rows = useMemo(() => {
    const list = [...((programs.data ?? []) as ProgramRow[])];
    return list.sort((a, b) => a.countryCode.localeCompare(b.countryCode) || a.audience.localeCompare(b.audience));
  }, [programs.data]);

  return (
    <div>
      <PageHeader
        title="Referrals"
        description="Programmes that reward people for bringing a friend. One can be live per country and audience; changes only reach people who join afterwards."
      />
      <DataTable<ProgramRow>
        columns={PROGRAM_COLUMNS}
        data={asSinglePage(rows)}
        loading={programs.isPending || programs.isFetching}
        error={programs.error ? errorMessage(programs.error) : null}
        onRetry={() => void programs.refetch()}
        searchable={false}
        dateFilter={false}
        filters={[
          {
            key: "countryCode",
            label: "Country",
            options: asArray(countries.data)
              .filter((c) => c.code)
              .map((c) => ({ value: c.code as string, label: c.name })),
          },
          {
            key: "audience",
            label: "Audience",
            options: Object.values(ReferralAudience).map((value) => ({ value, label: AUDIENCE_LABEL[value] })),
          },
          {
            key: "status",
            label: "Status",
            options: Object.values(ReferralProgramStatus).map((value) => ({
              value,
              label: PROGRAM_STATUS_LABEL[value],
            })),
          },
        ]}
        csvName="referral-programmes"
        rowHref={(row) => `/referrals/${row._id}`}
        mobileCard={(row) => <ProgramMobileCard program={row} />}
        emptyIcon={Gift}
        emptyTitle="No referral programmes yet"
        emptyDescription="Create one to reward people for bringing a customer or a rider."
        toolbarExtra={
          canManage ? (
            <Button icon={Plus} onClick={() => setCreating(true)}>
              New programme
            </Button>
          ) : undefined
        }
      />
      <ProgramFormDrawer
        open={creating}
        onClose={() => setCreating(false)}
        onSaved={(programId) => router.push(`/referrals/${programId}`)}
      />
    </div>
  );
}

export default function ReferralsPage() {
  return (
    <Suspense>
      <ReferralsHub />
    </Suspense>
  );
}
