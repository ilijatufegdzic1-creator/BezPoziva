import { describe, expect, it } from "vitest";
import {
  isSalonSubdomain,
  isValidSlug,
  lookupHostFor,
  normalizeHost,
  parseCustomDomain,
  slugHost,
  slugify,
} from "@/lib/tenant-host";

describe("normalizeHost", () => {
  it("lower-cases and drops port, trailing dot and www", () => {
    expect(normalizeHost("WWW.MojSalon.rs:443")).toBe("mojsalon.rs");
    expect(normalizeHost("luna.bezpoziva.rs.")).toBe("luna.bezpoziva.rs");
    expect(normalizeHost("luna.localhost:3000")).toBe("luna.localhost");
  });

  it("takes the first host of a forwarded list", () => {
    expect(normalizeHost("luna.bezpoziva.rs, proxy.internal")).toBe(
      "luna.bezpoziva.rs",
    );
  });

  it("returns an empty string for anything that is not a host name", () => {
    expect(normalizeHost(null)).toBe("");
    expect(normalizeHost("")).toBe("");
    expect(normalizeHost("[::1]:3000")).toBe("");
    expect(normalizeHost("evil host/path")).toBe("");
  });
});

describe("slugs", () => {
  it("turns a salon name into an address", () => {
    expect(slugify("Studio Šik & Co")).toBe("studio-sik-co");
    expect(slugify("  Đurđa Žana Čačak  ")).toBe("djurdja-zana-cacak");
    expect(slugify("Salon Élan")).toBe("salon-elan");
  });

  it("keeps a long name within the limit without a trailing dash", () => {
    const slug = slugify(`${"a".repeat(39)} salon`);
    expect(slug).toBe("a".repeat(39));
    expect(isValidSlug(slug)).toBe(true);
  });

  it("accepts plain slugs and rejects reserved or malformed ones", () => {
    expect(isValidSlug("studio-luna")).toBe(true);
    expect(isValidSlug("a")).toBe(true);
    expect(isValidSlug("www")).toBe(false);
    expect(isValidSlug("frizer-demo")).toBe(false);
    expect(isValidSlug("-luna")).toBe(false);
    expect(isValidSlug("luna-")).toBe(false);
    expect(isValidSlug("Luna")).toBe(false);
    expect(isValidSlug("luna.salon")).toBe(false);
    expect(isValidSlug("")).toBe(false);
  });

  it("builds the address under our domain", () => {
    expect(slugHost("luna")).toBe("luna.bezpoziva.rs");
    expect(isSalonSubdomain("luna.bezpoziva.rs")).toBe(true);
    expect(isSalonSubdomain("bezpoziva.rs")).toBe(false);
    expect(isSalonSubdomain("mojsalon.rs")).toBe(false);
  });
});

describe("parseCustomDomain", () => {
  it("accepts a domain however it was typed", () => {
    expect(parseCustomDomain("https://www.MojSalon.rs/")).toBe("mojsalon.rs");
    expect(parseCustomDomain(" salon.co.rs/zakazi?x=1 ")).toBe("salon.co.rs");
  });

  it("rejects what is not a domain", () => {
    expect(parseCustomDomain("mojsalon")).toBe("");
    expect(parseCustomDomain("moj salon.rs")).toBe("");
    expect(parseCustomDomain("salon..rs")).toBe("");
    expect(parseCustomDomain("")).toBe("");
  });
});

describe("lookupHostFor", () => {
  it("reads <slug>.localhost as the salon's address in development", () => {
    expect(lookupHostFor("luna.localhost", true)).toBe("luna.bezpoziva.rs");
    expect(lookupHostFor("frizer-demo.localhost", true)).toBe(
      "frizer-demo.bezpoziva.rs",
    );
  });

  it("leaves hosts alone otherwise", () => {
    expect(lookupHostFor("luna.localhost", false)).toBe("luna.localhost");
    expect(lookupHostFor("a.b.localhost", true)).toBe("a.b.localhost");
    expect(lookupHostFor("localhost", true)).toBe("localhost");
    expect(lookupHostFor("mojsalon.rs", true)).toBe("mojsalon.rs");
  });
});
