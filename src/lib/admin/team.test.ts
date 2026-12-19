import {
  activitySentence,
  capabilitiesFor,
  invitationState,
  memberRules,
  parseEmails,
  roleNames,
  sameRoles,
  sortRoles,
  timeLeft,
  toggleRole,
} from "./team";

const NOW = new Date("2026-12-11T10:00:00Z").getTime();

describe("parseEmails", () => {
  it("splits on commas, semicolons, spaces and new lines, lowercases and dedupes", () => {
    expect(parseEmails("Bola@Gmail.com, chidi@pickriders.com;\nada@x.io  bola@gmail.com")).toEqual({
      emails: ["bola@gmail.com", "chidi@pickriders.com", "ada@x.io"],
      invalid: [],
    });
  });

  it('reads "Name <address>" as mail apps copy it', () => {
    expect(parseEmails('Bola Ade <bola@gmail.com>, "Chidi" <chidi@x.com>').emails).toEqual([
      "bola@gmail.com",
      "chidi@x.com",
    ]);
  });

  it("keeps what isn't an address apart, once", () => {
    expect(parseEmails("bola@, nope nope chidi@x.com")).toEqual({
      emails: ["chidi@x.com"],
      invalid: ["bola@", "nope"],
    });
    expect(parseEmails("   ")).toEqual({ emails: [], invalid: [] });
  });
});

describe("roles", () => {
  const catalog = [
    { role: "ADMIN", name: "Admin", capabilities: ["Invite people", "Read every page"] },
    { role: "PLATFORM_FINANCE", name: "Finance", capabilities: ["Adjust wallets", "Read every page"] },
  ];

  it("orders most senior first and toggles", () => {
    expect(sortRoles(["PLATFORM_FINANCE", "USER", "SUPER_ADMIN"])).toEqual(["SUPER_ADMIN", "PLATFORM_FINANCE"]);
    expect(toggleRole(["PLATFORM_FINANCE"], "ADMIN")).toEqual(["ADMIN", "PLATFORM_FINANCE"]);
    expect(toggleRole(["ADMIN", "PLATFORM_FINANCE"], "ADMIN")).toEqual(["PLATFORM_FINANCE"]);
  });

  it("compares role sets whatever their order", () => {
    expect(sameRoles(["PLATFORM_FINANCE", "ADMIN"], ["ADMIN", "PLATFORM_FINANCE"])).toBe(true);
    expect(sameRoles(["ADMIN"], ["ADMIN", "PLATFORM_FINANCE"])).toBe(false);
  });

  it("names roles as a sentence", () => {
    expect(roleNames(["PLATFORM_FINANCE"], catalog)).toBe("Finance");
    expect(roleNames(["PLATFORM_FINANCE", "ADMIN"], catalog)).toBe("Admin and Finance");
    expect(roleNames(["PLATFORM_FINANCE", "ADMIN", "PLATFORM_OPERATION"])).toBe("Admin, Operations and Finance");
    expect(roleNames([])).toBe("");
  });

  it("lists what the picked roles open up, once each", () => {
    expect(capabilitiesFor(["PLATFORM_FINANCE", "ADMIN"], catalog)).toEqual([
      "Invite people",
      "Read every page",
      "Adjust wallets",
    ]);
  });
});

describe("invitations", () => {
  it("counts down to expiry", () => {
    expect(timeLeft(new Date(NOW + 6 * 86_400_000), NOW)).toBe("in 6 days");
    expect(timeLeft(new Date(NOW + 3 * 3_600_000), NOW)).toBe("in 3 hours");
    expect(timeLeft(new Date(NOW + 60_000), NOW)).toBe("in 1 minute");
    expect(timeLeft(new Date(NOW - 1), NOW)).toBe("");
  });

  it("reads each state", () => {
    const base = { expiresAt: new Date(NOW + 86_400_000).toISOString(), closedAt: "2026-12-10T10:00:00Z" };
    expect(invitationState({ ...base, status: "PENDING" }, NOW)).toMatchObject({ label: "Pending", tone: "info" });
    expect(invitationState({ ...base, status: "PENDING", expired: true }, NOW)).toMatchObject({ label: "Expired" });
    expect(invitationState({ ...base, status: "PENDING", expiresAt: new Date(NOW - 1).toISOString() }, NOW).label).toBe(
      "Expired",
    );
    expect(invitationState({ ...base, status: "ACCEPTED" }, NOW).label).toBe("Joined");
    expect(invitationState({ ...base, status: "DECLINED" }, NOW).label).toBe("Declined");
    expect(invitationState({ ...base, status: "REVOKED" }, NOW).label).toBe("Withdrawn");
  });
});

describe("activitySentence", () => {
  it("says when a member changed their own name, email or phone (never the phone number itself)", () => {
    expect(
      activitySentence({
        action: "x",
        direction: "BY",
        event: "admin.name_changed",
        after: { firstname: "Adaeze", lastname: "Obi" },
      }),
    ).toBe("Changed their name to Adaeze Obi");
    expect(
      activitySentence({
        action: "x",
        direction: "BY",
        event: "admin.email_changed",
        after: { email: "new@pickriders.com" },
      }),
    ).toBe("Changed their email to new@pickriders.com");
    expect(
      activitySentence({
        action: "x",
        direction: "BY",
        event: "admin.phone_changed",
        after: { phone: "2348032222222" },
      }),
    ).toBe("Changed their phone number");
  });

  it("says what was done to the member, and by whom", () => {
    expect(
      activitySentence({
        action: "staff.roles_changed",
        event: "staff.roles_changed",
        direction: "TO",
        actor: { name: "Ada Obi" },
        after: { roles: ["PLATFORM_MANAGER", "PLATFORM_OPERATION"] },
      }),
    ).toBe("Roles changed to Manager and Operations by Ada Obi");
    expect(
      activitySentence({ action: "x", event: "staff.status_changed", direction: "TO", after: { status: "ACTIVE" } }),
    ).toBe("Account reactivated");
    expect(activitySentence({ action: "x", event: "staff.mfa_reset", direction: "TO", actor: { name: "Ola" } })).toBe(
      "Authenticator reset by Ola",
    );
  });

  it("says what the member did to others", () => {
    expect(
      activitySentence({
        action: "x",
        event: "staff.removed",
        direction: "BY",
        target: { label: "fola@gmail.com" },
      }),
    ).toBe("Removed fola@gmail.com from the team");
    expect(
      activitySentence({
        action: "x",
        event: "staff.invitation_accepted",
        direction: "TO",
        after: { roles: ["ADMIN"] },
      }),
    ).toBe("Joined the team as Admin");
  });

  it("falls back to the recorded label, then the route", () => {
    expect(activitySentence({ action: "Refunded an order", direction: "BY", requestMethod: "POST" })).toBe(
      "Refunded an order",
    );
    expect(
      activitySentence({
        action: "Made a request to update",
        direction: "BY",
        requestMethod: "PATCH",
        requestUrl: "/api/v1/admins/orders/1?x=1",
      }),
    ).toBe("PATCH /admins/orders/1");
  });
});

describe("memberRules", () => {
  const admin = { canManage: true, isOwner: false };
  const owner = { canManage: true, isOwner: true };

  it("lets an admin manage staff but not reset authenticators", () => {
    expect(memberRules({ roles: ["PLATFORM_FINANCE"] }, admin)).toEqual({ manage: true, resetMfa: false });
    expect(memberRules({ roles: ["PLATFORM_FINANCE"] }, owner)).toEqual({ manage: true, resetMfa: true });
  });

  it("keeps people off their own access and admins off super admins", () => {
    expect(memberRules({ roles: ["ADMIN"], isSelf: true }, owner)).toMatchObject({ manage: false });
    expect(memberRules({ roles: ["SUPER_ADMIN"] }, admin)).toMatchObject({
      manage: false,
      reason: "Only a super admin can change a super admin.",
    });
    expect(memberRules({ roles: ["SUPER_ADMIN"] }, owner).manage).toBe(true);
  });

  it("reads only for viewers who can't manage", () => {
    expect(memberRules({ roles: ["PLATFORM_FINANCE"] }, { canManage: false, isOwner: false })).toMatchObject({
      manage: false,
      resetMfa: false,
    });
  });
});
