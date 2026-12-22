import { describe, expect, it } from "vitest";
import { clientDetailsErrors, parseClientDetails } from "@/lib/client-details";

const good = {
  clientName: "Ana Anić",
  phone: "061 234 5678",
  email: "ana@example.com",
};

describe("client details", () => {
  it("names every field that is wrong", () => {
    expect(clientDetailsErrors(good)).toEqual({});
    expect(
      Object.keys(clientDetailsErrors({ clientName: " ", phone: "", email: "" })),
    ).toEqual(["clientName", "phone", "email"]);
    expect(
      Object.keys(clientDetailsErrors({ ...good, phone: "12", email: "ana@" })),
    ).toEqual(["phone", "email"]);
  });

  it("reads back only whole, valid details", () => {
    expect(parseClientDetails(JSON.stringify(good))).toEqual(good);
    expect(parseClientDetails(null)).toBeNull();
    expect(parseClientDetails("{")).toBeNull();
    expect(parseClientDetails("null")).toBeNull();
    expect(parseClientDetails(JSON.stringify({ ...good, phone: 5 }))).toBeNull();
  });
});
