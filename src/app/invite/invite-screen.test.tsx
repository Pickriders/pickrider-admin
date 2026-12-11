/**
 * @jest-environment jsdom
 */
import { AxiosError, AxiosHeaders } from "axios";
import * as React from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

import type { StaffInvitationPreview } from "@/lib/admin/api";

import { deadInvitation, inviteError, InviteScreen } from "./invite-screen";

let search = new URLSearchParams("token=tok");
jest.mock("next/navigation", () => ({ useSearchParams: () => search }));
jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
jest.mock("@/components/layouts/AuthShell", () => ({
  AuthCard: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

type Preview = { data?: StaffInvitationPreview; isLoading?: boolean; isError?: boolean; error?: unknown };
let preview: Preview = {};
const accept = { mutate: jest.fn(), isPending: false, isSuccess: false, isError: false, error: null, data: undefined };
const decline = { mutate: jest.fn(), isPending: false, isSuccess: false, isError: false, error: null };
jest.mock("@/lib/admin/hooks", () => ({
  useStaffInvitationPreview: () => preview,
  useAcceptStaffInvitation: () => accept,
  useDeclineStaffInvitation: () => decline,
}));

const apiError = (status: number, data: Record<string, unknown>) =>
  new AxiosError("x", "ERR", undefined, undefined, {
    status,
    data,
    statusText: "",
    headers: {},
    config: { headers: new AxiosHeaders() },
  });

const invitation = (patch: Partial<StaffInvitationPreview> = {}): StaffInvitationPreview =>
  ({
    email: "bola@gmail.com",
    roles: [
      { role: "PLATFORM_OPERATION", name: "Operations", summary: "run ops", capabilities: ["Cancel orders"] },
      { role: "PLATFORM_FINANCE", name: "Finance", summary: "money", capabilities: ["Adjust wallets"] },
    ],
    roleNames: "Operations and Finance",
    invitedByName: "Ada Obi",
    message: "Welcome aboard!",
    expiresAt: "2026-12-18T10:00:00Z",
    accountExists: false,
    needsPassword: false,
    ...patch,
  }) as StaffInvitationPreview;

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  search = new URLSearchParams("token=tok");
  Object.assign(accept, { isSuccess: false, isError: false, error: null, data: undefined });
  Object.assign(decline, { isSuccess: false, isError: false, error: null });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const render = () => act(() => root.render(<InviteScreen />));
const button = (label: string | RegExp) =>
  Array.from(container.querySelectorAll("button")).find((b) =>
    typeof label === "string" ? b.textContent?.trim() === label : label.test(b.textContent ?? ""),
  ) as HTMLButtonElement | undefined;
const inputs = () => Array.from(container.querySelectorAll("input"));
const type = (input: HTMLInputElement, value: string) =>
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
const submit = () => act(() => container.querySelector("form")!.requestSubmit());

describe("deadInvitation", () => {
  it("says why a link can't be used, and points an accepted one to sign in", () => {
    expect(deadInvitation("INVITATION_EXPIRED").title).toBe("This invitation has expired");
    expect(deadInvitation("INVITATION_ACCEPTED")).toMatchObject({ title: "You've already joined", signIn: true });
    expect(deadInvitation("INVITATION_REVOKED").title).toBe("This invitation was withdrawn");
    expect(deadInvitation("INVITATION_DECLINED").title).toBe("This invitation was declined");
    expect(deadInvitation("INVITATION_NOT_FOUND").title).toBe("This link doesn't work");
    expect(deadInvitation(undefined).title).toBe("This link doesn't work");
  });

  it("shows the API's own words, not the console's role copy, for a refusal", () => {
    expect(inviteError(apiError(403, { message: "This account is suspended.", code: "RESTRICTED" }))).toBe(
      "This account is suspended.",
    );
  });
});

describe("InviteScreen", () => {
  it("explains a missing token without calling anything", () => {
    search = new URLSearchParams("");
    render();
    expect(container.textContent).toContain("This link doesn't work");
  });

  it("explains an expired link", () => {
    preview = { isError: true, error: apiError(410, { code: "INVITATION_EXPIRED", message: "expired" }) };
    render();
    expect(container.textContent).toContain("This invitation has expired");
  });

  it("lets an existing account join with one click and nothing to fill in", () => {
    preview = { data: invitation({ accountExists: true, firstname: "Tunde" }) };
    render();
    expect(container.textContent).toContain("Tunde, join the Pickriders team");
    expect(container.textContent).toContain("Ada Obi invited bola@gmail.com");
    expect(container.textContent).toContain("Welcome aboard!");
    expect(container.textContent).toContain("Cancel orders");
    expect(inputs()).toHaveLength(0);
    submit();
    expect(accept.mutate).toHaveBeenCalledWith({}, expect.anything());
  });

  it("asks a Google sign-up for a password to sign in with", () => {
    preview = { data: invitation({ accountExists: true, needsPassword: true }) };
    render();
    expect(button("Create account and join")).toBeDefined();
    submit();
    expect(accept.mutate).not.toHaveBeenCalled();
    expect(container.textContent).toContain("Use at least 8 characters.");
    type(inputs()[0], "a-new-password");
    submit();
    expect(accept.mutate).toHaveBeenCalledWith({ password: "a-new-password" }, expect.anything());
  });

  it("sets up a new person's account with their name, an optional phone and a password", () => {
    preview = { data: invitation() };
    render();
    submit();
    expect(accept.mutate).not.toHaveBeenCalled();
    expect(container.textContent).toContain("Enter your first name.");

    const [first, last, , password] = inputs();
    type(first, " Bola ");
    type(last, "Ade");
    type(password, "a-good-password");
    submit();
    expect(accept.mutate).toHaveBeenCalledWith(
      { firstname: "Bola", lastname: "Ade", password: "a-good-password", phone: undefined },
      expect.anything(),
    );
  });

  it("sends them to sign in with their email once they've joined", () => {
    preview = { data: invitation() };
    Object.assign(accept, { isSuccess: true, data: { email: "bola@gmail.com", accountCreated: true, roles: [] } });
    render();
    expect(container.textContent).toContain("You're on the team");
    expect(container.querySelector("a")?.getAttribute("href")).toBe("/auth/login?email=bola%40gmail.com&reason=joined");
  });

  it("opens straight on decline from the email's decline link, with an optional reason", () => {
    search = new URLSearchParams("token=tok&action=decline");
    preview = { data: invitation() };
    render();
    expect(container.textContent).toContain("Decline this invitation?");
    click(button("Decline"));
    expect(decline.mutate).toHaveBeenCalledWith(undefined);
    click(button("Back"));
    expect(container.textContent).toContain("Join the Pickriders team");
  });
});

function click(el: Element | undefined) {
  act(() => (el as HTMLElement).click());
}
