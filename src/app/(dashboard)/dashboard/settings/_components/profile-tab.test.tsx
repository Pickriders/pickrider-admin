/**
 * @jest-environment jsdom
 */
import * as React from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

const updateName = jest.fn((..._args: unknown[]) => Promise.resolve({}));
const startContactChange = jest.fn((..._args: unknown[]) =>
  Promise.resolve({ message: "sent", pending: "new@pickriders.com", codeLength: 6, expiresInS: 600, resendAfterS: 60 }),
);
const confirmContactChange = jest.fn((..._args: unknown[]) => Promise.resolve({}));
const cancelContactChange = jest.fn((..._args: unknown[]) => Promise.resolve({}));
let ownProfile: Record<string, unknown>;

jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock("@/lib/admin/api", () => ({
  me: {
    updatePhoto: jest.fn(),
    updateName: (...args: unknown[]) => updateName(...args),
    startContactChange: (...args: unknown[]) => startContactChange(...args),
    confirmContactChange: (...args: unknown[]) => confirmContactChange(...args),
    cancelContactChange: (...args: unknown[]) => cancelContactChange(...args),
  },
}));
jest.mock("@/lib/admin/hooks", () => ({
  useMe: () => ({ data: { firstname: "Ada", lastname: "Obi", status: "ACTIVE", roles: ["PLATFORM_ADMIN"] } }),
  useOwnProfile: () => ({ data: ownProfile }),
  // Runs the action straight away and calls onSuccess, like a resolved mutation.
  useAction: (
    fn: (vars: unknown) => Promise<unknown>,
    options: { onSuccess?: (data: unknown, vars: unknown) => void } = {},
  ) => ({
    mutate: (vars: unknown) => void fn(vars).then((data) => options.onSuccess?.(data, vars)),
    isPending: false,
  }),
}));

// eslint-disable-next-line import/first
import { ProfileTab } from "./profile-tab";

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  ownProfile = {
    firstname: "Ada",
    lastname: "Obi",
    email: "ada@pickriders.com",
    phone: "2348031111111",
    emailVerified: true,
    phoneVerified: true,
    pendingEmail: null,
    pendingPhone: null,
  };
  jest.clearAllMocks();
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const render = () => act(() => root.render(<ProfileTab />));
const flush = () => act(async () => {});
const type = (input: HTMLInputElement, value: string) => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
};
const button = (text: string) =>
  Array.from(document.querySelectorAll("button")).find((b) => b.textContent?.trim() === text) as HTMLButtonElement;

describe("ProfileTab", () => {
  it("shows the admin's email and phone, readable and verified", () => {
    render();
    expect(host.textContent).toContain("ada@pickriders.com");
    expect(host.textContent).toContain("+234 803 111 1111");
    expect(host.textContent).not.toContain("managed by a platform owner");
  });

  it("saves a changed name, trimmed, and only offers Save once something changed", async () => {
    render();
    expect(button("Save name")).toBeUndefined();
    const first = host.querySelector("input[autocomplete='given-name']") as HTMLInputElement;
    type(first, "  Adaeze ");
    act(() => button("Save name").click());
    await flush();
    expect(updateName).toHaveBeenCalledWith({ firstname: "Adaeze", lastname: "Obi" });
  });

  it("won't save a name with digits in it", async () => {
    render();
    type(host.querySelector("input[autocomplete='family-name']") as HTMLInputElement, "Obi2");
    act(() => button("Save name").click());
    await flush();
    expect(updateName).not.toHaveBeenCalled();
    expect(host.textContent).toContain("Use letters, spaces, apostrophes or hyphens.");
  });

  it("changes the email in two steps: password sends the code, the code confirms", async () => {
    render();
    act(() =>
      (host.querySelectorAll("button") as NodeListOf<HTMLButtonElement>).forEach((b) => {
        if (b.textContent?.trim() === "Change" && b.closest("div")?.textContent?.includes("Email")) b.click();
      }),
    );
    const email = document.querySelector("input[type='email']") as HTMLInputElement;
    const password = document.querySelector("input[type='password']") as HTMLInputElement;
    // Nothing is sent without the password.
    type(email, "new@pickriders.com");
    act(() => button("Send code").click());
    await flush();
    expect(startContactChange).not.toHaveBeenCalled();

    type(password, "Correct-Horse-9");
    act(() => button("Send code").click());
    await flush();
    expect(startContactChange).toHaveBeenCalledWith("email", {
      value: "new@pickriders.com",
      password: "Correct-Horse-9",
    });
    expect(document.body.textContent).toContain("We emailed a code to new@pickriders.com");
    // The password field is gone once the code is on its way.
    expect(document.querySelector("input[type='password']")).toBeNull();

    const boxes = Array.from(document.querySelectorAll("input[inputmode='numeric']")) as HTMLInputElement[];
    expect(boxes).toHaveLength(6);
    act(() => button("Confirm").click());
    await flush();
    // Not enough digits yet: nothing sent.
    expect(confirmContactChange).not.toHaveBeenCalled();
  });

  it("goes straight to the code when a change is already waiting, and can cancel it", async () => {
    ownProfile = { ...ownProfile, pendingPhone: "2348032222222" };
    render();
    expect(host.textContent).toContain("Waiting for the code sent to +234 803 222 2222");
    act(() => button("Enter code").click());
    expect(document.body.textContent).toContain("We texted a code to +234 803 222 2222");
    act(() => button("Cancel this change").click());
    await flush();
    expect(cancelContactChange).toHaveBeenCalledWith("phone");
  });
});
