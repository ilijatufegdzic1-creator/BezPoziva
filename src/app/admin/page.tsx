"use client";

import { useState } from "react";
import {
  type Appointment,
  type AppointmentStatus,
  type BusinessHours,
  INITIAL_HOURS,
  SERVICES,
} from "@/lib/booking";

export default function AdminPage() {
  const [adminPass, setAdminPass] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [message, setMessage] = useState("");
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [businessHours, setBusinessHours] = useState<BusinessHours[]>(INITIAL_HOURS);

  const loginAdmin = () => {
    if (adminPass === "admin123") {
      setIsAdmin(true);
      setAdminPass("");
      setMessage("");
      return;
    }
    setMessage("Pogresna admin lozinka. Demo lozinka: admin123");
  };

  const updateStatus = (id: string, status: AppointmentStatus) => {
    setAppointments((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status } : item)),
    );
  };

  const updateBusinessDay = (
    day: number,
    key: "enabled" | "start" | "end",
    value: boolean | string,
  ) => {
    setBusinessHours((prev) =>
      prev.map((item) =>
        item.day === day
          ? {
              ...item,
              [key]: value,
            }
          : item,
      ),
    );
  };

  return (
    <div className="min-h-dvh bg-[radial-gradient(circle_at_top_right,#2a2210_0%,#0f0f10_45%)] text-[#f5efe3]">
      <main className="mx-auto max-w-3xl px-6 py-10">
        <section className="rounded-3xl border border-[#a88432]/30 bg-[#161618] p-6 md:p-8">
          <h1 className="text-2xl font-semibold md:text-3xl">Admin</h1>
          <p className="mt-2 text-sm text-[#b7b0a1]">
            Posebna stranica — nije linkovana sa javnog sajta.
          </p>

          {!isAdmin ? (
            <div className="mt-6 flex flex-col gap-3 md:max-w-md">
              <input
                type="password"
                value={adminPass}
                onChange={(event) => setAdminPass(event.target.value)}
                placeholder="Admin lozinka"
                className="rounded-xl border border-[#a88432]/30 bg-[#101012] p-3"
              />
              <button
                type="button"
                onClick={loginAdmin}
                className="rounded-full bg-[#d7b867] px-6 py-3 font-medium text-[#141416] transition hover:bg-[#ebcb77]"
              >
                Uloguj se
              </button>
              <p className="text-xs text-[#8f8a7f]">Demo lozinka: admin123</p>
            </div>
          ) : (
            <div className="mt-6 grid gap-8">
              <div>
                <h2 className="mb-3 text-lg font-semibold">Radni dani</h2>
                <div className="grid gap-3 md:grid-cols-2">
                  {businessHours.map((item) => (
                    <div key={item.day} className="rounded-xl border border-[#a88432]/20 p-3">
                      <div className="mb-2 flex items-center justify-between">
                        <span>{item.label}</span>
                        <input
                          type="checkbox"
                          checked={item.enabled}
                          onChange={(event) =>
                            updateBusinessDay(item.day, "enabled", event.target.checked)
                          }
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="time"
                          value={item.start}
                          onChange={(event) =>
                            updateBusinessDay(item.day, "start", event.target.value)
                          }
                          className="rounded-lg border border-[#a88432]/20 bg-[#101012] p-2"
                        />
                        <input
                          type="time"
                          value={item.end}
                          onChange={(event) =>
                            updateBusinessDay(item.day, "end", event.target.value)
                          }
                          className="rounded-lg border border-[#a88432]/20 bg-[#101012] p-2"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h2 className="mb-3 text-lg font-semibold">Termini</h2>
                <div className="grid gap-3">
                  {appointments.length === 0 ? (
                    <p className="rounded-xl border border-[#a88432]/20 bg-[#111113] p-3 text-sm">
                      Jos nema zahteva za termine. (Bez baze admin i booking nisu sync-ovani.)
                    </p>
                  ) : (
                    appointments.map((item) => {
                      const service = SERVICES.find((entry) => entry.id === item.serviceId);
                      return (
                        <article key={item.id} className="rounded-xl border border-[#a88432]/20 p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-medium">
                              {item.clientName} - {service?.name}
                            </p>
                            <span className="text-sm uppercase tracking-widest text-[#d7b867]">
                              {item.status}
                            </span>
                          </div>
                          <p className="mt-1 text-sm text-[#b7b0a1]">
                            {new Date(item.startTime).toLocaleString("sr-Latn-RS")} -{" "}
                            {new Date(item.endTime).toLocaleTimeString("sr-Latn-RS", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>
                          <p className="text-sm text-[#b7b0a1]">Tel: {item.phone}</p>
                          <p className="text-sm text-[#b7b0a1]">Email: {item.email}</p>
                          {item.note ? (
                            <p className="text-sm text-[#b7b0a1]">Napomena: {item.note}</p>
                          ) : null}
                          <div className="mt-3 flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => updateStatus(item.id, "confirmed")}
                              className="rounded-lg border border-green-400/40 px-3 py-1 text-sm hover:bg-green-400/20"
                            >
                              Potvrdi
                            </button>
                            <button
                              type="button"
                              onClick={() => updateStatus(item.id, "pending")}
                              className="rounded-lg border border-[#a88432]/40 px-3 py-1 text-sm hover:bg-[#a88432]/20"
                            >
                              Vrati na cekanje
                            </button>
                            <button
                              type="button"
                              onClick={() => updateStatus(item.id, "cancelled")}
                              className="rounded-lg border border-red-400/40 px-3 py-1 text-sm hover:bg-red-400/20"
                            >
                              Otkazi
                            </button>
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          {message ? (
            <p className="mt-4 rounded-xl border border-[#a88432]/20 bg-[#111113] p-4 text-sm text-[#e8deca]">
              {message}
            </p>
          ) : null}
        </section>
      </main>
    </div>
  );
}
