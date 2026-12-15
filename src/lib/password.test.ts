import { describe, expect, it } from "vitest";
import { decodeAdminSession, encodeAdminSession } from "@/lib/admin-cookie";
import {
  generateLinkCode,
  generatePassword,
  hashPassword,
  verifyPassword,
} from "@/lib/password";

describe("password", () => {
  it("verifies the password it hashed and no other", async () => {
    const hash = await hashPassword("k7m4-xq9p-t2ra");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("k7m4-xq9p-t2ra", hash)).toBe(true);
    expect(await verifyPassword("k7m4-xq9p-t2rb", hash)).toBe(false);
    expect(await verifyPassword("", hash)).toBe(false);
  });

  it("salts: the same password hashes differently each time", async () => {
    expect(await hashPassword("ista-lozinka")).not.toBe(
      await hashPassword("ista-lozinka"),
    );
  });

  it("rejects a missing or malformed stored hash", async () => {
    expect(await verifyPassword("x", null)).toBe(false);
    expect(await verifyPassword("x", "")).toBe(false);
    expect(await verifyPassword("x", "plain-text")).toBe(false);
    expect(await verifyPassword("x", "scrypt$abc$def")).toBe(false);
    expect(await verifyPassword("x", "md5$abc$def")).toBe(false);
  });

  it("generates readable passwords and distinct link codes", () => {
    const password = generatePassword();
    expect(password).toMatch(/^[a-hjkmnp-z2-9]{4}-[a-hjkmnp-z2-9]{4}-[a-hjkmnp-z2-9]{4}$/);
    expect(generatePassword()).not.toBe(password);
    const code = generateLinkCode();
    expect(code).toMatch(/^[A-Za-z0-9_-]{24}$/);
    expect(generateLinkCode()).not.toBe(code);
  });
});

describe("admin cookie value", () => {
  const salon = "3f2b8c1e-5d47-4a9b-8e21-7c6d5a4b3f10";

  it("round-trips role and salon", () => {
    expect(decodeAdminSession(encodeAdminSession("owner", salon))).toEqual({
      role: "owner",
      workspaceId: salon,
    });
    expect(decodeAdminSession(encodeAdminSession("guest", salon))?.role).toBe(
      "guest",
    );
  });

  it("rejects the old format and anything malformed", () => {
    // Cookies from before salons were told apart carried the role alone.
    expect(decodeAdminSession("owner")).toBeNull();
    expect(decodeAdminSession("owner:not-a-uuid")).toBeNull();
    expect(decodeAdminSession(`root:${salon}`)).toBeNull();
    expect(decodeAdminSession(`owner:${salon}:extra`)).toBeNull();
    expect(decodeAdminSession(null)).toBeNull();
  });
});
