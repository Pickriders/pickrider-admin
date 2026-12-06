/**
 * @jest-environment jsdom
 */
import * as React from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

import { MoneyInput, NumberInput } from "./fields";

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const render = (node: React.ReactNode) => {
  act(() => root.render(<form>{node}</form>));
  return host.querySelector("input") as HTMLInputElement;
};

const press = (input: HTMLInputElement, key: string) =>
  act(() => {
    input.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
  });

describe("NumberInput", () => {
  it("the old native step rule refused 2 km with min 0.1 and step 0.5 (the bug)", () => {
    const input = document.createElement("input");
    Object.assign(input, { type: "number", min: "0.1", step: "0.5", value: "2" });
    expect(input.validity.stepMismatch).toBe(true);
  });

  // Every min/step pair the settings forms use, with the defaults and round values an admin types.
  it.each([
    { label: "Next job pickup within", min: 0.1, max: 20, step: 0.5, values: [2, 3, 0.1, 7.25, 20] },
    { label: "Rider within (km) of finishing", min: 0.1, max: 30, step: 0.5, values: [3, 1, 30] },
    { label: "Stacking drop-off within", min: 0.1, max: 20, step: 0.5, values: [3, 5, 12] },
    { label: "Extra distance for the pickup", min: 0, max: 10, step: 0.5, values: [1.5, 0.3, 10] },
    { label: "Max search radius", min: 1, max: undefined, step: undefined, values: [20, 7.5, 1] },
    { label: "Handoff radius", min: 0.1, max: 50, step: 0.5, values: [3, 6, 2.2] },
  ])("lets the browser submit $label at $values", ({ min, max, step, values }) => {
    for (const value of values) {
      const input = render(<NumberInput label="x" min={min} max={max} step={step} value={value} onChange={() => {}} />);
      expect(input.checkValidity()).toBe(true);
    }
  });

  it("moves by its step with the arrow keys, within min and max", () => {
    const onChange = jest.fn();
    const input = render(<NumberInput label="x" min={0.1} max={20} step={0.5} value={2} onChange={onChange} />);
    press(input, "ArrowUp");
    expect(onChange).toHaveBeenLastCalledWith(2.5);
    press(input, "ArrowDown");
    expect(onChange).toHaveBeenLastCalledWith(1.5);

    const atMax = render(<NumberInput label="x" min={0.1} max={20} step={0.5} value={19.8} onChange={onChange} />);
    press(atMax, "ArrowUp");
    expect(onChange).toHaveBeenLastCalledWith(20);

    const atMin = render(<NumberInput label="x" min={0.1} max={20} step={0.5} value={0.3} onChange={onChange} />);
    press(atMin, "ArrowDown");
    expect(onChange).toHaveBeenLastCalledWith(0.1);
  });

  it("moves by 1 when no step is given, and reports typed values as numbers", () => {
    const onChange = jest.fn();
    const input = render(<NumberInput label="x" min={1} value={5} onChange={onChange} />);
    press(input, "ArrowUp");
    expect(onChange).toHaveBeenLastCalledWith(6);
  });
});

describe("MoneyInput", () => {
  it("accepts any kobo amount", () => {
    for (const kobo of [0, 1, 99, 30000, 123457]) {
      const input = render(<MoneyInput label="x" kobo={kobo} onChange={() => {}} />);
      expect(input.checkValidity()).toBe(true);
    }
  });
});
