import { redirect } from "next/navigation";

/** Moved into Settings, Team; adding someone is now an invitation, in a drawer. */
export default function AddTeamMemberPage() {
  redirect("/admin?tab=team&invite=1");
}
