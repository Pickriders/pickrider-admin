import { DEFAULT_VERIFIED_WINDOW, VERIFIED_WINDOWS, ratingDisplay, verifiedLabel, verifiedWindow } from "./lib";

describe("rider rating on the leaderboard", () => {
  it("shows the average to one decimal with the review count", () => {
    expect(ratingDisplay({ average: 4.8333, count: 12 })).toEqual({
      average: "4.8",
      reviews: "12",
      caption: "4.8 out of 5 from 12 ratings",
    });
    expect(ratingDisplay({ average: 5, count: 1 })).toEqual({
      average: "5.0",
      reviews: "1",
      caption: "5.0 out of 5 from 1 rating",
    });
    expect(ratingDisplay({ average: 3.95, count: 1200 })).toEqual({
      average: "4.0",
      reviews: "1,200",
      caption: "4.0 out of 5 from 1,200 ratings",
    });
  });

  it("is empty when the API does not send a rating yet", () => {
    expect(ratingDisplay(undefined)).toBeNull();
    expect(ratingDisplay(null)).toBeNull();
  });

  it("is empty when the rider has no reviews, whatever the average says", () => {
    expect(ratingDisplay({ average: 0, count: 0 })).toBeNull();
    expect(ratingDisplay({ average: null, count: 0 })).toBeNull();
    expect(ratingDisplay({ average: null, count: 3 })).toBeNull();
    expect(ratingDisplay({ average: Number.NaN, count: 3 })).toBeNull();
  });
});

describe("recently verified", () => {
  const now = new Date("2026-12-15T10:00:00Z"); // 11:00 in Lagos

  it("says how long ago the licence was approved, in Lagos calendar days", () => {
    expect(verifiedLabel("2026-12-15T07:00:00Z", "APPROVAL", now)).toBe("Verified today");
    // 23:30 Lagos the day before is yesterday, though under 24 hours ago.
    expect(verifiedLabel("2026-12-14T22:30:00Z", "APPROVAL", now)).toBe("Verified yesterday");
    expect(verifiedLabel("2026-12-12T09:00:00Z", undefined, now)).toBe("Verified 3 days ago");
    expect(verifiedLabel("2026-11-16T09:00:00Z", "AUDIT_LOG", now)).toBe("Verified 29 days ago");
  });

  it("shows the date once it is a month old, and 'by' for an estimated time", () => {
    expect(verifiedLabel("2026-11-01T09:00:00Z", "APPROVAL", now)).toMatch(/^Verified 1 Nov 2026$/);
    expect(verifiedLabel("2026-12-12T09:00:00Z", "ESTIMATED", now)).toMatch(/^Verified by 12 Dec 2026$/);
  });

  it("is empty with no time on file, and never says 'in the future'", () => {
    expect(verifiedLabel(undefined)).toBe("");
    expect(verifiedLabel("not a date")).toBe("");
    expect(verifiedLabel("2026-12-16T09:00:00Z", "APPROVAL", now)).toBe("Verified today");
  });

  it("only passes a window the API accepts", () => {
    expect(verifiedWindow("30")).toBe(30);
    expect(verifiedWindow(" 7 ")).toBe(7);
    expect(verifiedWindow("365")).toBe(365);
    for (const bad of [undefined, null, "", "0", "366", "-1", "7.5", "abc", "1e2"]) {
      expect(verifiedWindow(bad)).toBeUndefined();
    }
    expect(VERIFIED_WINDOWS).toContain(DEFAULT_VERIFIED_WINDOW);
  });
});
