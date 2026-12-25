import { RiderDocumentState } from "@/services";

import {
  DOCUMENT_STATE_LABEL,
  dateInputValue,
  documentKeyFromName,
  documentStateTone,
  parseReminderDays,
  reminderDaysLabel,
} from "./rider-documents";

describe("rider documents helpers", () => {
  it("labels and colours every state", () => {
    for (const state of Object.values(RiderDocumentState)) expect(DOCUMENT_STATE_LABEL[state]).toBeTruthy();
    expect(documentStateTone(RiderDocumentState.VALID)).toBe("success");
    expect(documentStateTone(RiderDocumentState.EXPIRED)).toBe("danger");
    expect(documentStateTone(RiderDocumentState.PENDING_REVIEW)).toBe("info");
    expect(documentStateTone(RiderDocumentState.NEEDS_EXPIRY)).toBe("warning");
  });

  it("reads reminder days, largest first without repeats", () => {
    expect(parseReminderDays("7, 30 1,30")).toEqual({ days: [30, 7, 1] });
    expect(parseReminderDays("")).toEqual({ error: "Give at least one day" });
    expect(parseReminderDays("7, 0")).toHaveProperty("error");
    expect(parseReminderDays("2.5")).toHaveProperty("error");
    expect(parseReminderDays("1 2 3 4 5 6 7")).toEqual({ error: "Six reminders at most" });
  });

  it("describes reminder days", () => {
    expect(reminderDaysLabel([30, 7, 1])).toBe("30, 7 and 1 days before");
    expect(reminderDaysLabel([1])).toBe("1 day before");
    expect(reminderDaysLabel([14])).toBe("14 days before");
    expect(reminderDaysLabel([])).toBe("No reminders");
  });

  it("turns an ISO date into a date input value", () => {
    expect(dateInputValue("2027-06-30T00:00:00.000Z")).toBe("2027-06-30");
    expect(dateInputValue(null)).toBe("");
  });

  it("makes a key from a name", () => {
    expect(documentKeyFromName("LASDRI card")).toBe("lasdri-card");
    expect(documentKeyFromName("  Rider's permit (2027) ")).toBe("rider-s-permit-2027");
  });
});
