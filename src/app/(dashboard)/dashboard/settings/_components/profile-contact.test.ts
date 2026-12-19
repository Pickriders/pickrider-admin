import { contactError, displayPhone, nameError } from "./profile-contact";

describe("profile contact rules", () => {
  it("shows Nigerian numbers the readable way, anything else with a +", () => {
    expect(displayPhone("2348031234567")).toBe("+234 803 123 4567");
    expect(displayPhone("447911123456")).toBe("+447911123456");
    expect(displayPhone(null)).toBe("");
  });

  it("checks names the way the server does", () => {
    expect(nameError("Ada", "first")).toBeNull();
    expect(nameError("O'Neil-Eze", "last")).toBeNull();
    expect(nameError("Chídí", "first")).toBeNull();
    expect(nameError("   ", "first")).toBe("Enter your first name.");
    expect(nameError("Ada2", "first")).toBe("Use letters, spaces, apostrophes or hyphens.");
    expect(nameError("a".repeat(51), "last")).toBe("Keep it under 50 characters.");
  });

  it("catches an obviously wrong or unchanged email before sending a code", () => {
    expect(contactError("email", "new@pickriders.com", "ada@pickriders.com")).toBeNull();
    expect(contactError("email", "", "ada@pickriders.com")).toBe("Enter the new email address.");
    expect(contactError("email", "not-an-email", null)).toBe("That doesn't look like an email address.");
    expect(contactError("email", " ADA@pickriders.com ", "ada@pickriders.com")).toBe("That is already your email.");
  });

  it("catches an obviously wrong or unchanged phone, in any usual spelling", () => {
    expect(contactError("phone", "0803 222 2222", "2348031111111")).toBeNull();
    expect(contactError("phone", "123", null)).toBe("That doesn't look like a phone number.");
    expect(contactError("phone", "08031111111", "2348031111111")).toBe("That is already your number.");
    expect(contactError("phone", "+234 803 111 1111", "2348031111111")).toBe("That is already your number.");
  });
});
