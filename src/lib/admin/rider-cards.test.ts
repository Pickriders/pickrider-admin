import {
  CARD_HEIGHT,
  CARD_WIDTH,
  CATEGORY_META,
  RIDER_CATEGORIES,
  cardFileName,
  currentLagosMonth,
  drawCategoryCard,
  drawLogo,
  drawRiderCard,
  fitText,
  initials,
  metricText,
  monthFromParam,
  monthLabel,
  safePhotoUrl,
  supportingText,
  type CardCanvas,
  type CardEntry,
} from "./rider-cards";
import { LOGO_BOX, LOGO_MARK_PATH, LOGO_WORDMARK_PATH } from "./pickriders-logo";

const entry = (over: Partial<CardEntry> = {}): CardEntry => ({
  rank: 1,
  riderId: "r1",
  name: "Chidi O.",
  photo: "https://res.cloudinary.com/demo/chidi.jpg",
  deliveries: 42,
  distanceKm: 318.4,
  medianMins: 18.5,
  completionRate: 97.6,
  rating: 4.83,
  ...over,
});

/** A 2D context that records what is drawn; text is ~20px a character. */
function recorder() {
  const texts: string[] = [];
  const images: unknown[] = [];
  const ctx = {
    fillStyle: "",
    font: "",
    textAlign: "left",
    textBaseline: "alphabetic",
    fillRect: jest.fn(),
    fillText: jest.fn((text: string) => texts.push(text)),
    measureText: jest.fn((text: string) => ({ width: text.length * 20 })),
    beginPath: jest.fn(),
    arc: jest.fn(),
    fill: jest.fn(),
    save: jest.fn(),
    restore: jest.fn(),
    clip: jest.fn(),
    drawImage: jest.fn((image: unknown) => images.push(image)),
    moveTo: jest.fn(),
    lineTo: jest.fn(),
    quadraticCurveTo: jest.fn(),
    closePath: jest.fn(),
    rect: jest.fn(),
    translate: jest.fn(),
    scale: jest.fn(),
    globalAlpha: 1,
    createRadialGradient: jest.fn(() => ({ addColorStop: jest.fn() })),
    createLinearGradient: jest.fn(() => ({ addColorStop: jest.fn() })),
  };
  return { ctx: ctx as unknown as CardCanvas, texts, images, raw: ctx };
}

describe("rider cards", () => {
  describe("metricText", () => {
    it("shows each category's number with its unit", () => {
      expect(metricText("fastest", entry())).toBe("18.5 min");
      expect(metricText("fastest", entry({ medianMins: 20 }))).toBe("20 min");
      expect(metricText("fastest", entry({ medianMins: null }))).toBe("-");
      expect(metricText("mostKm", entry())).toBe("318.4 km");
      expect(metricText("mostKm", entry({ distanceKm: 1200 }))).toBe("1,200 km");
      expect(metricText("mostDeliveries", entry())).toBe("42 deliveries");
      expect(metricText("mostDeliveries", entry({ deliveries: 1 }))).toBe("1 delivery");
      expect(metricText("mostReliable", entry())).toBe("97.6%");
      expect(metricText("mostReliable", entry({ completionRate: 100 }))).toBe("100%");
    });
  });

  describe("supportingText", () => {
    it("adds context without repeating the headline number", () => {
      expect(supportingText("fastest", entry())).toBe("median, 42 deliveries");
      expect(supportingText("mostKm", entry())).toBe("42 deliveries, 4.8 rating");
      expect(supportingText("mostDeliveries", entry())).toBe("318.4 km, 4.8 rating");
      expect(supportingText("mostReliable", entry({ rating: null }))).toBe("42 deliveries");
    });
  });

  it("names months and file names for sharing", () => {
    expect(monthLabel("2026-11")).toBe("November 2026");
    expect(monthLabel("nonsense")).toBe("nonsense");
    expect(cardFileName("fastest", "2026-11", "Enugu")).toBe("pickriders-fastest-2026-11-enugu.png");
    expect(cardFileName("mostReliable", "2026-11", null, "Chidi O.")).toBe("pickriders-reliable-2026-11-chidi-o.png");
  });

  it("reads the month from the URL, falling back to the current Lagos month", () => {
    const now = new Date("2026-12-10T10:00:00Z");
    expect(monthFromParam("2026-11", now)).toBe("2026-11");
    expect(monthFromParam(undefined, now)).toBe("2026-12");
    expect(monthFromParam("2027-01", now)).toBe("2026-12");
    expect(monthFromParam("2019-12", now)).toBe("2026-12");
    expect(monthFromParam("2026-13", now)).toBe("2026-12");
    expect(monthFromParam("<script>", now)).toBe("2026-12");
  });

  it("works out the current month in Lagos time", () => {
    expect(currentLagosMonth(new Date("2026-11-30T23:30:00Z"))).toBe("2026-12");
    expect(currentLagosMonth(new Date("2026-11-30T22:30:00Z"))).toBe("2026-11");
  });

  it("only fetches https photos", () => {
    expect(safePhotoUrl("https://res.cloudinary.com/x.jpg")).toBe("https://res.cloudinary.com/x.jpg");
    expect(safePhotoUrl("http://example.com/x.jpg")).toBeNull();
    expect(safePhotoUrl("javascript:alert(1)")).toBeNull();
    expect(safePhotoUrl("data:image/png;base64,AAAA")).toBeNull();
    expect(safePhotoUrl("not a url")).toBeNull();
    expect(safePhotoUrl(undefined)).toBeNull();
  });

  it("makes initials and fits text with an ellipsis", () => {
    expect(initials("Chidi O.")).toBe("CO");
    expect(initials("")).toBe("R");
    const { ctx } = recorder();
    expect(fitText(ctx, "short", 200)).toBe("short");
    expect(fitText(ctx, "a much longer name here", 200)).toBe("a much lo…");
  });

  it("has a label, a title and a URL tab for every category", () => {
    for (const category of RIDER_CATEGORIES) {
      expect(CATEGORY_META[category]).toEqual(
        expect.objectContaining({ label: expect.any(String), title: expect.any(String), tab: expect.any(String) }),
      );
    }
    expect(new Set(RIDER_CATEGORIES.map((c) => CATEGORY_META[c].tab)).size).toBe(RIDER_CATEGORIES.length);
  });

  describe("drawCategoryCard", () => {
    it("draws the brand, the month and state, and each rider's rank, name and number", () => {
      const { ctx, texts, raw } = recorder();
      const entries = [entry(), entry({ rank: 2, riderId: "r2", name: "Ada N.", medianMins: 21, photo: undefined })];
      drawCategoryCard(ctx, { category: "fastest", month: "2026-11", stateName: "Enugu", entries }, new Map());

      expect(raw.fillRect).toHaveBeenCalledWith(0, 0, CARD_WIDTH, CARD_HEIGHT);
      expect(texts).toEqual(
        expect.arrayContaining([
          "pickriders",
          "NOVEMBER 2026, ENUGU",
          "Fastest riders",
          "1",
          "Chidi O.",
          "18.5 min",
          "2",
          "Ada N.",
          "21 min",
          // No photo: initials instead.
          "AN",
          "Thank you for riding with Pickriders",
        ]),
      );
    });

    it("uses a loaded photo, and initials for a rider whose photo did not load", () => {
      const { ctx, texts, images } = recorder();
      const photo = { width: 1 } as unknown as CanvasImageSource;
      drawCategoryCard(
        ctx,
        {
          category: "mostKm",
          month: "2026-11",
          entries: [entry(), entry({ rank: 2, riderId: "r2", name: "Bayo K." })],
        },
        new Map([["r1", photo]]),
      );
      expect(images).toEqual([photo]);
      expect(texts).toContain("BK");
      expect(texts).not.toContain("CO");
      expect(texts).toContain("NOVEMBER 2026, ALL STATES");
    });

    it("says so when nobody qualified", () => {
      const { ctx, texts } = recorder();
      drawCategoryCard(ctx, { category: "mostReliable", month: "2026-11", entries: [] }, new Map());
      expect(texts).toContain("No riders qualified this month");
    });

    it("draws at most five riders", () => {
      const { ctx, texts } = recorder();
      const entries = Array.from({ length: 7 }, (_, i) =>
        entry({ rank: i + 1, riderId: `r${i}`, name: `Rider${i} X.` }),
      );
      drawCategoryCard(ctx, { category: "mostDeliveries", month: "2026-11", entries }, new Map());
      expect(texts).toContain("Rider4 X.");
      expect(texts).not.toContain("Rider5 X.");
    });
  });

  describe("drawRiderCard", () => {
    it("celebrates the winner by title, and anyone else by rank", () => {
      const winner = recorder();
      drawRiderCard(
        winner.ctx,
        { category: "fastest", month: "2026-11", stateName: "Enugu", entry: entry() },
        new Map(),
      );
      expect(winner.texts).toEqual(expect.arrayContaining(["Fastest rider", "#1", "Chidi O.", "18.5 min"]));

      const third = recorder();
      drawRiderCard(third.ctx, { category: "mostKm", month: "2026-11", entry: entry({ rank: 3 }) }, new Map());
      expect(third.texts).toEqual(expect.arrayContaining(["#3 most km", "#3", "318.4 km"]));
    });
  });

  describe("the Pickriders logo", () => {
    const realPath2D = (globalThis as { Path2D?: unknown }).Path2D;
    class FakePath2D {
      constructor(readonly d: string) {}
    }
    afterEach(() => {
      (globalThis as { Path2D?: unknown }).Path2D = realPath2D;
    });

    it("draws the real helmet and wordmark, scaled to the height asked, in its own colours", () => {
      (globalThis as { Path2D?: unknown }).Path2D = FakePath2D;
      const { ctx, raw } = recorder();
      const filled: Array<{ d: string; color: string }> = [];
      raw.fill.mockImplementation((path?: FakePath2D) => {
        if (path) filled.push({ d: path.d, color: String(raw.fillStyle) });
      });
      const width = drawLogo(ctx, 80, 66, 72, { mark: "#3FA49F", word: "#FFFFFF" });
      expect(filled).toEqual([
        { d: LOGO_MARK_PATH, color: "#3FA49F" },
        { d: LOGO_WORDMARK_PATH, color: "#FFFFFF" },
      ]);
      const scale = 72 / LOGO_BOX.height;
      expect(raw.translate).toHaveBeenCalledWith(80, 66);
      expect(raw.scale).toHaveBeenCalledWith(scale, scale);
      expect(width).toBeCloseTo(LOGO_BOX.width * scale);
      // Drawn inside save/restore, so the transform never leaks into the rest of the card.
      expect(raw.save).toHaveBeenCalledTimes(1);
      expect(raw.restore).toHaveBeenCalledTimes(1);
    });

    it("draws just the helmet when asked, as in the footer", () => {
      (globalThis as { Path2D?: unknown }).Path2D = FakePath2D;
      const { ctx, raw } = recorder();
      const filled: string[] = [];
      raw.fill.mockImplementation((path?: FakePath2D) => {
        if (path) filled.push(path.d);
      });
      const width = drawLogo(ctx, 0, 0, 44, { mark: "#3FA49F" }, true);
      expect(filled).toEqual([LOGO_MARK_PATH]);
      expect(width).toBeCloseTo((LOGO_BOX.markWidth / LOGO_BOX.height) * 44);
    });

    it("brands both cards with the logo in the header and the helmet in the footer", () => {
      (globalThis as { Path2D?: unknown }).Path2D = FakePath2D;
      for (const draw of [
        (ctx: CardCanvas) =>
          drawCategoryCard(ctx, { category: "fastest", month: "2026-11", entries: [entry()] }, new Map()),
        (ctx: CardCanvas) => drawRiderCard(ctx, { category: "fastest", month: "2026-11", entry: entry() }, new Map()),
      ]) {
        const { ctx, raw, texts } = recorder();
        const filled: string[] = [];
        raw.fill.mockImplementation((path?: FakePath2D) => {
          if (path) filled.push(path.d);
        });
        draw(ctx);
        // Watermark helmet, header lockup (helmet + wordmark), footer helmet.
        expect(filled.filter((d) => d === LOGO_MARK_PATH)).toHaveLength(3);
        expect(filled.filter((d) => d === LOGO_WORDMARK_PATH)).toHaveLength(1);
        // The logo is artwork now, not typed text.
        expect(texts).not.toContain("pickriders");
        expect(texts).toContain("Thank you for riding with Pickriders");
      }
    });

    it("writes the name instead where the canvas cannot draw paths, so a card is never unbranded", () => {
      (globalThis as { Path2D?: unknown }).Path2D = undefined;
      const { ctx, texts } = recorder();
      drawLogo(ctx, 80, 66, 72, { mark: "#3FA49F", word: "#FFFFFF" });
      expect(texts).toEqual(["pickriders"]);
    });
  });
});
