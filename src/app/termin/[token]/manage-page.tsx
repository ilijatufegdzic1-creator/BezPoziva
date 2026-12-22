"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  cancelByManageToken,
  getChangeSlots,
  getManagedAppointment,
  requestChangeByManageToken,
  withdrawChangeByManageToken,
} from "@/app/termin/actions";
// The type comes straight from its module: re-exported from the actions file
// it is taken for a server action and every action there fails to load.
import { errorText } from "@/lib/error-text";
import type { ManagedAppointmentView } from "@/lib/managed-appointment";
import { formatEventWhen } from "@/lib/salon-events";
import { ConfirmCancelModal } from "@/components/ConfirmCancelModal";
import { DeadEnd } from "@/components/DeadEnd";
import { Dialog } from "@/components/Dialog";
import {
  MONTH_FULL,
  formatClosedDateLabel,
  formatTime,
  isMonthBefore,
  lastBookableDate,
  toDateKey,
  toDateTime,
  todayInSalon,
} from "@/lib/booking";

type ManagePageProps = {
  token: string;
  initial: ManagedAppointmentView | null;
  initialError?: string;
  /** Whose site this is, for a link that leads to no appointment. */
  salonName: string;
  salonPhone: string;
};

const INVALID_LINK = "Link nije važeći.";

const WEEKDAYS = ["Pon", "Uto", "Sre", "Čet", "Pet", "Sub", "Ned"];

const pad = (value: number) => String(value).padStart(2, "0");

const monthTitle = (month: number) => {
  const name = MONTH_FULL[month] ?? "";
  return `${name.charAt(0).toUpperCase()}${name.slice(1)}`;
};

const monthCells = (year: number, month: number) => {
  const firstKey = `${year}-${pad(month + 1)}-01`;
  const weekday = toDateTime(firstKey, "12:00").getUTCDay();
  const mondayOffset = (weekday + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells: Array<string | null> = Array.from(
    { length: mondayOffset },
    () => null,
  );
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push(`${year}-${pad(month + 1)}-${pad(day)}`);
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
};

const statusCopy = (appointment: ManagedAppointmentView) => {
  if (appointment.status === "cancelled") {
    return "Ovaj termin je otkazan.";
  }
  if (appointment.status === "completed") {
    return "Ovaj termin je završen.";
  }
  if (appointment.status === "no_show") {
    return "Ovaj termin je označen kao nedolazak.";
  }
  if (appointment.status === "pending" && appointment.clientRescheduleRequested) {
    return "Zahtev za promenu je poslat — čeka potvrdu salona.";
  }
  if (appointment.status === "pending") {
    return "Termin čeka potvrdu salona.";
  }
  if (new Date(appointment.startTime).getTime() <= Date.now()) {
    return "Termin je već prošao ili je u toku.";
  }
  return null;
};

export function ManageAppointmentPage({
  token,
  initial,
  initialError = "",
  salonName,
  salonPhone,
}: ManagePageProps) {
  const [appointment, setAppointment] = useState<ManagedAppointmentView | null>(
    initial,
  );
  const [error, setError] = useState(initialError);
  const [message, setMessage] = useState("");
  const [showCancel, setShowCancel] = useState(false);
  const [showChange, setShowChange] = useState(false);
  const today = todayInSalon();
  const [{ year, month }, setView] = useState(() => {
    const [y, m] = today.split("-").map(Number);
    return { year: y, month: m - 1 };
  });
  const [selectedDate, setSelectedDate] = useState(today);
  const [slots, setSlots] = useState<string[]>([]);
  const [slotsForDate, setSlotsForDate] = useState<string | null>(null);
  const [pickedSlot, setPickedSlot] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);

  const cells = useMemo(() => monthCells(year, month), [year, month]);
  const lastDate = lastBookableDate(today, appointment?.horizon);
  const atCurrentMonth = `${year}-${pad(month + 1)}` === today.slice(0, 7);
  const atLastMonth = `${year}-${pad(month + 1)}` >= lastDate.slice(0, 7);
  const loadingSlots = showChange && slotsForDate !== selectedDate;

  const refresh = useCallback(async () => {
    const result = await getManagedAppointment(token);
    if (!result.ok) {
      setAppointment(null);
      setError(result.error);
      return;
    }
    setAppointment(result.appointment);
    setError("");
  }, [token]);

  useEffect(() => {
    if (!showChange) return;
    let cancelled = false;
    void getChangeSlots(token, selectedDate)
      .then((result) => {
        if (cancelled) return;
        if (!result.ok) {
          setSlots([]);
          setSlotsForDate(selectedDate);
          setMessage(result.error);
          return;
        }
        setSlots(result.slots);
        setSlotsForDate(selectedDate);
        setMessage("");
      })
      .catch((loadError) => {
        if (cancelled) return;
        setSlots([]);
        setSlotsForDate(selectedDate);
        setMessage(
          errorText(loadError, "Greška pri učitavanju termina."),
        );
      });
    return () => {
      cancelled = true;
    };
  }, [selectedDate, showChange, token]);

  const shiftMonth = (delta: number) => {
    setView((current) => {
      const next = new Date(Date.UTC(current.year, current.month + delta, 1));
      const nextYear = next.getUTCFullYear();
      const nextMonth = next.getUTCMonth();
      const [todayYear, todayMonth] = today.split("-").map(Number);
      if (
        delta < 0 &&
        isMonthBefore(nextYear, nextMonth, todayYear, todayMonth - 1)
      ) {
        return current;
      }
      return { year: nextYear, month: nextMonth };
    });
  };

  const handleCancel = async () => {
    const result = await cancelByManageToken(token);
    if (!result.ok) {
      setMessage(result.error);
      setShowCancel(false);
      return;
    }
    setShowCancel(false);
    setMessage("Termin je otkazan.");
    await refresh();
  };

  const handleRequestChange = async () => {
    if (!pickedSlot || saving) return;
    setSaving(true);
    setMessage("");
    const result = await requestChangeByManageToken(
      token,
      selectedDate,
      pickedSlot,
    );
    setSaving(false);
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    setShowChange(false);
    setPickedSlot(null);
    setMessage(
      result.confirmed
        ? "Termin je pomeren. Potvrda Vam stiže na email."
        : "Zahtev za promenu je poslat.",
    );
    await refresh();
  };

  const handleWithdraw = async () => {
    if (withdrawing) return;
    setWithdrawing(true);
    setMessage("");
    const result = await withdrawChangeByManageToken(token);
    setMessage(
      result.ok
        ? "Odustali ste od promene. Važi Vaš dosadašnji termin."
        : result.error,
    );
    await refresh();
    setWithdrawing(false);
  };

  if (!appointment) {
    return (
      <DeadEnd
        brand={salonName}
        title={
          error === INVALID_LINK ? "Termin nije pronađen" : "Termin nije učitan"
        }
        message={
          error === INVALID_LINK
            ? "Link nije ceo ili više ne važi. Otvorite ga ponovo iz emaila ili pozovite salon."
            : "Osvežite stranicu da vidite kako termin sada stoji."
        }
        homeLabel="Idi na sajt salona"
        phone={salonPhone}
      />
    );
  }

  const start = new Date(appointment.startTime);
  const end = new Date(appointment.endTime);
  const dateKey = toDateKey(start);
  const notice = statusCopy(appointment);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col px-6 py-10 text-foreground">
      <p className="font-display text-sm tracking-[0.25em] text-accent-text">
        {appointment.salonName}
      </p>
      <h1 className="mt-3 text-2xl font-semibold">Vaš termin</h1>

      <div className="mt-6 rounded-2xl border border-accent-muted/25 bg-surface p-4 text-sm">
        <p className="font-medium">
          {formatTime(start)} – {formatTime(end)} · {appointment.serviceName}
        </p>
        <p className="mt-1 text-muted">{formatClosedDateLabel(dateKey)}</p>
        {appointment.staffName ? (
          <p className="mt-1 text-muted">Zaposleni: {appointment.staffName}</p>
        ) : null}
        <p className="mt-1 text-muted">{appointment.clientName}</p>
        {appointment.note ? (
          <p className="mt-1 text-muted">Napomena: {appointment.note}</p>
        ) : null}
      </div>

      {appointment.canAddToCalendar ? (
        // A file, not a page: the router has nothing to show for it.
        <a
          href={`/termin/${encodeURIComponent(token)}/kalendar`}
          className="mt-3 self-start px-1 text-sm font-medium text-accent-text underline-offset-2 hover:underline"
        >
          Dodaj u kalendar
        </a>
      ) : null}

      {notice ? (
        <p className="mt-4 rounded-xl border border-accent-muted/20 bg-surface p-3 text-sm text-muted">
          {notice}
        </p>
      ) : null}

      {message ? (
        <p
          role="status"
          className="mt-4 rounded-xl border border-accent-muted/20 bg-surface p-3 text-sm"
        >
          {message}
        </p>
      ) : null}

      {appointment.change ? (
        <section className="mt-4 rounded-2xl border border-accent bg-accent-muted/10 p-4 text-sm">
          <h2 className="font-medium">Promena čeka odgovor salona</h2>
          <p className="mt-1">
            Traženo vreme: {formatEventWhen(appointment.change.startTime)}
          </p>
          <p className="mt-2 text-muted">
            Dok salon ne potvrdi, važi termin iznad, a novo vreme Vam čuvamo.
            Ako salon ne odgovori do{" "}
            {formatEventWhen(appointment.change.answerBy)}, ostaje dosadašnji
            termin. Odgovor stiže na email.
          </p>
          <button
            type="button"
            disabled={withdrawing}
            aria-busy={withdrawing || undefined}
            onClick={() => void handleWithdraw()}
            className="mt-3 rounded-full border border-accent-muted/40 bg-surface px-4 py-2 text-sm transition hover:border-accent disabled:cursor-not-allowed disabled:opacity-40"
          >
            Odustani od promene
          </button>
        </section>
      ) : null}

      {appointment.manageNotice ? (
        <p className="mt-4 rounded-xl border border-accent-muted/20 bg-surface p-3 text-sm text-muted">
          {appointment.manageNotice}
        </p>
      ) : null}

      {(appointment.canCancel || appointment.canRequestChange) && (
        <div className="mt-6 grid gap-3">
          {appointment.canRequestChange ? (
            <button
              type="button"
              onClick={() => {
                setShowChange(true);
                setMessage("");
                setPickedSlot(null);
              }}
              className="rounded-full bg-accent px-6 py-3 font-display font-medium text-on-accent transition hover:bg-accent-hover"
            >
              {appointment.autoConfirm ? "Promeni termin" : "Zatraži promenu"}
            </button>
          ) : null}
          {appointment.canCancel ? (
            <button
              type="button"
              onClick={() => setShowCancel(true)}
              className="rounded-full border border-danger/40 px-6 py-3 text-sm transition hover:bg-danger/20"
            >
              Otkaži termin
            </button>
          ) : null}
        </div>
      )}

      {appointment.rebookPath ? (
        <Link
          href={appointment.rebookPath}
          className="mt-6 rounded-full bg-accent px-6 py-3 text-center font-display font-medium text-on-accent transition hover:bg-accent-hover"
        >
          Zakaži ponovo
        </Link>
      ) : null}

      {appointment.canRequestChange ? (
        <p className="mt-4 text-xs text-muted">
          {appointment.autoConfirm
            ? "Novi termin važi odmah, a stari se oslobađa. Salon će biti obavešten."
            : "Promenom šaljete zahtev salonu. Dok salon ne potvrdi novo vreme, važi ovaj termin."}
        </p>
      ) : null}

      {showCancel ? (
        <ConfirmCancelModal
          title="Otkaži termin?"
          message="Termin će biti otkazan odmah. Salon će biti obavešten."
          confirmLabel="Otkaži termin"
          cancelLabel="Zadrži termin"
          onConfirm={handleCancel}
          onClose={() => setShowCancel(false)}
        />
      ) : null}

      {showChange ? (
        <Dialog
          onClose={() => setShowChange(false)}
          labelledBy="request-change-title"
          allowEscape={!saving}
          backdropClassName="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center overscroll-none bg-black/70 p-4"
          className="animate-modal-panel flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-accent-muted/30 bg-surface text-foreground shadow-2xl"
        >
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-6 pb-4">
                <h3 id="request-change-title" className="text-xl font-semibold">
                  {appointment.autoConfirm ? "Promeni termin" : "Zatraži promenu"}
                </h3>
                <p className="mt-2 text-sm text-muted">
                  {appointment.autoConfirm
                    ? "Izaberite novi datum i sat. Novi termin važi odmah."
                    : "Izaberite novi datum i sat. Sadašnji termin važi dok salon ne potvrdi novi."}
                </p>

                <div className="mt-4 mb-3 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => shiftMonth(-1)}
                    disabled={atCurrentMonth}
                    className={`rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition ${
                      atCurrentMonth
                        ? "cursor-not-allowed opacity-40"
                        : "hover:bg-accent-muted/20"
                    }`}
                  >
                    Nazad
                  </button>
                  <h4 className="text-center text-sm font-medium">
                    {monthTitle(month)}
                  </h4>
                  <button
                    type="button"
                    onClick={() => shiftMonth(1)}
                    disabled={atLastMonth}
                    className={`rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition ${
                      atLastMonth
                        ? "cursor-not-allowed opacity-40"
                        : "hover:bg-accent-muted/20"
                    }`}
                  >
                    Dalje
                  </button>
                </div>

                <div className="grid min-w-0 grid-cols-7 gap-1 text-center text-[11px] text-muted sm:text-xs">
                  {WEEKDAYS.map((label) => (
                    <div key={label} className="py-1">
                      {label}
                    </div>
                  ))}
                  {cells.map((cellDate, index) => {
                    if (!cellDate) {
                      return <div key={`empty-${index}`} className="min-h-10" />;
                    }
                    const isPast = cellDate < today || cellDate > lastDate;
                    const isToday = cellDate === today;
                    const isSelected = cellDate === selectedDate;
                    const dayNumber = Number(cellDate.slice(8, 10));
                    return (
                      <button
                        key={cellDate}
                        type="button"
                        disabled={isPast}
                        onClick={() => {
                          setSelectedDate(cellDate);
                          setPickedSlot(null);
                          setMessage("");
                        }}
                        className={`flex min-h-10 min-w-0 flex-col items-center justify-center rounded-lg border px-0.5 py-1 transition ${
                          isPast
                            ? "cursor-not-allowed border-transparent text-muted/40"
                            : isSelected
                              ? "border-accent bg-accent-muted/20 text-foreground"
                              : isToday
                                ? "border-accent-muted/60 text-foreground hover:bg-accent-muted/10"
                                : "border-transparent text-foreground hover:border-accent-muted/30 hover:bg-accent-muted/10"
                        }`}
                      >
                        <span className="text-sm">{dayNumber}</span>
                      </button>
                    );
                  })}
                </div>

                <p className="mt-4 text-sm font-medium">
                  {formatClosedDateLabel(selectedDate)}
                </p>
                {loadingSlots ? (
                  <p className="mt-2 text-sm text-muted">Učitavanje...</p>
                ) : slots.length === 0 ? (
                  <p className="mt-2 text-sm text-muted">
                    Nema slobodnih termina za ovaj dan.
                  </p>
                ) : (
                  <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {slots.map((slot) => (
                      <button
                        type="button"
                        key={slot}
                        onClick={() => setPickedSlot(slot)}
                        className={`rounded-lg border px-3 py-3 text-sm transition ${
                          pickedSlot === slot
                            ? "border-accent bg-accent text-on-accent"
                            : "border-accent-muted/30 bg-surface hover:border-accent"
                        }`}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                )}

                {message ? (
                  <p className="mt-3 text-sm text-muted">{message}</p>
                ) : null}
              </div>

              <div className="grid shrink-0 grid-cols-2 gap-3 border-t border-accent-muted/20 bg-surface px-6 py-4">
                <button
                  type="button"
                  onClick={() => setShowChange(false)}
                  className="rounded-full border border-accent-muted/30 px-4 py-3 text-sm transition hover:border-accent"
                >
                  Odustani
                </button>
                <button
                  type="button"
                  disabled={!pickedSlot || saving}
                  onClick={() => void handleRequestChange()}
                  className="rounded-full bg-accent px-4 py-3 text-sm font-medium text-on-accent transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {saving ? (
                    <span className="inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  ) : appointment.autoConfirm ? (
                    "Promeni termin"
                  ) : (
                    "Pošalji zahtev"
                  )}
                </button>
              </div>
        </Dialog>
      ) : null}
    </main>
  );
}
