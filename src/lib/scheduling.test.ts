import { describe, expect, it } from "vitest";
import {
  appointmentDuration,
  busyExcept,
  candidateIdsFor,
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
  const busyMorning: SchedulingCatalog = {
    ...catalog,
    appointments: [
      {
        id: "b1",
        staffId: "e1",
        startTime: "2027-03-16T09:00:00+01:00",
        endTime: "2027-03-16T12:00:00+01:00",
        status: "confirmed",
      },
    ],
  };

  it("offers slots for the new length when one is given", () => {
    const usual = slotsForAppointment(pending, day, catalog);
    expect(usual.at(-1)).toBe("16:00");
    expect(slotsForAppointment(pending, day, catalog, { minutes: 480 })).toEqual([
      "09:00",
    ]);
  });

  it("narrows an unassigned reservation to the chosen employee", () => {
    expect(slotsForAppointment(pending, day, busyMorning)).toContain("09:00");
    const forAna = slotsForAppointment(pending, day, busyMorning, {
      staffId: "e1",
    });
    expect(forAna).not.toContain("09:00");
    expect(forAna[0]).toBe("12:00");
  });

  it("keeps an employee already on the appointment", () => {
    const assigned = { ...pending, staffId: "e1" };
    const slots = slotsForAppointment(assigned, day, busyMorning, {
      staffId: "e2",
    });
    expect(slots).not.toContain("09:00");
  });
});
