import { Suspense } from "react";

import { InviteScreen } from "./invite-screen";

/** The page a team invitation email links to: `/invite?token=…` (and `&action=decline`). */
export default function InvitePage() {
  return (
    <Suspense fallback={null}>
      <InviteScreen />
    </Suspense>
  );
}
