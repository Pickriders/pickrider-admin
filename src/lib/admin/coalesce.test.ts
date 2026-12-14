import { throttleTrailing } from "./coalesce";

describe("throttleTrailing", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-12-14T10:00:00Z"));
  });
  afterEach(() => jest.useRealTimers());

  it("runs once, firstDelayMs after the first call of a quiet spell", () => {
    const fn = jest.fn();
    const run = throttleTrailing(fn, 10_000, 800);
    run();
    run();
    jest.advanceTimersByTime(799);
    expect(fn).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("folds a steady stream of calls into one run per window and is never starved", () => {
    const fn = jest.fn();
    const run = throttleTrailing(fn, 10_000, 800);
    // An event every 500ms for 30s: a restarting 800ms debounce would never fire.
    for (let t = 0; t < 30_000; t += 500) {
      run();
      jest.advanceTimersByTime(500);
    }
    jest.advanceTimersByTime(10_000);
    // Runs at 0.8s, 10.8s, 20.8s and one trailing run for the calls after that.
    expect(fn).toHaveBeenCalledTimes(4);
  });

  it("waits out the rest of the window when a call lands soon after a run", () => {
    const fn = jest.fn();
    const run = throttleTrailing(fn, 10_000, 800);
    run();
    jest.advanceTimersByTime(800);
    expect(fn).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(2_000);
    run();
    jest.advanceTimersByTime(7_999);
    expect(fn).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("cancel drops a pending run", () => {
    const fn = jest.fn();
    const run = throttleTrailing(fn, 10_000, 800);
    run();
    run.cancel();
    jest.advanceTimersByTime(20_000);
    expect(fn).not.toHaveBeenCalled();
  });
});
