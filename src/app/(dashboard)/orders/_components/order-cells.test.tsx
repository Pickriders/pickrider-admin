/**
 * @jest-environment jsdom
 */
import * as React from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

import type { OrderRow } from "@/lib/admin/api";

import { CourierCell, PartiesLine, ReleasedChip } from "./order-cells";

const push = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
jest.mock("next/link", () => ({
  __esModule: true,
  default: ({
    children,
    href,
    prefetch: _prefetch,
    ...rest
  }: {
    children: React.ReactNode;
    href: string;
    prefetch?: boolean;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const LONG = "Oluwaseun Chukwuemeka Abdulrasheed-Okonkwo";

function order(patch: Partial<OrderRow> = {}): OrderRow {
  return {
    _id: "o1",
    orderNumber: "PK-1001",
    status: "ON_GOING",
    channel: "APP",
    user: { _id: "c1", firstname: "Ada", lastname: "Obi", phone: "2348011111111" },
    rider: {
      _id: "r1",
      firstname: LONG.split(" ")[0],
      lastname: LONG.split(" ").slice(1).join(" "),
      phone: "2348022222222",
    },
    riderReleaseCount: 2,
    createdAt: "2026-11-10T09:00:00.000Z",
    ...patch,
  } as unknown as OrderRow;
}

/** A released order's courier: the chip shares the line, the name truncates, the full name is on the title. */
describe("CourierCell with a Released chip", () => {
  let container: HTMLDivElement;
  let root: Root;
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const nameSpan = () => container.querySelector(`[title="${LONG}"]`) as HTMLSpanElement;
  const chip = () => container.querySelector("[role='link']") as HTMLSpanElement;

  it("keeps the courier and the chip on one row, with the chip unable to shrink", () => {
    act(() => root.render(<CourierCell order={order()} size={24} />));
    const row = container.querySelector("[data-testid='courier-cell']") as HTMLSpanElement;
    expect(row.className).toContain("items-center");
    expect(row.className).not.toContain("flex-col");
    // The courier takes the remaining width and may shrink to zero so the name can truncate.
    const courier = row.firstElementChild as HTMLSpanElement;
    expect(courier.className).toContain("min-w-0");
    expect(courier.className).toContain("flex-1");
    // The chips cannot shrink, so they never wrap under the name or push out of the card.
    const chips = row.lastElementChild as HTMLSpanElement;
    expect(chips.className).toContain("shrink-0");
    expect(chips.className).not.toContain("flex-wrap");
    expect(chip().className).toContain("shrink-0");
    expect(chip().className).toContain("whitespace-nowrap");
    expect(chip().textContent).toBe("Released 2x");
  });

  it("truncates the rider's name on one line and keeps the full name on the title", () => {
    act(() => root.render(<CourierCell order={order()} size={24} />));
    const name = nameSpan();
    expect(name).not.toBeNull();
    expect(name.textContent).toBe(LONG);
    expect(name.className).toContain("truncate");
    expect(name.className).toContain("block");
  });

  it("does not add the chip row when nothing was released or handed off", () => {
    act(() => root.render(<CourierCell order={order({ riderReleaseCount: 0 })} size={24} />));
    expect(container.querySelector("[data-testid='courier-cell']")).toBeNull();
    expect(container.querySelector("[role='link']")).toBeNull();
    expect(nameSpan().className).toContain("truncate");
  });

  it("opens the rider history from the chip without following the row", () => {
    act(() => root.render(<ReleasedChip order={order()} />));
    act(() => chip().click());
    expect(push).toHaveBeenCalledWith("/orders/o1#rider-history");
  });

  it("says 'Rider released' while the order waits for its next rider", () => {
    act(() => root.render(<ReleasedChip order={order({ rider: null, riderReleaseCount: 1 })} />));
    expect(chip().textContent).toBe("Rider released");
  });
});

/** The phone card's "customer -> courier" line: both halves may shrink and both names truncate. */
describe("PartiesLine", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it("gives the customer and courier halves min-w-0 so a long name truncates instead of overflowing", () => {
    act(() => root.render(<PartiesLine order={order()} />));
    const line = container.firstElementChild as HTMLSpanElement;
    expect(line.className).toContain("min-w-0");
    const [customer, , courier] = Array.from(line.children) as HTMLSpanElement[];
    expect(customer.className).toContain("min-w-0");
    expect(customer.className).toContain("flex-1");
    expect(courier.className).toContain("min-w-0");
    expect(courier.className).toContain("flex-1");
    expect((container.querySelector('[title="Ada Obi"]') as HTMLSpanElement).className).toContain("truncate");
    expect((container.querySelector(`[title="${LONG}"]`) as HTMLSpanElement).className).toContain("truncate");
    expect(container.querySelector("[role='link']")?.textContent).toBe("Released 2x");
  });
});

/** A rider who won from several bids: the bids note shares the phone's line, so the row stays two lines. */
describe("CourierCell with bids", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    push.mockClear();
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const bids = () =>
    Array.from(container.querySelectorAll("[role='link']")).find((el) => el.textContent?.includes("bid")) as
      HTMLSpanElement | undefined;

  it("puts 'won from 2 bids' on the phone's line, not on a line of its own", () => {
    act(() => root.render(<CourierCell order={order({ offersCount: 2, riderReleaseCount: 1 })} size={24} />));
    const note = bids()!;
    expect(note.textContent).toBe("won from 2 bids");
    const line = note.parentElement as HTMLSpanElement;
    expect(line.textContent).toMatch(/^\+?[\d ]+·won from 2 bids$/);
    expect(line.className).toContain("items-center");
    expect(line.className).not.toContain("flex-col");
    // The phone gives way; the note never wraps.
    expect((line.firstElementChild as HTMLSpanElement).className).toContain("truncate");
    expect(note.className).toContain("shrink-0");
    expect(note.className).toContain("whitespace-nowrap");
    // Still exactly two text lines beside the avatar: the name and this one.
    const textColumn = line.parentElement as HTMLSpanElement;
    expect(textColumn.children).toHaveLength(2);
    // The Released chip keeps its place on the courier's row.
    expect(container.querySelector("[data-testid='courier-cell']")?.textContent).toContain("Released 1x");
  });

  it("opens the bids panel from the note without following the row", () => {
    act(() => root.render(<CourierCell order={order({ offersCount: 3, riderReleaseCount: 0 })} size={24} />));
    act(() => bids()!.click());
    expect(push).toHaveBeenCalledWith("/orders/o1#bids");
  });

  it("shows the note on its own when the rider has no phone", () => {
    const noPhone = order({ offersCount: 1, riderReleaseCount: 0 });
    noPhone.rider = { ...noPhone.rider!, phone: undefined } as OrderRow["rider"];
    act(() => root.render(<CourierCell order={noPhone} size={24} />));
    const line = bids()!.parentElement as HTMLSpanElement;
    expect(line.textContent).toBe("won from 1 bid");
  });

  it("adds no note when nobody bid (not a customer-app order)", () => {
    act(() =>
      root.render(
        <CourierCell order={order({ channel: "VENDOR_STOREFRONT", offersCount: 2, riderReleaseCount: 0 })} size={24} />,
      ),
    );
    expect(bids()).toBeUndefined();
  });
});
