"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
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
  addCalendarDays,
  appointmentServiceIds,
  appointmentServiceLabel,
  formatDayLabel,
  formatTime,
  sortAppointmentsUpcomingFirst,
  toDateKey,
  todayInSalon,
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
  "press inline-flex size-10 items-center justify-center rounded-lg border border-accent-muted/40 text-foreground transition hover:bg-accent-muted/20";

function PhoneIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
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

/** A small line icon in front of one row of a card. */
function RowIcon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}

function ConfirmIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12.5 9.5 17 19 7.5" />
    </svg>
  );
}

function CancelIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
    </svg>
  );
}

/** A frame strong enough to tell one reservation from the next. */
const cardClass =
  "overflow-hidden rounded-xl border-2 border-accent-muted/50 bg-surface text-sm shadow-sm";

/** "Danas" and "Sutra" by name, every other day by its date. */
const dayHeading = (dateKey: string) => {
  const today = todayInSalon();
  const full = formatDayLabel(dateKey).full;
  if (dateKey === today) return { lead: "Danas", rest: full };
  if (dateKey === addCalendarDays(today, 1)) return { lead: "Sutra", rest: full };
  return { lead: full.charAt(0).toUpperCase() + full.slice(1), rest: "" };
};

const TICK_MS = 30_000;
const subscribeToClock = (onTick: () => void) => {
  const timer = window.setInterval(onTick, TICK_MS);
  return () => window.clearInterval(timer);
};
const clockNow = () => Math.floor(Date.now() / TICK_MS) * TICK_MS;
/** The server has no "now" to agree on with the browser. */
const noClock = () => null;

/** "45 min", "1 h", "1 h 30 min". */
const durationLabel = (item: Appointment) => {
  const minutes = Math.round(
    (new Date(item.endTime).getTime() - new Date(item.startTime).getTime()) /
      60_000,
  );
  if (!Number.isFinite(minutes) || minutes <= 0) return "";
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return rest ? `${Math.floor(minutes / 60)} h ${rest} min` : `${minutes / 60} h`;
};

/** How long ago the client sent it: "upravo sada", "pre 12 min", "pre 3 dana". */
const sentAgoLabel = (createdAt: string | undefined, nowMs: number) => {
  const at = createdAt ? new Date(createdAt).getTime() : Number.NaN;
  if (Number.isNaN(at)) return "";
  const minutes = Math.floor((nowMs - at) / 60_000);
  if (minutes < 1) return "upravo sada";
  if (minutes < 60) return `pre ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `pre ${hours} h`;
  const days = Math.floor(hours / 24);
  return `pre ${days} ${days % 10 === 1 && days % 100 !== 11 ? "dan" : "dana"}`;
};

const badgeClass =
  "rounded-full border border-accent/40 bg-accent-muted/20 px-2 py-0.5 text-[11px] font-medium text-accent-text";

const footerButtonClass =
  "inline-flex h-11 items-center justify-center gap-1.5 text-sm font-medium transition disabled:cursor-not-allowed";

/** The day of the appointment, read at a glance. */
function DateTile({ dateKey }: { dateKey: string }) {
  const label = formatDayLabel(dateKey);
  return (
    <div className="w-12 shrink-0 rounded-lg bg-accent-tint py-1.5 text-center leading-tight">
      <span className="sr-only">{label.full}</span>
      <span aria-hidden="true" className="block text-[11px] text-muted">
        {label.short}
      </span>
      <span aria-hidden="true" className="block text-xl font-medium">
        {label.day}
      </span>
      <span aria-hidden="true" className="block text-[11px] text-muted">
        {label.month}
      </span>
    </div>
  );
}

/** Top of a card: the day, who is coming, and a way to call them. */
function CardHead({
  item,
  badge,
  showEmail = false,
}: {
  item: Appointment;
  badge?: string;
  showEmail?: boolean;
}) {
  return (
    <div className="flex items-start gap-3">
      <DateTile dateKey={toDateKey(new Date(item.startTime))} />
      <div className="min-w-0 flex-1 leading-snug">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="text-base font-medium leading-snug">{item.clientName}</p>
          {badge ? <span className={badgeClass}>{badge}</span> : null}
        </div>
        <p className="text-xs text-muted">{item.phone}</p>
        {showEmail && item.email ? (
          <p className="truncate text-xs text-muted">{item.email}</p>
        ) : null}
      </div>
      <a
        href={telHref(item.phone)}
        aria-label={`Pozovi: ${item.clientName}`}
        title="Pozovi"
        className={`${iconButtonClass} shrink-0`}
      >
        <PhoneIcon />
      </a>
    </div>
  );
}

/** What was booked, with room on the right for an action on it. */
function CardDetails({
  item,
  service,
  staff,
  action,
}: {
  item: Appointment;
  service: string;
  /** Left out when the salon has one employee. */
  staff?: string;
  action?: ReactNode;
}) {
  const duration = durationLabel(item);
  return (
    <div className="mt-2 flex items-center gap-3 rounded-lg bg-accent-tint px-3 py-2">
      <ul className="grid min-w-0 flex-1 gap-0.5">
        <li className="flex gap-2 font-medium">
          <RowIcon>
            <circle cx="12" cy="12" r="8.5" />
            <path d="M12 7.5V12l3 2" />
          </RowIcon>
          <span className="min-w-0">
            {formatTime(new Date(item.startTime))} –{" "}
            {formatTime(new Date(item.endTime))}
            {duration ? (
              <span className="font-normal text-muted"> · {duration}</span>
            ) : null}
          </span>
        </li>
        <li className="flex gap-2">
          <RowIcon>
            <path d="M9 6.5h11M9 12h11M9 17.5h11" />
            <path d="M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" />
          </RowIcon>
          <span className="min-w-0">{service}</span>
        </li>
        {staff ? (
          <li className="flex gap-2">
            <RowIcon>
              <circle cx="12" cy="8" r="3.5" />
              <path d="M5 20a7 7 0 0 1 14 0" />
            </RowIcon>
            <span className="min-w-0">{staff}</span>
          </li>
        ) : null}
        {item.note ? (
          <li className="flex gap-2">
            <RowIcon>
              <path d="M5 5h14a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 19 16h-7l-4 3.5V16H5a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 5 5Z" />
            </RowIcon>
            <span className="min-w-0 break-words">{item.note}</span>
          </li>
        ) : null}
      </ul>
      {action}
    </div>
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
  const nowMs = useSyncExternalStore(subscribeToClock, clockNow, noClock);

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

  /** How many wait on each day, shown beside the day's name. */
  const countByDay = useMemo(() => {
    const next = new Map<string, number>();
    for (const appointment of appointments) {
      const key = toDateKey(new Date(appointment.startTime));
      next.set(key, (next.get(key) ?? 0) + 1);
    }
    return next;
  }, [appointments]);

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
                const offering = offeringByAppointment.get(item.id) ?? [];
                return (
                  <article
                    key={item.id}
                    className={cardClass}
                  >
                    <div className="px-4 pt-3 pb-4">
                      <CardHead item={item} badge="Potvrđeno" />
                      <CardDetails
                        item={item}
                        service={appointmentServiceLabel(services, item)}
                      />
                      <label className="mt-2 grid gap-1 text-xs text-muted">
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
                    </div>
                    <div className="grid border-t border-accent-muted/30">
                      <button
                        type="button"
                        disabled={!staffChoice[item.id] || Boolean(assigningId)}
                        onClick={() => void handleAssign(item)}
                        className={`${footerButtonClass} text-success hover:bg-success/10 disabled:opacity-40`}
                      >
                        {assigningId === item.id ? (
                          <ButtonSpinner />
                        ) : (
                          <>
                            <ConfirmIcon />
                            Dodeli
                          </>
                        )}
                      </button>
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
            appointments.map((item, index) => {
              const dateKey = toDateKey(new Date(item.startTime));
              const previous = appointments[index - 1];
              const startsDay =
                !previous ||
                toDateKey(new Date(previous.startTime)) !== dateKey;
              const heading = dayHeading(dateKey);
              // A change the client asked for has no time of its own: the
              // reservation's would say when it was first made.
              const sentAgo =
                nowMs === null || item.clientRescheduleRequested
                  ? ""
                  : sentAgoLabel(item.createdAt, nowMs);
              const offering = offeringByAppointment.get(item.id) ?? [];
              const selectedStaff = item.staffId ?? staffChoice[item.id] ?? "";
              const showStaffChoice = employees.length > 1;
              const canConfirm = Boolean(
                item.staffId || selectedStaff || employees.length === 1,
              );

              return (
                <Fragment key={item.id}>
                  {startsDay ? (
                    <h2 className="mt-3 flex items-baseline gap-2 border-b border-accent-muted/30 pb-1.5 text-sm first:mt-0">
                      <span className="font-medium">{heading.lead}</span>
                      {heading.rest ? (
                        <span className="text-muted">{heading.rest}</span>
                      ) : null}
                      <span className="ml-auto font-sans text-xs text-muted">
                        {countByDay.get(dateKey)}
                      </span>
                    </h2>
                  ) : null}
                  <article className={cardClass}>
                    <div className="px-4 pt-3 pb-4">
                      <CardHead
                        item={item}
                        badge={item.clientRescheduleRequested ? "Promena" : undefined}
                        showEmail
                      />
                      <CardDetails
                        item={item}
                        service={appointmentServiceLabel(services, item)}
                        staff={
                          showStaffChoice
                            ? staffName(employees, item.staffId)
                            : undefined
                        }
                        action={
                          <button
                            type="button"
                            onClick={() => setRescheduleId(item.id)}
                            aria-label={`Pomeri: ${item.clientName}`}
                            className="press flex shrink-0 flex-col items-center gap-1 rounded-lg border border-accent-muted/40 bg-surface px-3 py-1.5 text-xs text-foreground transition hover:bg-accent-muted/20"
                          >
                            <RescheduleIcon />
                            Pomeri
                          </button>
                        }
                      />
                      {sentAgo ? (
                        <p className="mt-1.5 text-xs text-muted">
                          Poslato {sentAgo}
                        </p>
                      ) : null}

                      {showStaffChoice && !item.staffId ? (
                        <label className="mt-2 grid gap-1 text-xs text-muted">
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
                    </div>

                    <div className="grid grid-cols-2 border-t border-accent-muted/30">
                      <button
                        type="button"
                        disabled={
                          !canConfirm ||
                          Boolean(confirmingId) ||
                          Boolean(confirmedId)
                        }
                        onClick={() => void handleConfirm(item)}
                        className={`${footerButtonClass} ${
                          confirmedId === item.id
                            ? "btn-confirmed"
                            : "text-success hover:bg-success/10 disabled:opacity-40"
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
                          <>
                            <ConfirmIcon />
                            Potvrdi
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCancelId(item.id)}
                        className={`${footerButtonClass} border-l border-accent-muted/30 text-danger hover:bg-danger/10`}
                      >
                        <CancelIcon />
                        Otkaži
                      </button>
                    </div>
                  </article>
                </Fragment>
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
