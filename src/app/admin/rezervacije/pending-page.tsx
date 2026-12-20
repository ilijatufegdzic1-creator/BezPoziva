"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  assignReservationStaff,
  confirmReservation,
  getPendingAppointmentsOnly,
  getRescheduleDay,
  rescheduleAppointment,
  updateAppointmentStatus,
  type PendingReservationsData,
  type RescheduleOptions,
} from "@/app/admin/actions/appointments";
import { updateBookingAutomation } from "@/app/admin/actions/settings";
import { AccentSwitch } from "@/components/AccentSwitch";
import { AdminPageFrame } from "@/components/AdminPageFrame";
import { AdminSkeleton } from "@/components/AdminSkeleton";
import { ButtonCheck, ButtonSpinner } from "@/components/BusyButton";
import { ConfirmCancelModal } from "@/components/ConfirmCancelModal";
import { onIdle } from "@/lib/idle";

// Opens on a tap: loaded on its own, once the page is idle.
const loadRescheduleModal = () =>
  import("@/components/RescheduleModal").then((mod) => mod.RescheduleModal);
const RescheduleModal = dynamic(loadRescheduleModal);
import { withMovedAppointment } from "@/lib/appointments-local";
import {
  type Appointment,
  type Service,
  appointmentServiceIds,
  appointmentServiceLabel,
  formatClosedDateLabel,
  formatTime,
  sortAppointmentsUpcomingFirst,
  toDateKey,
} from "@/lib/booking";

type EmployeeRef = { id: string; name: string };
type EmployeeService = { employeeId: string; serviceId: string };

const staffName = (employees: EmployeeRef[], staffId: string | null) =>
  employees.find((item) => item.id === staffId)?.name ?? "Prvi slobodni";

/** Digits and a leading +, so the phone app gets a number it can dial. */
const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

/** One of the two switches, and the state it is about to get. */
type SwitchAsk = { kind: "autoConfirm" | "manualStaffChoice"; next: boolean };

const SWITCH_QUESTIONS: Record<SwitchAsk["kind"], { on: string; off: string }> = {
  autoConfirm: {
    on: "Nove rezervacije biće potvrđene odmah, bez Vaše potvrde, i klijent odmah dobija email. Rezervacije sa liste se potvrđuju.",
    off: "Nove rezervacije će ponovo čekati Vašu potvrdu.",
  },
  manualStaffChoice: {
    on: "Rezervacije na „Prvi slobodni“ ostaju bez zaposlenog dok ga Vi ne izaberete. Podsetnik stiže na Telegram 2h pre termina.",
    off: "Za rezervacije na „Prvi slobodni“ zaposlenog će birati aplikacija. Termini koji su već bez zaposlenog ostaju na ovoj listi.",
  },
};

const iconButtonClass =
  "press inline-flex size-8 items-center justify-center rounded-lg border border-accent-muted/40 text-foreground transition hover:bg-accent-muted/20";

function PhoneIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 4h3.5l1.7 4.3-2.2 1.4a11 11 0 0 0 6.3 6.3l1.4-2.2L20 15.5V19a1.5 1.5 0 0 1-1.6 1.5A16.5 16.5 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4Z" />
    </svg>
  );
}

function RescheduleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 11V6.5A1.5 1.5 0 0 0 18.5 5h-13A1.5 1.5 0 0 0 4 6.5v12A1.5 1.5 0 0 0 5.5 20H11" />
      <path d="M8 3v4M16 3v4M4 10h16" />
      <circle cx="17.5" cy="17.5" r="3.5" />
      <path d="M17.5 16v1.5l1 1" />
    </svg>
  );
}

export function PendingReservationsPage({
  initial = null,
  loadError = "",
}: {
  initial?: PendingReservationsData | null;
  loadError?: string;
}) {
  const [appointments, setAppointments] = useState<Appointment[]>(
    initial ? sortAppointmentsUpcomingFirst(initial.appointments) : [],
  );
  // Nothing on this page changes these, so they are read straight from what
  // the server sent. It sends the page anew when a demo guest's first change
  // moves them to their own copy of the salon, where every id is new.
  const employees = useMemo<EmployeeRef[]>(
    () => initial?.employees ?? [],
    [initial],
  );
  const services = useMemo<Service[]>(() => initial?.services ?? [], [initial]);
  const employeeServices = useMemo<EmployeeService[]>(
    () => initial?.employeeServices ?? [],
    [initial],
  );
  // Confirmed, but nobody is assigned yet: the owner picks the employee.
  const [unassigned, setUnassigned] = useState<Appointment[]>(
    initial ? sortAppointmentsUpcomingFirst(initial.unassigned) : [],
  );
  // Both lists follow a page sent anew, so they change ids together with the
  // employees and services above.
  const [seenInitial, setSeenInitial] = useState(initial);
  if (seenInitial !== initial) {
    setSeenInitial(initial);
    if (initial) {
      setAppointments(sortAppointmentsUpcomingFirst(initial.appointments));
      setUnassigned(sortAppointmentsUpcomingFirst(initial.unassigned));
    }
  }
  const [automation, setAutomation] = useState(
    initial?.automation ?? { autoConfirm: false, manualStaffChoice: false },
  );
  const [switchAsk, setSwitchAsk] = useState<SwitchAsk | null>(null);
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [staffChoice, setStaffChoice] = useState<Record<string, string>>({});
  const [message, setMessage] = useState(loadError);
  const [loaded, setLoaded] = useState(Boolean(initial) || Boolean(loadError));
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [confirmedId, setConfirmedId] = useState<string | null>(null);
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  // A reservation that overlaps another appointment: confirmed only after
  // the owner has seen with whom and said yes.
  const [overlap, setOverlap] = useState<{
    item: Appointment;
    text: string;
    /** Confirming a waiting one, or giving a confirmed one an employee. */
    kind: "confirm" | "assign";
  } | null>(null);
  const rescheduleItem = rescheduleId
    ? (appointments.find((entry) => entry.id === rescheduleId) ?? null)
    : null;

  const loadSeq = useRef(0);
  const router = useRouter();

  useEffect(
    () => onIdle(() => void loadRescheduleModal().catch(() => {})),
    [],
  );

  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    try {
      // Only the waiting requests: employees and services do not change here.
      const next = await getPendingAppointmentsOnly();
      // A newer reload started meanwhile; its result wins.
      if (seq !== loadSeq.current) return;
      setAppointments(sortAppointmentsUpcomingFirst(next.appointments));
      setUnassigned(sortAppointmentsUpcomingFirst(next.unassigned));
      setLoaded(true);
    } catch (error) {
      if (seq !== loadSeq.current) return;
      setMessage(error instanceof Error ? error.message : "Greška pri učitavanju.");
      setLoaded(true);
    }
  }, []);

  const offeringByAppointment = useMemo(() => {
    const next = new Map<string, EmployeeRef[]>();
    for (const appointment of [...appointments, ...unassigned]) {
      const needed = appointmentServiceIds(appointment);
      const offering = employees.filter((employee) => {
        const offered = new Set(
          employeeServices
            .filter((link) => link.employeeId === employee.id)
            .map((link) => link.serviceId),
        );
        return needed.every((id) => offered.has(id));
      });
      next.set(appointment.id, offering);
    }
    return next;
  }, [appointments, unassigned, employeeServices, employees]);

  const handleConfirm = async (item: Appointment, allowOverlap = false) => {
    if (confirmingId || confirmedId) return;
    const staffId = item.staffId ?? staffChoice[item.id];
    setConfirmingId(item.id);
    try {
      const result = await confirmReservation(item.id, staffId, { allowOverlap });
      if (!result.ok) {
        if ("conflict" in result && result.conflict && !allowOverlap) {
          setMessage("");
          setOverlap({ item, text: result.error, kind: "confirm" });
          return;
        }
        setMessage(result.error);
        return;
      }
      setMessage("");
      setConfirmedId(item.id);
      setStaffChoice((current) => {
        const next = { ...current };
        delete next[item.id];
        return next;
      });
      // Keep the "confirmed" flash visible, then drop the row locally; the
      // reload only refreshes the rest of the list in the background.
      await new Promise((resolve) => window.setTimeout(resolve, 500));
      setAppointments((current) =>
        current.filter((entry) => entry.id !== item.id),
      );
      void load();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Potvrda nije uspela.",
      );
    } finally {
      setConfirmingId(null);
      setConfirmedId(null);
    }
  };

  const handleAssign = async (item: Appointment, allowOverlap = false) => {
    const staffId = staffChoice[item.id];
    if (!staffId || assigningId) return;
    setAssigningId(item.id);
    try {
      const result = await assignReservationStaff(item.id, staffId, {
        allowOverlap,
      });
      if (!result.ok) {
        if ("conflict" in result && result.conflict && !allowOverlap) {
          setMessage("");
          setOverlap({ item, text: result.error, kind: "assign" });
          return;
        }
        setMessage(result.error);
        void load();
        return;
      }
      setMessage("");
      setStaffChoice((current) => {
        const next = { ...current };
        delete next[item.id];
        return next;
      });
      setUnassigned((current) => current.filter((entry) => entry.id !== item.id));
      void load();
      // The menu counts it until an employee is picked.
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Dodela nije uspela.");
    } finally {
      setAssigningId(null);
    }
  };

  /** Saves a switch once the owner has said yes to the question. */
  const applySwitch = async (ask: SwitchAsk) => {
    try {
      const result = await updateBookingAutomation({ [ask.kind]: ask.next });
      if (!result.ok) {
        setMessage(result.error);
        return;
      }
      setAutomation(result.automation);
      const { confirmed, left } = result.waiting;
      // One that overlaps another appointment, or that nobody is free for,
      // is not confirmed blindly: it stays for the owner to look at.
      setMessage(
        left > 0
          ? `Potvrđeno rezervacija: ${confirmed}. Na listi je ostalo: ${left}, jer se preklapaju sa drugim terminom ili nema slobodnog zaposlenog.`
          : confirmed > 0
            ? `Potvrđeno rezervacija: ${confirmed}.`
            : "",
      );
      if (confirmed > 0 || left > 0) {
        void load();
        // The menu's count of waiting reservations comes from the layout.
        router.refresh();
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Čuvanje nije uspelo.");
    } finally {
      setSwitchAsk(null);
    }
  };

  const handleMove = async (
    id: string,
    dateKey: string,
    slot: string,
    options: RescheduleOptions,
  ) => {
    const result = await rescheduleAppointment(id, dateKey, slot, options);
    if (!result.ok) return result;
    setMessage("Termin je pomeren. Još čeka potvrdu.");
    setAppointments((current) =>
      sortAppointmentsUpcomingFirst(
        withMovedAppointment(current, id, dateKey, slot, options.minutes),
      ),
    );
    void load();
    return { ok: true as const };
  };

  const handleCancel = async (id: string) => {
    const result = await updateAppointmentStatus(id, "cancelled");
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    setMessage("");
    setAppointments((current) => current.filter((entry) => entry.id !== id));
    void load();
  };

  return (
    <AdminPageFrame title="Rezervacije koje čekaju potvrdu">
        {loaded && !loadError ? (
          <section className="mb-4 rounded-xl border bg-surface border-accent-muted/20 p-4 text-sm">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="font-medium">Uvek potvrdi</p>
                <p className="mt-1 text-muted">
                  {automation.autoConfirm
                    ? "Trenutno: Nove rezervacije se potvrđuju odmah i klijent odmah dobija email."
                    : "Trenutno: Nove rezervacije čekaju Vašu potvrdu."}
                </p>
              </div>
              <AccentSwitch
                checked={automation.autoConfirm}
                label="Uvek potvrdi"
                onChange={(next) => setSwitchAsk({ kind: "autoConfirm", next })}
              />
            </div>
            {/* With one employee there is nobody to choose between. */}
            {automation.autoConfirm && employees.length > 1 ? (
              <div className="mt-4 flex items-start justify-between gap-4 border-t border-accent-muted/20 pt-4">
                <div className="min-w-0">
                  <p className="font-medium">Zaposlenog biram sam</p>
                  <p className="mt-1 text-muted">
                    {automation.manualStaffChoice
                      ? "Rezervacije na „Prvi slobodni“ čekaju da izaberete zaposlenog. Podsetnik stiže na Telegram 2h pre termina."
                      : "Za rezervacije na „Prvi slobodni“ zaposlenog bira aplikacija."}
                  </p>
                </div>
                <AccentSwitch
                  checked={automation.manualStaffChoice}
                  label="Zaposlenog biram sam"
                  onChange={(next) =>
                    setSwitchAsk({ kind: "manualStaffChoice", next })
                  }
                />
              </div>
            ) : null}
          </section>
        ) : null}

        {unassigned.length > 0 ? (
          <section className="mb-6">
            <h2 className="mb-3 text-sm font-medium">Treba izabrati zaposlenog</h2>
            <div className="grid gap-3">
              {unassigned.map((item) => {
                const start = new Date(item.startTime);
                const end = new Date(item.endTime);
                const offering = offeringByAppointment.get(item.id) ?? [];
                return (
                  <article
                    key={item.id}
                    className="rounded-xl border bg-surface border-accent-muted/20 p-4 text-sm"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">
                        {formatTime(start)} – {formatTime(end)} ·{" "}
                        {appointmentServiceLabel(services, item)}
                      </p>
                      <span className="rounded-full border border-accent/40 bg-accent-muted/20 px-2 py-0.5 text-[11px] font-medium text-accent-text">
                        Potvrđeno
                      </span>
                    </div>
                    <p className="mt-1 text-muted">
                      {formatClosedDateLabel(toDateKey(start))}
                    </p>
                    <p className="mt-1 text-muted">{item.clientName}</p>
                    <p className="text-muted">Tel: {item.phone}</p>
                    {item.note ? (
                      <p className="text-muted">Napomena: {item.note}</p>
                    ) : null}
                    <label className="mt-3 grid gap-1 text-xs text-muted">
                      Zaposleni
                      <select
                        value={staffChoice[item.id] ?? ""}
                        onChange={(event) =>
                          setStaffChoice((current) => ({
                            ...current,
                            [item.id]: event.target.value,
                          }))
                        }
                        className="rounded-xl border border-accent-muted/30 bg-background p-3 text-sm text-foreground"
                      >
                        <option value="">Izaberite zaposlenog</option>
                        {offering.map((employee) => (
                          <option key={employee.id} value={employee.id}>
                            {employee.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={!staffChoice[item.id] || Boolean(assigningId)}
                        onClick={() => void handleAssign(item)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-success/40 px-3 py-1 text-sm transition hover:bg-success/20 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {assigningId === item.id ? <ButtonSpinner /> : "Dodeli"}
                      </button>
                      <div className="ml-auto flex gap-2">
                        <a
                          href={telHref(item.phone)}
                          aria-label={`Pozovi: ${item.clientName}`}
                          title="Pozovi"
                          className={iconButtonClass}
                        >
                          <PhoneIcon />
                        </a>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ) : null}

        <div className="grid gap-3">
          {!loaded && !message ? (
            <AdminSkeleton rows={4} />
          ) : appointments.length === 0 ? (
            <p className="rounded-xl border bg-surface border-accent-muted/20 p-3 text-sm text-muted">
              Nema rezervacija koje čekaju potvrdu.
            </p>
          ) : (
            appointments.map((item) => {
              const start = new Date(item.startTime);
              const end = new Date(item.endTime);
              const dateKey = toDateKey(start);
              const offering = offeringByAppointment.get(item.id) ?? [];
              const selectedStaff = item.staffId ?? staffChoice[item.id] ?? "";
              const showStaffChoice = employees.length > 1;
              const canConfirm = Boolean(
                item.staffId || selectedStaff || employees.length === 1,
              );

              return (
                <article
                  key={item.id}
                  className="rounded-xl border bg-surface border-accent-muted/20 p-4 text-sm"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium">
                      {formatTime(start)} – {formatTime(end)} ·{" "}
                      {appointmentServiceLabel(services, item)}
                    </p>
                    {item.clientRescheduleRequested ? (
                      <span className="rounded-full border border-accent/40 bg-accent-muted/20 px-2 py-0.5 text-[11px] font-medium text-accent-text">
                        Promena
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-muted">{formatClosedDateLabel(dateKey)}</p>
                  <p className="mt-1 text-muted">{item.clientName}</p>
                  <p className="text-muted">Tel: {item.phone}</p>
                  <p className="text-muted">Email: {item.email}</p>
                  {item.note ? (
                    <p className="text-muted">Napomena: {item.note}</p>
                  ) : null}
                  {showStaffChoice ? (
                    <p className="mt-1 text-muted">
                      Kod: {staffName(employees, item.staffId)}
                    </p>
                  ) : null}

                  {showStaffChoice && !item.staffId ? (
                    <label className="mt-3 grid gap-1 text-xs text-muted">
                      Zaposleni
                      <select
                        value={staffChoice[item.id] ?? ""}
                        onChange={(event) =>
                          setStaffChoice((current) => ({
                            ...current,
                            [item.id]: event.target.value,
                          }))
                        }
                        className="rounded-xl border border-accent-muted/30 bg-background p-3 text-sm text-foreground"
                      >
                        <option value="">Izaberite zaposlenog</option>
                        {offering.map((employee) => (
                          <option key={employee.id} value={employee.id}>
                            {employee.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={
                        !canConfirm ||
                        Boolean(confirmingId) ||
                        Boolean(confirmedId)
                      }
                      onClick={() => void handleConfirm(item)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-sm transition disabled:cursor-not-allowed ${
                        confirmedId === item.id
                          ? "btn-confirmed"
                          : "border-success/40 hover:bg-success/20 disabled:opacity-40"
                      }`}
                    >
                      {confirmingId === item.id ? (
                        <ButtonSpinner />
                      ) : confirmedId === item.id ? (
                        <>
                          <ButtonCheck />
                          Potvrđeno
                        </>
                      ) : (
                        "Potvrdi"
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCancelId(item.id)}
                      className="rounded-lg border border-danger/40 px-3 py-1 text-sm hover:bg-danger/20"
                    >
                      Otkaži
                    </button>
                    <div className="ml-auto flex gap-2">
                      <a
                        href={telHref(item.phone)}
                        aria-label={`Pozovi: ${item.clientName}`}
                        title="Pozovi"
                        className={iconButtonClass}
                      >
                        <PhoneIcon />
                      </a>
                      <button
                        type="button"
                        onClick={() => setRescheduleId(item.id)}
                        aria-label={`Pomeri: ${item.clientName}`}
                        title="Pomeri"
                        className={iconButtonClass}
                      >
                        <RescheduleIcon />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>

        {message ? (
          <p
            key={message}
            className="settle-in mt-4 rounded-xl border bg-surface border-accent-muted/20 p-4 text-sm"
          >
            {message}
          </p>
        ) : null}
      {rescheduleItem ? (
        <RescheduleModal
          appointment={rescheduleItem}
          services={services}
          onLoadDay={getRescheduleDay}
          onConfirm={(dateKey, slot, options) =>
            handleMove(rescheduleItem.id, dateKey, slot, options)
          }
          onClose={() => setRescheduleId(null)}
        />
      ) : null}
      {overlap ? (
        <ConfirmCancelModal
          title="Termini se preklapaju"
          message={
            overlap.kind === "assign"
              ? `${overlap.text} Dodeliti svejedno?`
              : `${overlap.text} Potvrditi ${overlap.item.clientName} svejedno?`
          }
          confirmLabel={overlap.kind === "assign" ? "Dodeli" : "Potvrdi"}
          onClose={() => setOverlap(null)}
          onConfirm={() => {
            const { item, kind } = overlap;
            setOverlap(null);
            if (kind === "assign") void handleAssign(item, true);
            else void handleConfirm(item, true);
          }}
        />
      ) : null}
      {switchAsk ? (
        <ConfirmCancelModal
          title="Da li ste sigurni?"
          message={
            SWITCH_QUESTIONS[switchAsk.kind][switchAsk.next ? "on" : "off"]
          }
          confirmLabel={switchAsk.next ? "Uključi" : "Isključi"}
          onClose={() => setSwitchAsk(null)}
          onConfirm={() => applySwitch(switchAsk)}
        />
      ) : null}
      {cancelId ? (
        <ConfirmCancelModal
          onClose={() => setCancelId(null)}
          onConfirm={() => {
            const id = cancelId;
            setCancelId(null);
            void handleCancel(id);
          }}
        />
      ) : null}
    </AdminPageFrame>
  );
}
