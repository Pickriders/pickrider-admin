/**
 * @jest-environment jsdom
 */
import * as React from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

import type { StaffInvitation, StaffMemberDetail, StaffRoles } from "@/lib/admin/api";

import { InvitationsPanel } from "./invitations-panel";
import { InviteDrawer } from "./invite-drawer";
import { MemberDrawer } from "./member-drawer";
import { RolePicker } from "./team-shared";

const mutations: Record<string, jest.Mock> = {};
let member: StaffMemberDetail | undefined;
let invitations: StaffInvitation[] = [];

jest.mock("@/lib/admin/hooks", () => ({
  // One mock per action, keyed by the order the component asks for them.
  useAction: (fn: (vars: unknown) => unknown) => {
    const key = fn.toString();
    mutations[key] ??= jest.fn();
    return { mutate: mutations[key], isPending: false, variables: undefined };
  },
  useUsers: () => ({ data: { items: [] }, isLoading: false }),
  useStaffMember: () => ({ data: member, isError: false }),
  useStaffActivity: () => ({
    data: [
      {
        id: "a1",
        action: "staff.roles_changed",
        event: "staff.roles_changed",
        direction: "TO",
        actor: { id: "u0", name: "Ola Obi" },
        after: { roles: ["PLATFORM_FINANCE"] },
        successful: true,
        createdAt: "2026-12-10T10:00:00Z",
      },
    ],
    isLoading: false,
    isError: false,
  }),
  useStaffInvitations: () => ({ data: invitations, isLoading: false, isError: false, refetch: jest.fn() }),
}));

const mutate = (match: string) => {
  const key = Object.keys(mutations).find((k) => k.includes(match));
  if (!key) throw new Error(`No action matching ${match}`);
  return mutations[key];
};

const catalog: StaffRoles = {
  baseRole: "USER",
  canManage: true,
  isOwner: false,
  roles: [
    {
      role: "SUPER_ADMIN",
      name: "Super Admin",
      summary: "do everything",
      capabilities: ["Everything"],
      grantable: false,
    },
    { role: "ADMIN", name: "Admin", summary: "run the console", capabilities: ["Invite people"], grantable: true },
    {
      role: "PLATFORM_FINANCE",
      name: "Finance",
      summary: "manage finances",
      capabilities: ["Adjust wallets and refund orders"],
      grantable: true,
    },
    {
      role: "PLATFORM_OPERATION",
      name: "Operations",
      summary: "run operations",
      capabilities: ["Cancel orders"],
      grantable: true,
    },
  ],
};

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// The tab row scrolls the active tab into view; jsdom has no scrolling.
Element.prototype.scrollTo = jest.fn();
let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  for (const key of Object.keys(mutations)) delete mutations[key];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const body = () => document.body;
const button = (label: string | RegExp) =>
  Array.from(body().querySelectorAll("button")).find((b) =>
    typeof label === "string" ? b.textContent?.trim() === label : label.test(b.textContent ?? ""),
  ) as HTMLButtonElement | undefined;
const checkbox = (name: string) =>
  Array.from(body().querySelectorAll<HTMLButtonElement>("[role='checkbox']")).find(
    (b) => b.querySelector(".font-bold")?.textContent === name,
  );
const click = (el: Element | undefined) => act(() => (el as HTMLElement).click());
const type = (input: HTMLInputElement | HTMLTextAreaElement, value: string) =>
  act(() => {
    const proto = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
const key = (input: HTMLElement, keyName: string) =>
  act(() => {
    input.dispatchEvent(new KeyboardEvent("keydown", { key: keyName, bubbles: true }));
  });

describe("RolePicker", () => {
  it("toggles roles most senior first and always shows User as included", () => {
    const onChange = jest.fn();
    act(() => root.render(<RolePicker catalog={catalog.roles} value={["PLATFORM_FINANCE"]} onChange={onChange} />));
    expect(container.textContent).toContain("User is always included");
    click(checkbox("Admin"));
    expect(onChange).toHaveBeenCalledWith(["ADMIN", "PLATFORM_FINANCE"]);
    click(checkbox("Finance"));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it("locks a role the admin can't grant", () => {
    act(() => root.render(<RolePicker catalog={catalog.roles} value={[]} onChange={jest.fn()} />));
    expect(checkbox("Super Admin")?.disabled).toBe(true);
    expect(checkbox("Super Admin")?.textContent).toContain("Super admin only");
    expect(checkbox("Operations")?.disabled).toBe(false);
  });
});

describe("InviteDrawer", () => {
  const render = () =>
    act(() =>
      root.render(
        <InviteDrawer
          open
          roles={catalog}
          onClose={jest.fn()}
          onOpenMember={jest.fn()}
          onShowInvitations={jest.fn()}
        />,
      ),
    );
  const emailInput = () => body().querySelector<HTMLInputElement>("input[aria-label='Email addresses']")!;

  it("turns typed and pasted addresses into chips and sends them with every picked role", () => {
    render();
    type(emailInput(), "Bola@Gmail.com");
    key(emailInput(), "Enter");
    type(emailInput(), "chidi@x.com");
    expect(body().textContent).toContain("bola@gmail.com");
    // Nothing to send until a role is picked.
    expect(button(/Send 2 invitations/)?.disabled).toBe(true);
    click(checkbox("Finance"));
    click(checkbox("Operations"));
    expect(body().textContent).toContain("2 people as Operations and Finance");
    expect(body().textContent).toContain("Adjust wallets and refund orders");

    const note = body().querySelector<HTMLTextAreaElement>("textarea")!;
    type(note, "  Welcome!  ");
    click(button(/Send 2 invitations/));
    expect(mutate("staffInvitations.create")).toHaveBeenCalledWith({
      emails: ["bola@gmail.com", "chidi@x.com"],
      roles: ["PLATFORM_OPERATION", "PLATFORM_FINANCE"],
      message: "Welcome!",
    });
  });

  it("keeps what isn't an address in the box with the reason", () => {
    render();
    type(emailInput(), "bola@");
    key(emailInput(), "Enter");
    expect(emailInput().value).toBe("bola@");
    expect(body().querySelector("[role='alert']")?.textContent).toContain("bola@ isn't an email address.");
  });

  it("removes the last chip with backspace", () => {
    render();
    type(emailInput(), "a@x.com");
    key(emailInput(), "Enter");
    key(emailInput(), "Backspace");
    expect(body().textContent).not.toContain("a@x.com");
  });
});

describe("MemberDrawer", () => {
  const base: StaffMemberDetail = {
    id: "u1",
    firstname: "Fola",
    lastname: "Obi",
    email: "fola@gmail.com",
    roles: ["PLATFORM_FINANCE"],
    allRoles: ["USER", "PLATFORM_RIDER", "PLATFORM_FINANCE"],
    status: "ACTIVE",
    mfaEnabled: true,
    activeSessions: 1,
    sessions: [
      {
        id: "s1",
        device: "Chrome on macOS",
        ip: "10.0.0.1",
        lastSeenAt: "2026-12-11T09:00:00Z",
        createdAt: "2026-12-10T09:00:00Z",
      },
    ],
    createdAt: "2026-11-01T09:00:00Z",
    isSelf: false,
    joined: {
      invitedBy: { id: "u0", name: "Ada Obi" },
      invitedAt: "2026-11-01T09:00:00Z",
      joinedAt: "2026-11-02T09:00:00Z",
    },
  } as StaffMemberDetail;

  it("edits roles in place and saves only when they changed", () => {
    member = base;
    act(() => root.render(<MemberDrawer userId="u1" roles={catalog} onClose={jest.fn()} />));
    expect(button("Save roles")).toBeUndefined();
    click(checkbox("Operations"));
    click(button("Save roles"));
    expect(mutate("staff.updateRoles")).toHaveBeenCalledWith(["PLATFORM_OPERATION", "PLATFORM_FINANCE"]);
    expect(body().textContent).toContain("Platform rider");
    expect(body().textContent).toContain("invited by Ada Obi");
    expect(body().textContent).toContain("Roles changed to Finance by Ola Obi");
    expect(body().textContent).toContain("Chrome on macOS");
  });

  it("asks before removing someone, then removes them", () => {
    member = base;
    act(() => root.render(<MemberDrawer userId="u1" roles={catalog} onClose={jest.fn()} />));
    click(button(/Remove from team/));
    expect(body().querySelector("[role='alertdialog']")?.textContent).toContain("Remove Fola Obi from the team?");
    expect(mutate("staff.remove")).not.toHaveBeenCalled();
    const confirm = Array.from(body().querySelectorAll("[role='alertdialog'] button")).find(
      (b) => b.textContent === "Remove from team",
    );
    click(confirm);
    expect(mutate("staff.remove")).toHaveBeenCalled();
  });

  it("shows your own access read-only, with why", () => {
    member = { ...base, isSelf: true };
    act(() => root.render(<MemberDrawer userId="u1" roles={catalog} onClose={jest.fn()} />));
    expect(checkbox("Finance")).toBeUndefined();
    expect(body().textContent).toContain("This is you.");
    expect(button(/Remove from team/)).toBeUndefined();
  });

  it("offers an authenticator reset only to a super admin", () => {
    member = base;
    act(() => root.render(<MemberDrawer userId="u1" roles={catalog} onClose={jest.fn()} />));
    expect(button("Reset")).toBeUndefined();
    act(() => root.render(<MemberDrawer userId="u1" roles={{ ...catalog, isOwner: true }} onClose={jest.fn()} />));
    expect(button("Reset")).toBeDefined();
  });
});

describe("InvitationsPanel", () => {
  const invitation = (patch: Partial<StaffInvitation>): StaffInvitation =>
    ({
      id: "i1",
      email: "bola@gmail.com",
      roles: ["PLATFORM_OPERATION"],
      status: "PENDING",
      expired: false,
      accountExists: false,
      expiresAt: new Date(Date.now() + 3 * 86_400_000).toISOString(),
      invitedBy: { id: "u0", name: "Ada Obi" },
      lastSentAt: new Date().toISOString(),
      sendCount: 1,
      createdAt: new Date().toISOString(),
      ...patch,
    }) as StaffInvitation;

  const render = (roles = catalog) =>
    act(() =>
      root.render(
        <InvitationsPanel
          roles={roles}
          status="OPEN"
          search=""
          onStatus={jest.fn()}
          onSearch={jest.fn()}
          onInvite={jest.fn()}
          onOpenMember={jest.fn()}
        />,
      ),
    );

  it("shows who was invited, as what, and resends", () => {
    invitations = [
      invitation({}),
      invitation({
        id: "i2",
        email: "tunde@gmail.com",
        expired: true,
        accountExists: true,
        accountName: "Tunde Bello",
      }),
    ];
    render();
    expect(container.textContent).toContain("Pending");
    expect(container.textContent).toContain("Expired");
    expect(container.textContent).toContain("Account: Tunde Bello");
    expect(container.textContent).toContain("Invited by Ada Obi");
    click(Array.from(container.querySelectorAll("button")).filter((b) => b.textContent === "Resend")[1]);
    expect(mutate("staffInvitations.resend")).toHaveBeenCalledWith("i2");
  });

  it("leaves actions off for someone who can't manage the team", () => {
    invitations = [invitation({})];
    render({ ...catalog, canManage: false });
    expect(button("Resend")).toBeUndefined();
  });

  it("has a way forward when nothing is open", () => {
    invitations = [];
    render();
    expect(container.textContent).toContain("No open invitations");
    expect(button("Invite people")).toBeDefined();
  });
});
