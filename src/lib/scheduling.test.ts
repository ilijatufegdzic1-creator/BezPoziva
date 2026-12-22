import { describe, expect, it } from "vitest";
import {
  appointmentDuration,
  busyExcept,
  candidateIdsFor,
  placementProblem,
  slotsForAppointment,
  type SchedulingCatalog,
} from "@/lib/scheduling";
import { INITIAL_HOURS, type Appointment, type Employee } from "@/lib/booking";

const hours = INITIAL_HOURS.map((item) =>
  item.day === 0
    ? { ...item, enabled: false }
    : { ...item, enabled: true, start: "09:00", end: "17:00" },
);

const employees: Employee[] = [
  {
    id: "e1",
    name: "Ana",
    hours,
    serviceIds: ["svc-1"],
  },
  {
    id: "e2",
    name: "Marko",
    hours: hours.map((item) =>
      item.day === 1 ? { ...item, enabled: false } : item,
    ),
    serviceIds: ["svc-1"],
  },
];

const catalog: SchedulingCatalog = {
  employees,
  services: [
    {
      id: "svc-1",
      name: "Šišanje",
      duration: 45,
      price: "1500 RSD",
      sortOrder: 0,
      category: "",
      details: "",
    },
  ],
  appointments: [
    {
      id: "a1",
      staffId: "e1",
      startTime: "2026-03-16T09:00:00.000Z",
      endTime: "2026-03-16T09:45:00.000Z",
      status: "confirmed",
    },
    {
      id: "a2",
      staffId: "e2",
      startTime: "2026-03-16T10:00:00.000Z",
      endTime: "2026-03-16T10:30:00.000Z",
      status: "confirmed",
    },
  ],
  closedDays: [],
};

describe("scheduling helpers", () => {
  it("busyExcept also drops the appointment a request would move", () => {
    expect(busyExcept(catalog, "a1", "a2")).toHaveLength(
      busyExcept(catalog, "a1").length - 1,
    );
  });

  it("busyExcept drops the appointment being moved", () => {
    const busy = busyExcept(catalog, "a1");
    expect(busy).toHaveLength(1);
    expect(busy[0].staffId).toBe("e2");
  });

  it("appointmentDuration prefers stored start/end length", () => {
    const appointment: Appointment = {
      id: "a1",
      clientName: "Test",
      phone: "060",
      email: "",
      serviceId: "svc-1",
      staffId: "e1",
      startTime: "2026-03-16T09:00:00.000Z",
      endTime: "2026-03-16T10:00:00.000Z",
      note: "",
      status: "confirmed",
    };
    expect(appointmentDuration(appointment, catalog)).toBe(60);
  });

  it("appointmentDuration falls back to combined service duration", () => {
    const appointment: Appointment = {
      id: "a1",
      clientName: "Test",
      phone: "060",
      email: "",
      serviceId: "svc-1",
      staffId: "e1",
      startTime: "invalid",
      endTime: "invalid",
      note: "",
      status: "confirmed",
    };
    expect(appointmentDuration(appointment, catalog)).toBe(45);
  });

  it("candidateIdsFor returns only staff who can take the window", () => {
    // Monday 2026-03-16 — e2 has Monday disabled
    const start = new Date("2026-03-16T10:00:00+01:00");
    const end = new Date("2026-03-16T10:30:00+01:00");
    expect(candidateIdsFor(employees, "2026-03-16", start, end)).toEqual([
      "e1",
    ]);
  });
});

describe("placementProblem", () => {
  // Tuesday 2027-03-16: both employees work 09:00–17:00 salon time.
  const day = "2027-03-16";
  const at = (time: string) => new Date(`${day}T${time}:00+01:00`);
  const busyDay: SchedulingCatalog = {
    ...catalog,
    appointments: [
      {
        id: "busy",
        staffId: "e1",
        startTime: at("10:00").toISOString(),
        endTime: at("11:00").toISOString(),
        status: "confirmed",
      },
    ],
  };
  const moved = (staffId: string | null): Appointment => ({
    id: "moved",
    clientName: "Test",
    phone: "060",
    email: "",
    serviceId: "svc-1",
    staffId,
    startTime: at("14:00").toISOString(),
    endTime: at("14:30").toISOString(),
    note: "",
    status: "pending",
  });

  it("fits at any free minute, not only on the half hour", () => {
    expect(
      placementProblem(moved("e1"), busyDay, day, at("11:00"), at("11:20")),
    ).toBeNull();
    expect(
      placementProblem(moved("e1"), busyDay, day, at("09:35"), at("10:00")),
    ).toBeNull();
  });

  it("reports a clash with that person's other appointment", () => {
    expect(
      placementProblem(moved("e1"), busyDay, day, at("10:50"), at("11:20")),
    ).toBe("busy");
  });

  it("reports time outside working hours", () => {
    expect(
      placementProblem(moved("e1"), busyDay, day, at("16:45"), at("17:15")),
    ).toBe("off_hours");
  });

  it("fits while anyone who could take it is free", () => {
    expect(
      placementProblem(moved(null), busyDay, day, at("10:30"), at("11:00")),
    ).toBeNull();
  });
});

describe("slotsForAppointment", () => {
  // Tuesday 2027-03-16: both employees work 09:00–17:00 salon time.
  const day = "2027-03-16";
  const pending: Appointment = {
    id: "p1",
    clientName: "Test",
    phone: "060",
    email: "",
    serviceId: "svc-1",
    staffId: null,
    startTime: "2027-03-16T09:00:00+01:00",
    endTime: "2027-03-16T10:00:00+01:00",
    note: "",
    status: "pending",
  };

  it("still moves an appointment whose service was archived since", () => {
    const archived: SchedulingCatalog = {
      ...catalog,
      services: catalog.services.map((item) => ({ ...item, archived: true })),
    };
    expect(slotsForAppointment(pending, day, archived)).toEqual(
      slotsForAppointment(pending, day, catalog),
    );
  });

  it("offers slots for the new length when one is given", () => {
    const usual = slotsForAppointment(pending, day, catalog);
    expect(usual.at(-1)).toBe("16:00");
    expect(slotsForAppointment(pending, day, catalog, { minutes: 480 })).toEqual([
      "09:00",
    ]);
  });

  it("keeps the appointment's own time free, so only the length can change", () => {
    const own: Appointment = { ...pending, id: "own", staffId: "e1" };
    const withOwn: SchedulingCatalog = {
      ...catalog,
      appointments: [
        {
          id: "own",
          staffId: "e1",
          startTime: own.startTime,
          endTime: own.endTime,
          status: "pending",
        },
      ],
    };
    expect(slotsForAppointment(own, day, withOwn, { minutes: 90 })).toContain(
      "09:00",
    );
  });
});
