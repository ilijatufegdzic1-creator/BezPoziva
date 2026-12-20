import { describe, expect, it } from "vitest";
import { decodeStaffSession, encodeStaffSession } from "@/lib/staff-cookie";

const session = {
  employeeId: "daa448fb-e073-4d04-b5d7-2b8e256e4f20",
  workspaceId: "f4b5a0f6-ffa6-4706-8874-5f30c0ca32dd",
  mark: "Ab3_-xyzAb3_-xyz",
};

describe("staff session cookie", () => {
  it("round-trips", () => {
    expect(decodeStaffSession(encodeStaffSession(session))).toEqual(session);
  });

  it("rejects anything of another shape", () => {
    expect(decodeStaffSession("")).toBeNull();
    expect(decodeStaffSession(null)).toBeNull();
    expect(decodeStaffSession(`owner:${session.workspaceId}`)).toBeNull();
    expect(
      decodeStaffSession(`x:${session.workspaceId}:${session.mark}`),
    ).toBeNull();
    expect(
      decodeStaffSession(`${session.employeeId}:${session.workspaceId}:short`),
    ).toBeNull();
    expect(
      decodeStaffSession(`${encodeStaffSession(session)}:extra`),
    ).toBeNull();
  });
});
