import { describe, expect, it } from "vitest";
import type { Appointment } from "@/lib/booking";
import {
  STAFF_PERMISSIONS_DEFAULT,
  STAFF_PRESETS,
  colleagueBlocks,
  handlesRequests,
  mayMoveAsStaff,
  ownAppointmentForStaff,
  parseStaffPermissions,
  presetOf,
  requestsForStaff,
  seesTeam,
  staffPermissionsSummary,
} from "@/lib/staff-access";

const appointment = (patch: Partial<Appointment> = {}): Appointment => ({
  id: "a1",
  clientName: "Petar Mitić",
  phone: "0601234567",
  email: "petar@example.com",
  serviceId: "s1",
  serviceIds: ["s1", "s2"],
  staffId: "e1",
  startTime: "2026-03-16T09:00:00.000Z",
  endTime: "2026-03-16T09:30:00.000Z",
  note: "Kasnim pet minuta",
  status: "confirmed",
  ...patch,
});

describe("parseStaffPermissions", () => {
  it("gives the default for an empty or broken value", () => {
    expect(parseStaffPermissions({})).toEqual(STAFF_PERMISSIONS_DEFAULT);
    expect(parseStaffPermissions(null)).toEqual(STAFF_PERMISSIONS_DEFAULT);
    expect(parseStaffPermissions("full")).toEqual(STAFF_PERMISSIONS_DEFAULT);
    expect(parseStaffPermissions([true])).toEqual(STAFF_PERMISSIONS_DEFAULT);
  });

  it("keeps valid values and ignores the rest", () => {
    const parsed = parseStaffPermissions({
      teamCalendar: "full",
      cancelMove: true,
      editHours: "yes",
      clientPhone: false,
      unknown: true,
    });
    expect(parsed.teamCalendar).toBe("full");
    expect(parsed.cancelMove).toBe(true);
    expect(parsed.clientPhone).toBe(false);
    // Not a boolean: stays at the default, which is closed.
    expect(parsed.editHours).toBe(false);
    expect(parsed).not.toHaveProperty("unknown");
  });

  it("falls back on an unknown calendar mode", () => {
    expect(parseStaffPermissions({ teamCalendar: "all" }).teamCalendar).toBe(
      STAFF_PERMISSIONS_DEFAULT.teamCalendar,
    );
  });
});

describe("presets", () => {
  it("recognises each ready-made choice", () => {
    expect(presetOf(STAFF_PRESETS.own)).toBe("own");
    expect(presetOf(STAFF_PRESETS.team)).toBe("team");
    expect(presetOf(STAFF_PRESETS.trust)).toBe("trust");
  });

  it("calls a changed mix custom", () => {
    const mixed = { ...STAFF_PRESETS.team, cancelMove: true };
    expect(presetOf(mixed)).toBeNull();
    expect(staffPermissionsSummary(mixed)).toBe("Prilagođeno");
    expect(staffPermissionsSummary(STAFF_PRESETS.team)).toBe("Tim");
  });

  it("knows when there is nothing to show about colleagues", () => {
    expect(seesTeam(STAFF_PRESETS.own)).toBe(false);
    expect(seesTeam(STAFF_PRESETS.team)).toBe(true);
    expect(
      seesTeam({ ...STAFF_PRESETS.own, teamHours: true }),
    ).toBe(true);
  });
});

describe("ownAppointmentForStaff", () => {
  it("never passes the email on", () => {
    expect(ownAppointmentForStaff(appointment(), STAFF_PRESETS.trust).email).toBe("");
  });

  it("passes the phone only when allowed", () => {
    expect(ownAppointmentForStaff(appointment(), STAFF_PRESETS.team).phone).toBe(
      "0601234567",
    );
    expect(
      ownAppointmentForStaff(appointment(), {
        ...STAFF_PRESETS.team,
        clientPhone: false,
      }).phone,
    ).toBe("");
  });
});

describe("colleagueBlocks", () => {
  const all = [
    appointment({ id: "mine", staffId: "e1" }),
    appointment({ id: "theirs", staffId: "e2" }),
    appointment({ id: "nobody", staffId: null }),
  ];

  it("shows nothing when the calendar is hidden", () => {
    expect(colleagueBlocks(all, "e1", "none")).toEqual([]);
  });

  it("shows only intervals in busy mode", () => {
    const blocks = colleagueBlocks(all, "e1", "busy");
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toEqual({
      id: "theirs",
      staffId: "e2",
      startTime: "2026-03-16T09:00:00.000Z",
      endTime: "2026-03-16T09:30:00.000Z",
      clientName: "",
      serviceIds: [],
    });
  });

  it("adds the client and services in full mode, never contact details", () => {
    const [block] = colleagueBlocks(all, "e1", "full");
    expect(block.clientName).toBe("Petar Mitić");
    expect(block.serviceIds).toEqual(["s1", "s2"]);
    expect(JSON.stringify(block)).not.toContain("0601234567");
    expect(JSON.stringify(block)).not.toContain("example.com");
    expect(JSON.stringify(block)).not.toContain("Kasnim");
  });
});

describe("requestsForStaff", () => {
  const trust = STAFF_PRESETS.trust;
  const pending = [
    appointment({ id: "mine", status: "pending" }),
    appointment({ id: "theirs", status: "pending", staffId: "e2" }),
    appointment({ id: "open", status: "pending", staffId: null }),
    appointment({
      id: "open-other-service",
      status: "pending",
      staffId: null,
      serviceIds: ["s1", "s9"],
    }),
    appointment({ id: "settled", status: "confirmed" }),
  ];
  const ids = (permissions: typeof trust) =>
    requestsForStaff(pending, "e1", ["s1", "s2"], permissions).map(
      (item) => item.id,
    );

  it("gives nothing to an employee who may answer no requests", () => {
    expect(ids(STAFF_PRESETS.team)).toEqual([]);
  });

  it("gives own requests and the open ones the employee could take", () => {
    expect(ids(trust)).toEqual(["mine", "open"]);
  });

  it("keeps open requests from one who may only reject", () => {
    expect(ids({ ...trust, confirmRequests: false })).toEqual(["mine"]);
  });
});

describe("later permissions", () => {
  it("stay closed for a salon that stored its choice before they existed", () => {
    const { confirmRequests, rejectRequests, clientHistory, ...stored } =
      STAFF_PRESETS.trust;
    void confirmRequests;
    void rejectRequests;
    void clientHistory;
    const parsed = parseStaffPermissions(stored);
    expect(parsed.confirmRequests).toBe(false);
    expect(parsed.rejectRequests).toBe(false);
    expect(handlesRequests(parsed)).toBe(false);
    expect(parsed.clientHistory).toBe(false);
  });
});

describe("mayMoveAsStaff", () => {
  const trust = STAFF_PRESETS.trust;

  it("allows an own confirmed appointment and a request asked of them", () => {
    expect(mayMoveAsStaff(appointment(), "e1", trust)).toBe(true);
    expect(mayMoveAsStaff(appointment({ status: "pending" }), "e1", trust)).toBe(
      true,
    );
  });

  it("refuses a colleague's, a first-available and a finished one", () => {
    expect(mayMoveAsStaff(appointment({ staffId: "e2" }), "e1", trust)).toBe(false);
    expect(
      mayMoveAsStaff(appointment({ status: "pending", staffId: null }), "e1", trust),
    ).toBe(false);
    expect(mayMoveAsStaff(appointment({ status: "cancelled" }), "e1", trust)).toBe(
      false,
    );
  });

  it("needs the permission to move, and for a request also to answer", () => {
    expect(
      mayMoveAsStaff(appointment(), "e1", { ...trust, cancelMove: false }),
    ).toBe(false);
    const noRequests = { ...trust, confirmRequests: false, rejectRequests: false };
    expect(mayMoveAsStaff(appointment(), "e1", noRequests)).toBe(true);
    expect(
      mayMoveAsStaff(appointment({ status: "pending" }), "e1", noRequests),
    ).toBe(false);
  });
});
