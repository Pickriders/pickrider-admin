/**
 * @jest-environment jsdom
 */
import * as React from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

const replace = jest.fn();
let search = new URLSearchParams();
const useRiderMonthlyStats = jest.fn();
const downloadCard = jest.fn((..._args: unknown[]) => Promise.resolve());

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push: jest.fn() }),
  usePathname: () => "/rider-stats",
  useSearchParams: () => search,
}));
jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock("@/lib/admin/hooks", () => ({
  useRiderMonthlyStats: (query: unknown) => useRiderMonthlyStats(query),
}));
jest.mock("@/lib/admin/rider-cards", () => ({
  ...jest.requireActual("@/lib/admin/rider-cards"),
  downloadCard: (...args: unknown[]) => downloadCard(...args),
}));

// eslint-disable-next-line import/first
import { RiderStatsView } from "./rider-stats-view";

const rider = (rank: number, name: string, over: Record<string, unknown> = {}) => ({
  rank,
  riderId: `r${rank}`,
  name,
  photo: rank === 1 ? "https://res.cloudinary.com/demo/r1.jpg" : undefined,
  deliveries: 40 - rank,
  distanceKm: 300 - rank * 10,
  timedDeliveries: 30,
  medianMins: 15 + rank,
  completionRate: 99 - rank,
  cancellations: 0,
  releases: rank - 1,
  handoffs: 0,
  rating: 4.8,
  ratingCount: 12,
  ...over,
});

const stats = {
  month: "2026-11",
  from: "2026-10-31T23:00:00.000Z",
  to: "2026-11-30T23:00:00.000Z",
  complete: true,
  stateCode: "EN",
  minDeliveries: 5,
  ridersRanked: 2,
  states: [
    { code: "EN", name: "Enugu" },
    { code: "LA", name: "Lagos" },
  ],
  fastest: [rider(1, "Chidi O."), rider(2, "Ada N.")],
  mostKm: [rider(1, "Bayo K.")],
  mostDeliveries: [],
  mostReliable: [],
  generatedAt: "2026-12-10T10:00:00.000Z",
};

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  // jsdom has no element scrolling; the tab row (ScrollRow) scrolls the active tab into view.
  HTMLElement.prototype.scrollTo = jest.fn() as unknown as HTMLElement["scrollTo"];
  search = new URLSearchParams("month=2026-11&state=EN");
  useRiderMonthlyStats.mockReturnValue({ data: stats, isLoading: false, isError: false });
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const render = () => act(() => root.render(<RiderStatsView />));

describe("RiderStatsView", () => {
  it("asks for the month and state in the URL and lists the category's top riders", () => {
    render();
    expect(useRiderMonthlyStats).toHaveBeenCalledWith({ month: "2026-11", stateCode: "EN" });
    const text = host.textContent ?? "";
    expect(text).toContain("Fastest riders, November 2026");
    expect(text).toContain("Enugu.");
    expect(text).toContain("Riders need 5 deliveries");
    expect(text).toContain("Chidi O.");
    expect(text).toContain("16 min");
    expect(text).toContain("Ada N.");
    expect(host.querySelector("a[href='/couriers/r1']")).not.toBeNull();
    const options = Array.from(host.querySelectorAll("select option")).map((o) => o.textContent);
    expect(options).toEqual(["All states", "Enugu", "Lagos"]);
  });

  it("switches category from the tab in the URL", () => {
    search = new URLSearchParams("month=2026-11&tab=km");
    render();
    expect(host.textContent).toContain("Most kilometres");
    expect(host.textContent).toContain("Bayo K.");
    expect(host.textContent).toContain("290 km");
  });

  it("falls back to the current month for a bad month in the URL", () => {
    search = new URLSearchParams("month=2099-01");
    render();
    const query = useRiderMonthlyStats.mock.calls.at(-1)?.[0] as { month: string; stateCode?: string };
    expect(query.month).toMatch(/^\d{4}-\d{2}$/);
    expect(query.month).not.toBe("2099-01");
    expect(query.stateCode).toBeUndefined();
  });

  it("puts a new month and state in the URL", () => {
    render();
    const select = host.querySelector("select") as HTMLSelectElement;
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")?.set;
      setter?.call(select, "LA");
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(replace).toHaveBeenCalledWith("/rider-stats?month=2026-11&state=LA", { scroll: false });
  });

  it("downloads the category card and a rider's card", async () => {
    render();
    const categoryButton = Array.from(host.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Download card"),
    ) as HTMLButtonElement;
    await act(async () => categoryButton.click());
    expect(downloadCard).toHaveBeenLastCalledWith(
      "pickriders-fastest-2026-11-enugu.png",
      expect.any(Function),
      stats.fastest,
    );

    const riderButton = host.querySelector('button[aria-label="Download Ada N.\'s card"]') as HTMLButtonElement;
    await act(async () => riderButton.click());
    expect(downloadCard).toHaveBeenLastCalledWith("pickriders-fastest-2026-11-enugu-ada-n.png", expect.any(Function), [
      stats.fastest[1],
    ]);
  });

  it("shows an empty state, and no download, when nobody ranked", () => {
    search = new URLSearchParams("month=2026-11&tab=reliable");
    render();
    expect(host.textContent).toContain("No riders ranked yet");
    const button = Array.from(host.querySelectorAll("button")).find((b) => b.textContent?.includes("Download card"));
    expect(button?.disabled).toBe(true);
  });

  it("shows the error with a retry", () => {
    const refetch = jest.fn();
    useRiderMonthlyStats.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error("x"),
      refetch,
    });
    render();
    const retry = Array.from(host.querySelectorAll("button")).find(
      (b) => b.textContent === "Try again",
    ) as HTMLButtonElement;
    act(() => retry.click());
    expect(refetch).toHaveBeenCalled();
  });
});
