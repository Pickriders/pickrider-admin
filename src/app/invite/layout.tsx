import { Metadata } from "next";

import { AuthShell } from "@/components/layouts/AuthShell";

export const metadata: Metadata = {
  title: "Join the team",
  description: "Accept your invitation to the Pickriders admin console.",
};

/** Where team invitation emails land. Reachable with or without a session (see middleware.ts). */
export default function InviteLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <AuthShell>{children}</AuthShell>;
}
