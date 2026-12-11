import { NextRequest } from "next/server";

import { STORAGE } from "./constant";
import { middleware } from "./middleware";

const visit = (path: string, signedIn = false) => {
  const request = new NextRequest(new URL(path, "https://admin.test"));
  if (signedIn) request.cookies.set(STORAGE.accessToken, "token");
  return middleware(request);
};
const redirectedTo = (response: Response) => response.headers.get("location");

describe("middleware", () => {
  it("lets a team invitation link open whether or not anyone is signed in", () => {
    expect(redirectedTo(visit("/invite?token=abc"))).toBeNull();
    expect(redirectedTo(visit("/invite?token=abc", true))).toBeNull();
  });

  it("still sends a signed-out visitor to sign in, keeping where they were going", () => {
    expect(redirectedTo(visit("/dashboard/settings?tab=team"))).toBe(
      "https://admin.test/auth/login?redirect=%2Fdashboard%2Fsettings%3Ftab%3Dteam",
    );
  });

  it("only opens the invite page itself, not paths that start like it", () => {
    expect(redirectedTo(visit("/invites-admin"))).toContain("/auth/login");
  });
});
