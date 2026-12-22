import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  APPOINTMENT_WITH_SERVICES_COLUMNS,
  mapAppointmentWithServices,
  withAppointmentServices,
} from "@/lib/appointments-data";
import { type Service, appointmentServicePrices } from "@/lib/booking";

const service = (id: string, price: string) =>
  ({ id, name: id, price, duration: 30 }) as Service;
// Today's price list, raised since the appointment was made.
const services = [service("cut", "2.000 RSD"), service("beard", "900 RSD")];

const row = {
  id: "a1",
  client_name: "Petar",
  phone: "",
  email: "",
  service_id: "cut",
  staff_id: null,
  start_time: "2026-11-02T10:00:00Z",
  end_time: "2026-11-02T10:30:00Z",
  note: "",
  status: "completed",
};

describe("prices kept with an appointment", () => {
  it("win over today's price list", () => {
    const appointment = mapAppointmentWithServices({
      ...row,
      appointment_services: [
        { service_id: "beard", sort_order: 1, price: "700 RSD" },
        { service_id: "cut", sort_order: 0, price: "1.500 RSD" },
      ],
    });
    expect(appointmentServicePrices(services, appointment)).toEqual([
      "1.500 RSD",
      "700 RSD",
    ]);
  });

  it("give way to the price list where none was kept", () => {
    const appointment = mapAppointmentWithServices({
      ...row,
      appointment_services: [{ service_id: "cut", sort_order: 0, price: null }],
    });
    expect(appointmentServicePrices(services, appointment)).toEqual(["2.000 RSD"]);
  });

  it("are read only when asked for", async () => {
    const selected: string[] = [];
    const db = {
      from: () => ({
        select: (columns: string) => {
          selected.push(columns);
          return {
            in: async () => ({
              data: [
                {
                  appointment_id: "a1",
                  service_id: "cut",
                  sort_order: 0,
                  ...(columns.includes("price") ? { price: "1.500 RSD" } : {}),
                },
              ],
              error: null,
            }),
          };
        },
      }),
    } as unknown as Parameters<typeof withAppointmentServices>[0];
    const plain = mapAppointmentWithServices(row);
    const [without] = await withAppointmentServices(db, [plain]);
    const [priced] = await withAppointmentServices(db, [plain], { prices: true });
    expect(selected[0]).not.toContain("price");
    expect(without).not.toHaveProperty("servicePrices");
    expect(priced.servicePrices).toEqual({ cut: "1.500 RSD" });
    expect(APPOINTMENT_WITH_SERVICES_COLUMNS).not.toContain("price");
  });
});
