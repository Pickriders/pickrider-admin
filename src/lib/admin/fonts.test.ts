/**
 * @jest-environment jsdom
 */
import { applyFont, FONTS, googleFontHref, loadFont } from "./fonts";

const fontLinks = () => document.head.querySelectorAll("link[data-admin-font]");

describe("admin fonts", () => {
  afterEach(() => {
    document.head.innerHTML = "";
    document.documentElement.style.removeProperty("--admin-font");
  });

  it("asks Google only for the one family picked, never for the self-hosted ones", () => {
    expect(googleFontHref("inter")).toBe(
      "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap",
    );
    expect(googleFontHref("default")).toBeNull();
    expect(googleFontHref("faktum")).toBeNull();
    expect(googleFontHref("unknown")).toBeNull();
  });

  it("covers every Google family on the list", () => {
    const google = FONTS.filter((font) => "google" in font);
    expect(google).toHaveLength(15);
    for (const font of google) expect(googleFontHref(font.id)).toContain("&display=swap");
  });

  it("adds a family's stylesheet once, however often it is applied", () => {
    applyFont("rubik");
    applyFont("rubik");
    loadFont("rubik");

    expect(fontLinks()).toHaveLength(1);
    expect((fontLinks()[0] as HTMLLinkElement).href).toBe(googleFontHref("rubik"));
    expect(document.documentElement.style.getPropertyValue("--admin-font")).toBe("Rubik, sans-serif");
  });

  it("loads nothing for the default font", () => {
    applyFont("default");
    applyFont(null);

    expect(fontLinks()).toHaveLength(0);
    expect(document.documentElement.style.getPropertyValue("--admin-font")).toContain("Urbanist");
  });
});
