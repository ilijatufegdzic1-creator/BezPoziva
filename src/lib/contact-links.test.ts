import { describe, expect, it } from "vitest";
import { contactLinks } from "@/lib/contact-links";

describe("contactLinks", () => {
  it("returns nothing when no phone is set", () => {
    expect(contactLinks(undefined)).toBeNull();
    expect(contactLinks("  ")).toBeNull();
    expect(contactLinks("123")).toBeNull();
  });

  it("turns a local Serbian number into international links", () => {
    expect(contactLinks("060 123 4567")).toEqual({
      display: "060 123 4567",
      tel: "tel:+381601234567",
      viber: "viber://chat?number=%2B381601234567",
      whatsapp: "https://wa.me/381601234567",
    });
  });

  it("keeps a number that is already international", () => {
    expect(contactLinks("+381 60/123-4567")?.tel).toBe("tel:+381601234567");
    expect(contactLinks("00381601234567")?.whatsapp).toBe("https://wa.me/381601234567");
  });
});
