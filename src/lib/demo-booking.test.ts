import { describe, expect, it } from "vitest";
import { isValidEmail, isValidPhone } from "@/lib/booking";
import { demoVisitorContact } from "@/lib/demo-booking";
import { isPlaceholderEmail } from "@/lib/notify";

const FIRST = "3f2b8c1a-0000-4000-8000-000000000001";
const SECOND = "9d4e7f20-0000-4000-8000-000000000002";

describe("what a demo keeps of a visitor's contact", () => {
  it("passes as a phone and an email, but nothing is sent there", () => {
    const { phone, email } = demoVisitorContact(FIRST);
    expect(isValidPhone(phone)).toBe(true);
    expect(isValidEmail(email)).toBe(true);
    expect(isPlaceholderEmail(email)).toBe(true);
  });

  it("differs between visitors and stays the same for one booking", () => {
    expect(demoVisitorContact(FIRST)).toEqual(demoVisitorContact(FIRST));
    expect(demoVisitorContact(FIRST).email).not.toBe(
      demoVisitorContact(SECOND).email,
    );
    expect(demoVisitorContact(FIRST).phone).not.toBe(
      demoVisitorContact(SECOND).phone,
    );
  });
});
