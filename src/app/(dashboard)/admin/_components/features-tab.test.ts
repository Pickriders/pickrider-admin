import { FeatureFlagKey } from "@/services";

import { flagHistory, groupFlagsByArea } from "./features-tab";

const flag = (over: Partial<Parameters<typeof flagHistory>[0]> = {}) => ({
  key: FeatureFlagKey.DeveloperApiBidding,
  name: "Developer API bidding",
  description: "Lets teams bid.",
  area: "Developer API",
  enabled: false,
  defaultEnabled: false,
  updatedAt: null,
  updatedBy: null,
  ...over,
});

describe("groupFlagsByArea", () => {
  it("keeps the core's order and groups by area", () => {
    const groups = groupFlagsByArea([
      flag({ area: "Developer API", name: "A" }),
      flag({ area: "Riders", name: "B" }),
      flag({ area: "Developer API", name: "C" }),
    ]);
    expect(groups.map((g) => [g.area, g.flags.map((f) => f.name)])).toEqual([
      ["Developer API", ["A", "C"]],
      ["Riders", ["B"]],
    ]);
  });

  it("is empty for no flags", () => {
    expect(groupFlagsByArea([])).toEqual([]);
  });
});

describe("flagHistory", () => {
  const format = () => "3 Dec 2026";

  it("says the default when nobody has changed the flag", () => {
    expect(flagHistory(flag(), format)).toBe("Off by default");
    expect(flagHistory(flag({ defaultEnabled: true, enabled: true }), format)).toBe("On by default");
  });

  it("names who changed it and when", () => {
    expect(
      flagHistory(flag({ enabled: true, updatedAt: "2026-12-03", updatedBy: { id: "u1", name: "Ada Obi" } }), format),
    ).toBe("Off by default. Changed by Ada Obi, 3 Dec 2026");
  });

  it("falls back when the admin has no name, or none was recorded", () => {
    expect(flagHistory(flag({ updatedAt: "2026-12-03", updatedBy: { id: "u1", name: "" } }), format)).toBe(
      "Off by default. Changed by an admin, 3 Dec 2026",
    );
    expect(flagHistory(flag({ updatedAt: "2026-12-03" }), format)).toBe("Off by default. Changed, 3 Dec 2026");
  });
});
