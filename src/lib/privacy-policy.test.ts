import { describe, expect, it } from "vitest";
import {
  demoPolicy,
  marketingPolicy,
  type PolicySection,
  salonPolicy,
} from "@/lib/privacy-policy";

const textOf = (sections: PolicySection[]) =>
  sections
    .flatMap((item) => [
      item.title,
      ...(item.paragraphs ?? []),
      ...(item.items ?? []),
    ])
    .join("\n");

describe("privacy policy", () => {
  it("names the salon and how to reach it", () => {
    const text = textOf(
      salonPolicy({
        name: "Nokti Mila Marić",
        phone: "061 234 5678",
        email: "mila@luna.rs",
      }),
    );
    expect(text).toContain("Nokti Mila Marić (telefon: 061 234 5678, email: mila@luna.rs)");
    expect(text).toContain("12 meseci od poslednjeg termina");
  });

  it("leaves out what the salon has not filled in", () => {
    const text = textOf(salonPolicy({ name: "Luna", address: " ", phone: "" }));
    expect(text).toContain("koristi Luna.");
    expect(text).not.toMatch(/\((adresa|telefon|email|\))/);
    expect(text).toContain("Javite se salonu lično ili telefonom.");
  });

  it("asks nobody for company numbers", () => {
    const all = [salonPolicy, demoPolicy, marketingPolicy]
      .map((policy) => textOf(policy({ name: "Luna", phone: "061 234 5678" })))
      .join("\n");
    expect(all).not.toMatch(/PIB|matični|APR/i);
  });

  it("tells everybody about their rights and the Commissioner", () => {
    for (const policy of [salonPolicy, demoPolicy, marketingPolicy]) {
      const text = textOf(policy({ name: "Luna" }));
      expect(text).toContain("najkasnije za 30 dana");
      expect(text).toContain("poverenik.rs");
    }
  });
});
