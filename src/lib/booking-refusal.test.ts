import { describe, expect, it } from "vitest";
import {
  ALREADY_BOOKED_MESSAGE,
  bookingRefusal,
  SLOT_TAKEN_MESSAGE,
} from "@/lib/booking-refusal";

const duplicate = (index: string) => ({
  code: "23505",
  message: `duplicate key value violates unique constraint "${index}"`,
});

describe("what a client is told when a booking was not saved", () => {
  it("never says it is booked for the same name and email", () => {
    expect(
      bookingRefusal(duplicate("appointments_email_start_active_key")),
    ).toEqual({ ok: false, error: ALREADY_BOOKED_MESSAGE });
  });

  it("treats the same request sent twice as saved", () => {
    expect(bookingRefusal(duplicate("appointments_pkey"))).toEqual({
      ok: true,
      confirmed: false,
    });
  });

  it("says the time is taken when somebody else was first", () => {
    const taken = { ok: false, error: SLOT_TAKEN_MESSAGE };
    expect(bookingRefusal({ code: "P0001", message: "slot_taken" })).toEqual(taken);
    expect(
      bookingRefusal(duplicate("appointments_staff_start_active_key")),
    ).toEqual(taken);
  });

  it("leaves other failures to the caller", () => {
    expect(bookingRefusal({ code: "57014", message: "timeout" })).toBeNull();
  });
});
