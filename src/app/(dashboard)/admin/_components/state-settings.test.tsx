/**
 * @jest-environment jsdom
 */
import * as React from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

import type { CountryState } from "@/lib/admin/api";

const updateState = jest.fn((..._args: unknown[]) => Promise.resolve({}));
let states: CountryState[] = [];

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
jest.mock("@/lib/admin/use-can", () => ({ useCan: () => ({ can: () => true }) }));
jest.mock("@/lib/admin/api", () => ({
  ...jest.requireActual("@/lib/admin/api"),
  settings: { updateState: (...args: unknown[]) => updateState(...args) },
}));
jest.mock("@/lib/admin/hooks", () => ({
  useStates: () => ({ data: states, isLoading: false }),
  useCountry: () => ({ data: { _id: "ng", name: "Nigeria", config: {} } }),
  useCountries: () => ({ data: [] }),
  useDeliveryPricing: () => ({ data: undefined }),
  usePlatformSettings: () => ({ data: undefined }),
  // Runs the action straight away, like a resolved mutation.
  useAction: (fn: (vars: unknown) => unknown) => ({ mutate: (vars: unknown) => fn(vars), isPending: false }),
}));

// eslint-disable-next-line import/first
import { StateDrawer, draftFromState } from "./settings-tab";

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  updateState.mockClear();
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const state = (config: Record<string, unknown>): CountryState =>
  ({
    _id: "lagos",
    name: "Lagos",
    code: "LA",
    config,
    updatedAt: "2026-12-01T00:00:00.000Z",
  }) as unknown as CountryState;

const open = (config: Record<string, unknown>) => {
  states = [state(config)];
  act(() => root.render(<StateDrawer countryId="ng" stateId="lagos" onClose={() => {}} />));
  const form = document.getElementById("state-form") as HTMLFormElement;
  expect(form).toBeTruthy();
  return form;
};

const numberInputs = (form: HTMLFormElement) =>
  Array.from(form.querySelectorAll<HTMLInputElement>('input[type="number"]'));

const invalidFields = (form: HTMLFormElement) =>
  numberInputs(form)
    .filter((input) => !input.checkValidity())
    .map((input) => `${input.closest("label")?.textContent ?? "?"} = ${input.value} (${input.validationMessage})`);

const saveButton = () =>
  Array.from(document.querySelectorAll<HTMLButtonElement>("button")).find((b) =>
    b.textContent?.includes("Save state"),
  )!;

const press = (input: HTMLInputElement, key: string) =>
  act(() => {
    input.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
  });

const submit = async (form: HTMLFormElement) => {
  // What the browser does on Save: refuse an invalid form, otherwise submit it.
  expect(invalidFields(form)).toEqual([]);
  await act(async () => {
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
};

/** A state saved with the values from the report: whole and half kilometres everywhere. */
const SAVED = {
  basePricePerKm: 25000,
  baseFuelPrice: 65000,
  currentFuelPrice: 90000,
  percentageCharge: 15,
  serviceCharge: 20000,
  minimumOrderPrice: 150000,
  maxRidersPerQuery: 5,
  maxActiveOrders: 1,
  maxDistanceRadius: 15,
  queueOrderByDefault: true,
  stackingEnabled: true,
  maxStackedOrders: 3,
  stackDropoffRadiusKm: 4,
  stackMaxDetourKm: 2,
  nextNearbyEnabled: true,
  nextPickupRadiusKm: 2,
  nextFinishWithinKm: 5,
  locationUpdateEnabled: true,
  arrivalGateEnabled: true,
  arrivalRadiusMeters: 50,
  handoffRadiusKm: 2,
  handoffWidenRadiusKm: 5,
};

describe("State settings form", () => {
  it.each([
    ["a state that never set anything (the defaults)", {}],
    ["a state saved with whole and half kilometres", SAVED],
  ])("shows %s as valid and saves every setting", async (_name, config) => {
    const form = open(config);
    expect(numberInputs(form).length).toBeGreaterThan(25);
    expect(invalidFields(form)).toEqual([]);

    // Any edit makes it saveable; the form's own checks find nothing wrong.
    const name = form.querySelector<HTMLInputElement>("input:not([type]), input[type='text']")!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(name, "Lagos State");
      name.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(saveButton().disabled).toBe(false);

    await submit(form);
    expect(updateState).toHaveBeenCalledTimes(1);
    const [countryId, stateId, body] = updateState.mock.calls[0] as [string, string, { name: string; config: object }];
    expect([countryId, stateId, body.name]).toEqual(["ng", "lagos", "Lagos State"]);
    // Every setting the form shows goes to the API, with what was saved kept as it was.
    const expected = draftFromState(state(config)).config;
    expect(Object.keys(body.config).sort()).toEqual(Object.keys(expected).sort());
    expect(body.config).toMatchObject(config);
  });

  it("can change every number field and still save", async () => {
    const form = open(SAVED);
    const inputs = numberInputs(form);
    for (const input of inputs) {
      const before = input.value;
      press(input, "ArrowDown");
      // Fields already at their minimum stay put; move those up instead.
      if (input.value === before) press(input, "ArrowUp");
    }
    expect(invalidFields(form)).toEqual([]);
    expect(saveButton().disabled).toBe(false);

    await submit(form);
    expect(updateState).toHaveBeenCalledTimes(1);
    const body = updateState.mock.calls[0][2] as { config: Record<string, unknown> };
    expect(body.config.nextPickupRadiusKm).toBe(1.5);
    expect(body.config.stackDropoffRadiusKm).toBe(3.5);
    expect(body.config.maxDistanceRadius).toBe(14);
  });
});
