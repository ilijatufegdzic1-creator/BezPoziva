"use client";

import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  refreshStaffHome,
  staffCancel,
  staffClientHistory,
  staffConfirmRequest,
  staffCreateAppointment,
  staffMarkNoShow,
  staffRejectRequest,
  staffReschedule,
  staffRescheduleDay,
  staffSaveClientNote,
  staffSaveHours,
  staffSignOut,
} from "@/app/tim/actions";
import { MAX_CLIENT_NOTE } from "@/app/admin/klijenti/client-text";
import { weekTitle } from "@/components/AdminCalendarPicker";
import { AdminDayAgenda } from "@/components/AdminDayAgenda";
import { AdminNewAppointmentDialog } from "@/components/AdminNewAppointmentDialog";
import { ConfirmCancelModal } from "@/components/ConfirmCancelModal";
import { Dialog } from "@/components/Dialog";
import { HoursDayRows, useSavedHours } from "@/components/HoursDayRows";
import { HoursSummaryList } from "@/components/HoursSummaryList";
import { PendingBadge } from "@/components/PendingBadge";
import { RatingStars } from "@/components/RatingStars";
import { RescheduleModal } from "@/components/RescheduleModal";
import { SaveButton } from "@/components/SaveButton";
import {
  type Appointment,
  CANCEL_APPOINTMENT_LABELS,
  addCalendarDays,
  appointmentServiceLabel,
  canMarkNoShow,
  cancelQuestion,
  formatDayLabel,
  formatTime,
  toDateKey,
  weekStartMonday,
  weekdayInSalon,
} from "@/lib/booking";
import {
  changeLabel,
  DECLINE_CHANGE_QUESTION,
} from "@/lib/appointment-change";
import { formatRating } from "@/lib/booking-rules";
import {
  awayOn,
  buildDayGrid,
  minutesToTime,
  termsLabel,
  timeToMinutes,
} from "@/lib/day-grid";
import { formatEventWhen } from "@/lib/salon-events";
import { isFresh, sentAgoLabel } from "@/lib/sent-ago";
import { timeOffLabel } from "@/lib/time-off";
// Types only: the module itself stays on the server.
import type { StaffClientHistory } from "@/lib/staff/client-history";
import type { StaffHome } from "@/lib/staff/data";
import {
  STAFF_DAYS_AHEAD,
  STAFF_DAYS_BACK,
  mayMoveAsStaff,
  seesTeam,
} from "@/lib/staff-access";
import { staffColorResolver } from "@/lib/staff-colors";
import { useNowMs } from "@/lib/use-now-ms";
import { useSalonNow } from "@/lib/use-salon-now";

/** How many more days one step past the loaded ones brings. */
const EARLIER_DAYS = 14;

type Tab = "day" | "week" | "team" | "me";

const cardClass = "rounded-2xl border border-accent-muted/25 bg-surface p-4";
const quietButton =
  "rounded-full border border-accent-muted/40 px-4 py-2 text-sm transition hover:border-accent disabled:opacity-50";
const arrowButton =
  "grid size-10 shrink-0 place-items-center rounded-full border border-accent-muted/30 text-lg disabled:opacity-30";
const mainButton =
  "rounded-full bg-accent px-4 py-2 text-sm font-medium text-on-accent transition hover:bg-accent-hover disabled:opacity-50";

const timeRange = (appointment: Appointment) =>
  `${formatTime(new Date(appointment.startTime))}–${formatTime(
    new Date(appointment.endTime),
  )}`;

const dayOf = (appointment: { startTime: string }) =>
  toDateKey(new Date(appointment.startTime));

/**
 * An employee's own page: today's appointments first, then the weeks, the
 * colleagues (when the salon shows them) and their own details. What can be
 * seen and done here is decided by the salon and checked again on the server.
 */
export function StaffApp({
  initial,
  preview = false,
}: {
  initial: StaffHome;
  /** The admin is looking at the page; nobody is signed in to sign out. */
  preview?: boolean;
}) {
  const now = useSalonNow();
  const nowMs = useNowMs();
  const [home, setHome] = useState(initial);
  const [tab, setTab] = useState<Tab>("day");
  const [date, setDate] = useState(initial.today);
  // The Monday of the week open on "Raspored"; null is always this week.
  const [week, setWeek] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [rejectId, setRejectId] = useState<string | null>(null);
  // The request being confirmed, so its buttons wait and a second tap is lost.
  const [answeringId, setAnsweringId] = useState<string | null>(null);
  const [adding, setAdding] = useState<{ start: number | null } | null>(null);
  const [notice, setNotice] = useState("");
  const [signedOut, setSignedOut] = useState(false);
  const [earlierFailed, setEarlierFailed] = useState(false);
  // The first day asked for so far; every refresh keeps what was opened.
  const from = useRef(initial.from);
  // The first day that has actually arrived.
  const held = useRef(initial.from);
  // Only the answer to the newest request may replace the page.
  const latest = useRef(0);

  const { permissions, employee, services, appointments } = home;
  const today = now.dateKey;
  // Alone in the salon there is no team to show.
  const showTeam = seesTeam(permissions) && home.team.length > 0;

  const refresh = useCallback(async () => {
    const request = ++latest.current;
    const result = await refreshStaffHome(from.current).catch(() => null);
    if (request !== latest.current) return;
    if (result?.ok) {
      held.current = result.home.from;
      setHome(result.home);
      return;
    }
    // Earlier days that did not arrive can be asked for again.
    from.current = held.current;
    setEarlierFailed(true);
    // The owner may have taken the link away since the page was opened.
    if (result?.error.startsWith("Link više ne važi")) setSignedOut(true);
  }, []);

  // A phone keeps the page open for hours; catch up when it comes back.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [refresh]);

  const oldest = addCalendarDays(today, -STAFF_DAYS_BACK);
  const loaded = date >= home.from;

  /** Reads earlier days, a little before they are needed. */
  const reachBack = (dateKey: string) => {
    const needed = addCalendarDays(dateKey, -2);
    if (needed >= from.current || from.current <= oldest) return;
    const wanted = addCalendarDays(dateKey, -EARLIER_DAYS);
    from.current = wanted < oldest ? oldest : wanted;
    setEarlierFailed(false);
    void refresh();
  };

  const goTo = (dateKey: string) => {
    setDate(dateKey);
    reachBack(dateKey);
  };

  const thisWeek = weekStartMonday(today);
  const shownWeek = week ?? thisWeek;
  const goToWeek = (monday: string) => {
    setWeek(monday === thisWeek ? null : monday);
    reachBack(monday);
  };

  const self = useMemo(
    () => [{ id: employee.id, name: employee.name }],
    [employee.id, employee.name],
  );
  const colorFor = useMemo(
    () => staffColorResolver([{ id: employee.id }, ...home.team]),
    [employee.id, home.team],
  );

  const grid = useMemo(
    () =>
      buildDayGrid({
        dateKey: date,
        appointments,
        employees: self,
        schedule: home.schedule,
        onlyEmployeeId: employee.id,
      }),
    [appointments, date, employee.id, home.schedule, self],
  );

  const dayAppointments = useMemo(
    () => appointments.filter((item) => dayOf(item) === date),
    [appointments, date],
  );

  /** Whether that moment has come, by the salon's clock (half a minute fine). */
  const reached = (iso: string) => {
    const moment = new Date(iso);
    const day = toDateKey(moment);
    return (
      day < now.dateKey ||
      (day === now.dateKey && timeToMinutes(formatTime(moment)) <= now.minutes)
    );
  };

  // The one in the chair now, or else the next one today.
  const upNext =
    date === today
      ? (dayAppointments.find(
          (item) => item.status === "confirmed" && !reached(item.endTime),
        ) ?? null)
      : null;

  const opened = appointments.find((item) => item.id === openId) ?? null;
  const moving =
    [...appointments, ...home.requests].find((item) => item.id === movingId) ??
    null;

  const started = (appointment: Appointment) => reached(appointment.startTime);
  const mayMarkNoShow = (appointment: Appointment) =>
    permissions.markNoShow &&
    started(appointment) &&
    canMarkNoShow(appointment.startTime, appointment.status);
  const mayChange = (appointment: Appointment) =>
    appointment.status === "confirmed" &&
    mayMoveAsStaff(appointment, employee.id, permissions) &&
    !started(appointment);

  const act = async (
    work: () => Promise<{ ok: true } | { ok: false; error: string }>,
    done: string,
  ) => {
    setNotice("");
    const result = await work();
    if (!result.ok) {
      setNotice(result.error);
      return false;
    }
    setOpenId(null);
    setNotice(done);
    await refresh();
    return true;
  };

  if (signedOut) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-center px-6 py-10 text-foreground">
        <h1 className="font-display text-2xl font-semibold">Link više ne važi</h1>
        <p className="mt-3 text-sm text-muted">
          Zatražite nov link od vlasnika salona.
        </p>
      </main>
    );
  }

  const tabs: Array<{ id: Tab; label: string }> = [
    { id: "day", label: "Danas" },
    { id: "week", label: "Raspored" },
    ...(showTeam ? [{ id: "team" as const, label: "Tim" }] : []),
    { id: "me", label: "Ja" },
  ];
  const markerIndex = tabs.findIndex((item) => item.id === tab);

  const dayHeader = (
    <div className="flex items-center justify-between gap-2">
      <button
        type="button"
        aria-label="Prethodni dan"
        disabled={date <= oldest}
        onClick={() => goTo(addCalendarDays(date, -1))}
        className={arrowButton}
      >
        ‹
      </button>
      <div className="min-w-0 text-center">
        <p className="truncate font-display text-lg font-semibold first-letter:uppercase">
          {formatDayLabel(date).full}
        </p>
        {date === today ? null : (
          <button
            type="button"
            onClick={() => setDate(today)}
            className="text-xs text-accent-text underline"
          >
            Nazad na danas
          </button>
        )}
      </div>
      <button
        type="button"
        aria-label="Sledeći dan"
        onClick={() => setDate(addCalendarDays(date, 1))}
        className={arrowButton}
      >
        ›
      </button>
    </div>
  );

  // Shown in place of past days until their appointments arrive.
  const waitingFrom = (dateKey: string) => (
    <div role="status" className="grid justify-items-center gap-3 text-sm text-muted">
      {earlierFailed ? (
        <>
          <p>Stari termini nisu učitani.</p>
          <button
            type="button"
            className={quietButton}
            onClick={() => reachBack(dateKey)}
          >
            Pokušaj ponovo
          </button>
        </>
      ) : (
        <p>Učitavanje termina…</p>
      )}
    </div>
  );

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col text-foreground">
      <main className="flex-1 px-4 pt-6 pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))]">
        <p className="font-display text-xs tracking-[0.25em] text-accent-text">
          {home.salonName}
        </p>

        {notice ? (
          <p
            role="status"
            className="mt-3 rounded-xl border border-accent-muted/30 bg-surface px-3 py-2 text-sm"
          >
            {notice}
          </p>
        ) : null}

        {tab === "day" && home.requests.length > 0 ? (
          <section
            aria-labelledby="requests-title"
            className="mt-3 rounded-2xl border border-accent bg-accent-muted/10 p-3"
          >
            <h2 id="requests-title" className="px-1 text-sm font-semibold">
              Čeka potvrdu · {home.requests.length}
            </h2>
            <ul className="mt-2 grid gap-2">
              {home.requests.map((request) => {
                const busy = answeringId === request.id;
                const { change } = request;
                // An older kind of request moved the reservation itself, whose
                // time of sending would say when it was first made.
                const changed = Boolean(request.clientRescheduleRequested);
                const sentAgo =
                  nowMs === null || (changed && !change)
                    ? ""
                    : sentAgoLabel(request.createdAt, nowMs);
                const badge = changed
                  ? "Promena"
                  : isFresh(request.createdAt, nowMs)
                    ? "Novo"
                    : "";
                return (
                  <li key={request.id} className={cardClass}>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-medium text-accent-text first-letter:uppercase">
                        {formatDayLabel(dayOf(request)).full} ·{" "}
                        {timeRange(request)}
                      </p>
                      {badge ? (
                        <span className="shrink-0 rounded-full border border-accent/40 bg-accent-muted/20 px-2 py-0.5 text-[11px] font-medium text-accent-text">
                          {badge}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 font-semibold [overflow-wrap:anywhere]">
                      {request.clientName}
                    </p>
                    {change ? (
                      <p className="text-sm">
                        Promena {changeLabel(change.from, request.startTime)}
                        <span className="block text-xs text-muted">
                          Bez odgovora do {formatEventWhen(change.answerBy)}{" "}
                          klijentu ostaje stari termin.
                        </span>
                      </p>
                    ) : null}
                    <p className="text-sm text-muted">
                      {appointmentServiceLabel(services, request)}
                    </p>
                    {request.note ? (
                      <p className="mt-1 text-sm text-muted [overflow-wrap:anywhere]">
                        „{request.note}”
                      </p>
                    ) : null}
                    {sentAgo ? (
                      <p className="mt-1 text-xs text-muted">
                        Poslato {sentAgo}
                      </p>
                    ) : null}
                    {request.staffId ? null : (
                      <p className="mt-1 text-xs text-muted">
                        Klijent je izabrao „Prvi slobodni”. Ako potvrdite,
                        termin je Vaš.
                      </p>
                    )}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {permissions.confirmRequests ? (
                        <button
                          type="button"
                          disabled={answeringId !== null}
                          aria-busy={busy || undefined}
                          className={mainButton}
                          onClick={async () => {
                            setAnsweringId(request.id);
                            const done = await act(
                              () => staffConfirmRequest(request.id),
                              change
                                ? "Promena je potvrđena."
                                : "Termin je potvrđen.",
                            );
                            // Somebody else may have answered it meanwhile:
                            // the list must not go on showing it.
                            if (!done) await refresh();
                            setAnsweringId(null);
                          }}
                        >
                          {busy ? "Potvrđujem…" : "Potvrdi"}
                        </button>
                      ) : null}
                      {mayMoveAsStaff(request, employee.id, permissions) ? (
                        <button
                          type="button"
                          disabled={answeringId !== null}
                          className={quietButton}
                          onClick={() => setMovingId(request.id)}
                        >
                          Pomeri
                        </button>
                      ) : null}
                      {permissions.rejectRequests && request.staffId ? (
                        <button
                          type="button"
                          disabled={answeringId !== null}
                          className={quietButton}
                          onClick={() => setRejectId(request.id)}
                        >
                          Odbij
                        </button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        {tab === "day" ? (
          <section className="mt-3 grid gap-4">
            {dayHeader}
            <p className="text-center text-sm text-muted">
              {employee.name} ·{" "}
              {awayOn(home.schedule, employee.id, date) ? "odmor · " : ""}
              {!loaded
                ? "…"
                : dayAppointments.length === 0
                  ? "nema termina"
                  : termsLabel(dayAppointments.length)}
            </p>

            {upNext ? (
              <div className="rounded-2xl border border-accent bg-accent-muted/15 p-4">
                <p className="text-xs font-medium text-accent-text">
                  {started(upNext) ? "U toku" : "Sledeći"} · {timeRange(upNext)}
                </p>
                <p className="mt-1 text-lg font-semibold [overflow-wrap:anywhere]">
                  {upNext.clientName}
                </p>
                <p className="text-sm text-muted">
                  {appointmentServiceLabel(services, upNext)}
                </p>
                {upNext.note ? (
                  <p className="mt-2 text-sm [overflow-wrap:anywhere]">
                    „{upNext.note}“
                  </p>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-2">
                  {upNext.phone ? (
                    <a href={`tel:${upNext.phone}`} className={mainButton}>
                      Pozovi
                    </a>
                  ) : null}
                  {mayMarkNoShow(upNext) ? (
                    <button
                      type="button"
                      className={quietButton}
                      onClick={() =>
                        void act(
                          () => staffMarkNoShow(upNext.id),
                          "Upisano: klijent nije došao.",
                        )
                      }
                    >
                      Nije došao
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className={quietButton}
                    onClick={() => setOpenId(upNext.id)}
                  >
                    Detalji
                  </button>
                </div>
              </div>
            ) : null}

            {!loaded ? (
              waitingFrom(date)
            ) : grid ? (
              <AdminDayAgenda
                dateKey={date}
                grid={grid}
                services={services}
                showStaff={false}
                colorFor={colorFor}
                onOpen={(appointment) => setOpenId(appointment.id)}
                onAdd={
                  permissions.book && date >= today
                    ? (range) => setAdding({ start: range.start })
                    : undefined
                }
              />
            ) : (
              <p className="text-center text-sm text-muted">
                {awayOn(home.schedule, employee.id, date)
                  ? "Ovog dana ste na odmoru i nema upisanih termina."
                  : "Ovog dana ne radite i nema upisanih termina."}
              </p>
            )}

            {permissions.book && date >= today ? (
              <button
                type="button"
                className={`${mainButton} justify-self-center px-6 py-3`}
                onClick={() => setAdding({ start: null })}
              >
                + Novi termin
              </button>
            ) : null}
          </section>
        ) : null}

        {tab === "week" ? (
          <WeekTab
            home={home}
            today={today}
            monday={shownWeek}
            thisWeek={thisWeek}
            oldest={oldest}
            onWeek={goToWeek}
            waiting={shownWeek < home.from ? waitingFrom(shownWeek) : null}
            onPick={(dateKey) => {
              goTo(dateKey);
              setTab("day");
            }}
          />
        ) : null}

        {tab === "team" && showTeam ? (
          <section className="mt-3 grid gap-4">
            {dayHeader}
            {loaded ? <TeamTab home={home} date={date} /> : waitingFrom(date)}
          </section>
        ) : null}

        {tab === "me" ? (
          <MeTab
            home={home}
            onSaved={() => void refresh()}
            onSignOut={
              preview
                ? undefined
                : async () => {
                    await staffSignOut();
                    setSignedOut(true);
                  }
            }
          />
        ) : null}
      </main>

      <nav
        aria-label="Stranice"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-accent-muted/20 bg-surface/95 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-sm"
      >
        <div
          className="relative mx-auto grid max-w-lg gap-1 px-2 py-1.5"
          style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
        >
          {/* The same marker as in the admin's bar: it slides to the open tab.
              One column wide, and each step is a column plus the gap. */}
          {markerIndex >= 0 ? (
            <span
              aria-hidden
              className="pointer-events-none absolute inset-y-1.5 left-2 rounded-xl bg-accent-muted/20 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
              style={{
                // The bar minus its side padding and the gaps between columns.
                width: `calc((100% - 1rem - ${tabs.length - 1} * 0.25rem) / ${tabs.length})`,
                transform: `translateX(calc(${markerIndex} * (100% + 0.25rem)))`,
              }}
            />
          ) : null}
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-current={tab === item.id ? "page" : undefined}
              onClick={() => {
                setTab(item.id);
                setNotice("");
              }}
              className={`press relative rounded-xl px-1 py-3 text-sm transition ${
                tab === item.id
                  ? "text-foreground"
                  : "text-muted hover:text-foreground"
              }`}
            >
              {/* The requests are answered on "Danas"; the count is seen from
                  every tab. */}
              {item.id === "day" && home.requests.length > 0 ? (
                <span className="inline-flex items-center gap-1.5">
                  {item.label}
                  <span className="sr-only">, čeka potvrdu:</span>
                  <PendingBadge
                    count={home.requests.length}
                    className="flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-on-accent"
                  />
                </span>
              ) : (
                item.label
              )}
            </button>
          ))}
        </div>
      </nav>

      {opened ? (
        <Dialog
          onClose={() => setOpenId(null)}
          labelledBy="staff-appointment-title"
          closeOnBackdropClick
          className="animate-modal-panel w-full max-w-md rounded-3xl border border-accent-muted/30 bg-surface p-6 text-foreground shadow-2xl"
        >
          <p className="text-sm text-muted first-letter:uppercase">
            {formatDayLabel(dayOf(opened)).full} · {timeRange(opened)}
          </p>
          <h2
            id="staff-appointment-title"
            className="mt-1 text-xl font-semibold [overflow-wrap:anywhere]"
          >
            {opened.clientName}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {appointmentServiceLabel(services, opened)}
          </p>
          {opened.phone ? (
            <p className="mt-3 text-sm">
              Telefon:{" "}
              <a href={`tel:${opened.phone}`} className="underline">
                {opened.phone}
              </a>
            </p>
          ) : null}
          {opened.note ? (
            <p className="mt-3 text-sm [overflow-wrap:anywhere]">
              <span className="text-muted">Napomena klijenta: </span>
              {opened.note}
            </p>
          ) : null}
          {home.clientNotes[opened.id] !== undefined ? (
            <ClientNote
              key={opened.id}
              appointmentId={opened.id}
              note={home.clientNotes[opened.id]}
              onSaved={(note) => {
                setHome((current) => ({
                  ...current,
                  clientNotes: { ...current.clientNotes, [opened.id]: note },
                }));
                // The same client may have other appointments here.
                void refresh();
              }}
            />
          ) : null}

          {permissions.clientHistory ? (
            <ClientHistory key={`history-${opened.id}`} appointmentId={opened.id} />
          ) : null}

          <div className="mt-5 flex flex-wrap gap-2">
            {opened.phone ? (
              <a href={`tel:${opened.phone}`} className={mainButton}>
                Pozovi
              </a>
            ) : null}
            {mayMarkNoShow(opened) ? (
              <button
                type="button"
                className={quietButton}
                onClick={() =>
                  void act(
                    () => staffMarkNoShow(opened.id),
                    "Upisano: klijent nije došao.",
                  )
                }
              >
                Nije došao
              </button>
            ) : null}
            {mayChange(opened) ? (
              <>
                <button
                  type="button"
                  className={quietButton}
                  onClick={() => {
                    setMovingId(opened.id);
                    setOpenId(null);
                  }}
                >
                  Pomeri
                </button>
                <button
                  type="button"
                  className="rounded-full border border-danger/40 px-4 py-2 text-sm text-danger transition hover:bg-danger/10"
                  onClick={() => {
                    setCancelId(opened.id);
                    setOpenId(null);
                  }}
                >
                  Otkaži
                </button>
              </>
            ) : null}
            <button
              type="button"
              className={`${quietButton} ml-auto`}
              onClick={() => setOpenId(null)}
            >
              Zatvori
            </button>
          </div>
        </Dialog>
      ) : null}

      {rejectId ? (
        <ConfirmCancelModal
          {...(home.requests.find((item) => item.id === rejectId)?.change
            ? DECLINE_CHANGE_QUESTION
            : {
                title: "Odbijate ovaj zahtev?",
                message: "Termin se otkazuje i oslobađa za druge klijente.",
                confirmLabel: "Odbij zahtev",
                cancelLabel: "Ostavi",
              })}
          onConfirm={async () => {
            const id = rejectId;
            setRejectId(null);
            const done = await act(
              () => staffRejectRequest(id),
              "Zahtev je odbijen.",
            );
            if (!done) await refresh();
          }}
          onClose={() => setRejectId(null)}
        />
      ) : null}

      {cancelId ? (
        <ConfirmCancelModal
          title={cancelQuestion(
            appointments.find((item) => item.id === cancelId),
          )}
          {...CANCEL_APPOINTMENT_LABELS}
          onConfirm={async () => {
            const id = cancelId;
            setCancelId(null);
            await act(() => staffCancel(id), "Termin je otkazan.");
          }}
          onClose={() => setCancelId(null)}
        />
      ) : null}

      {moving ? (
        <RescheduleModal
          appointment={moving}
          services={services}
          onLoadDay={(appointmentId, dateKey) =>
            staffRescheduleDay(appointmentId, dateKey)
          }
          onConfirm={async (dateKey, slot, options) => {
            const result = await staffReschedule(
              moving.id,
              dateKey,
              slot,
              options.minutes,
            );
            if (!result.ok) return result;
            setMovingId(null);
            if (moving.status === "pending") {
              // Still among the requests above, at its new time.
              setNotice("Zahtev je pomeren. Još čeka potvrdu.");
            } else {
              setDate(dateKey);
              setNotice("Termin je pomeren.");
            }
            await refresh();
            return { ok: true as const };
          }}
          onClose={() => setMovingId(null)}
          allowOverlap={false}
        />
      ) : null}

      {adding ? (
        <AdminNewAppointmentDialog
          initialDate={date < today ? today : date}
          initialStart={adding.start}
          initialStaffId={employee.id}
          employees={self}
          services={services.filter((item) => !item.archived)}
          employeeServices={home.ownServiceIds.map((serviceId) => ({
            employeeId: employee.id,
            serviceId,
          }))}
          schedule={home.schedule}
          appointments={appointments}
          colorFor={colorFor}
          onSave={async (input) => {
            const result = await staffCreateAppointment({
              serviceIds: input.serviceIds,
              date: input.date,
              slot: input.slot,
              minutes: input.minutes,
              clientName: input.clientName,
              phone: input.phone,
              email: input.email,
              note: input.note,
            });
            if (!result.ok) return result;
            setAdding(null);
            setDate(input.date);
            setNotice("Termin je upisan.");
            await refresh();
            return { ok: true as const };
          }}
          onClose={() => setAdding(null)}
          allowOverlap={false}
        />
      ) : null}
    </div>
  );
}

/** One week, Monday to Sunday: how many appointments, and the working hours. */
function WeekTab({
  home,
  today,
  monday,
  thisWeek,
  oldest,
  waiting,
  onWeek,
  onPick,
}: {
  home: StaffHome;
  today: string;
  /** The first day of the week shown. */
  monday: string;
  thisWeek: string;
  oldest: string;
  /** Shown instead of the days while a past week is being read. */
  waiting: ReactNode;
  onWeek: (monday: string) => void;
  onPick: (dateKey: string) => void;
}) {
  const hours = home.schedule.hoursByEmployee[home.employee.id] ?? [];
  const days = Array.from({ length: 7 }, (_, index) =>
    addCalendarDays(monday, index),
  );
  const previous = addCalendarDays(monday, -7);
  const next = addCalendarDays(monday, 7);
  const name =
    monday === thisWeek
      ? "Ova nedelja"
      : next === thisWeek
        ? "Prošla nedelja"
        : previous === thisWeek
          ? "Sledeća nedelja"
          : "";
  return (
    <section className="mt-3 grid gap-3">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          aria-label="Prethodna nedelja"
          disabled={previous < oldest}
          onClick={() => onWeek(previous)}
          className={arrowButton}
        >
          ‹
        </button>
        <div className="min-w-0 text-center">
          <h1 className="truncate font-display text-lg font-semibold">
            {name || weekTitle(monday)}
          </h1>
          <p className="text-xs text-muted">
            {name ? weekTitle(monday) : null}
            {name && monday !== thisWeek ? " · " : null}
            {monday === thisWeek ? null : (
              <button
                type="button"
                onClick={() => onWeek(thisWeek)}
                className="text-accent-text underline"
              >
                Nazad na ovu nedelju
              </button>
            )}
          </p>
        </div>
        {/* Only whole weeks: past the last day held, a day would look empty. */}
        <button
          type="button"
          aria-label="Naredna nedelja"
          disabled={
            addCalendarDays(next, 6) >= addCalendarDays(today, STAFF_DAYS_AHEAD)
          }
          onClick={() => onWeek(next)}
          className={arrowButton}
        >
          ›
        </button>
      </div>
      {waiting ?? (
        <ul className="grid gap-2">
          {days.map((dateKey) => {
            const label = formatDayLabel(dateKey);
            const count = home.appointments.filter(
              (item) => dayOf(item) === dateKey,
            ).length;
            const day = hours.find((item) => item.day === weekdayInSalon(dateKey));
            const closed = home.schedule.closedDays.includes(dateKey);
            const away = awayOn(home.schedule, home.employee.id, dateKey);
            const working = Boolean(day?.enabled) && !closed && !away;
            return (
              <li key={dateKey}>
                <button
                  type="button"
                  onClick={() => onPick(dateKey)}
                  className={`flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-left transition hover:border-accent ${
                    dateKey === today
                      ? "border-accent bg-accent-muted/15"
                      : "border-accent-muted/25 bg-surface"
                  } ${working || count > 0 ? "" : "opacity-60"}`}
                >
                  <span className="w-12 shrink-0 text-center">
                    <span className="block text-xs text-muted uppercase">
                      {label.short}
                    </span>
                    <span className="block text-lg font-semibold tabular-nums">
                      {label.day}
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">
                      {count === 0 ? "Nema termina" : termsLabel(count)}
                    </span>
                    <span className="block text-xs text-muted">
                      {closed
                        ? "Salon ne radi"
                        : away
                          ? "Odmor"
                          : working && day
                            ? `${day.start}–${day.end}`
                            : "Ne radite"}
                    </span>
                  </span>
                  <span aria-hidden className="text-muted">
                    ›
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Colleagues on one day, as much of it as the salon shows. */
function TeamTab({ home, date }: { home: StaffHome; date: string }) {
  const { permissions } = home;
  const weekday = weekdayInSalon(date);
  const closed = home.schedule.closedDays.includes(date);
  if (home.team.length === 0) {
    return <p className="text-sm text-muted">U salonu nema drugih zaposlenih.</p>;
  }
  return (
    <ul className="grid gap-3">
      {home.team.map((person) => {
        const day = home.schedule.hoursByEmployee[person.id]?.find(
          (item) => item.day === weekday,
        );
        const blocks = home.teamBlocks
          .filter((item) => item.staffId === person.id && dayOf(item) === date)
          .sort((left, right) => left.startTime.localeCompare(right.startTime));
        return (
          <li key={person.id} className={cardClass}>
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-semibold">{person.name}</h2>
              {permissions.teamHours ? (
                <span className="text-sm text-muted">
                  {closed
                    ? "Salon ne radi"
                    : awayOn(home.schedule, person.id, date)
                      ? "Na odmoru"
                      : day?.enabled
                        ? `${day.start}–${day.end}`
                        : "Ne radi"}
                </span>
              ) : null}
            </div>
            {permissions.teamCalendar === "none" ? null : blocks.length === 0 ? (
              <p className="mt-2 text-sm text-muted">Nema termina.</p>
            ) : (
              <ul className="mt-2 grid gap-1.5">
                {blocks.map((block) => {
                  const names = block.serviceIds
                    .map((id) => home.services.find((item) => item.id === id)?.name)
                    .filter(Boolean)
                    .join(" + ");
                  return (
                    <li
                      key={block.id}
                      className="flex items-baseline gap-3 rounded-lg bg-background px-3 py-2 text-sm"
                    >
                      <span className="shrink-0 tabular-nums">
                        {minutesToTime(
                          timeToMinutes(formatTime(new Date(block.startTime))),
                        )}
                        –{formatTime(new Date(block.endTime))}
                      </span>
                      <span className="min-w-0 text-muted [overflow-wrap:anywhere]">
                        {block.clientName
                          ? `${block.clientName}${names ? ` · ${names}` : ""}`
                          : "Zauzeto"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** The employee's own corner: this month, ratings, working hours, sign out. */
function MeTab({
  home,
  onSaved,
  onSignOut,
}: {
  home: StaffHome;
  onSaved: () => void;
  onSignOut?: () => Promise<void>;
}) {
  const { permissions, month, reviews } = home;
  const [editing, setEditing] = useState(false);
  const ownHours = home.schedule.hoursByEmployee[home.employee.id] ?? [];
  const ownTimeOff = (
    home.schedule.timeOffByEmployee?.[home.employee.id] ?? []
  ).filter((item) => item.end >= home.today);
  const saved = useSavedHours(ownHours, async (hours) => {
    const result = await staffSaveHours(hours);
    if (result.ok) onSaved();
    return result;
  });

  const figures = month
    ? [
        { value: String(month.reservations), label: "termina" },
        ...(month.earningsLabel
          ? [{ value: month.earningsLabel, label: "zarada" }]
          : []),
        { value: String(month.noShow), label: "nije došlo" },
      ]
    : [];

  return (
    <section className="mt-3 grid gap-4">
      <h1 className="font-display text-2xl font-semibold [overflow-wrap:anywhere]">
        {home.employee.name}
      </h1>

      {figures.length > 0 ? (
        <div className={cardClass}>
          <h2 className="mb-2 font-semibold">Ovaj mesec</h2>
          <dl
            className="grid gap-2 text-center"
            style={{
              gridTemplateColumns: `repeat(${figures.length}, minmax(0, 1fr))`,
            }}
          >
            {figures.map((item) => (
              <div key={item.label} className="rounded-lg bg-background px-2 py-3">
                <dd className="text-base font-semibold break-words">
                  {item.value}
                </dd>
                <dt className="mt-0.5 text-xs text-muted">{item.label}</dt>
              </div>
            ))}
          </dl>
        </div>
      ) : null}

      {reviews ? (
        <div className={cardClass}>
          <h2 className="mb-2 font-semibold">Moje ocene</h2>
          {reviews.average == null ? (
            <p className="text-sm text-muted">Još nema ocena.</p>
          ) : (
            <>
              <p className="flex flex-wrap items-center gap-2">
                <span className="text-2xl font-semibold tabular-nums">
                  {formatRating(reviews.average)}
                </span>
                <RatingStars value={reviews.average} />
                <span className="text-sm text-muted">
                  ocena: {reviews.count}
                </span>
              </p>
              <ul className="mt-3 grid gap-2">
                {reviews.recent.map((review) => (
                  <li
                    key={review.id}
                    className="rounded-lg bg-background px-3 py-2 text-sm"
                  >
                    <p className="flex items-center gap-2">
                      <RatingStars value={review.rating} />
                      <span className="text-xs text-muted">{review.day}</span>
                    </p>
                    {review.comment ? (
                      <p className="mt-1 text-muted [overflow-wrap:anywhere]">
                        {review.comment}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      ) : null}

      <div className={cardClass}>
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 className="font-semibold">Moje radno vreme</h2>
          {permissions.editHours ? (
            <button
              type="button"
              className="rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition hover:bg-accent-muted/20"
              onClick={() => setEditing((current) => !current)}
            >
              {editing ? "Gotovo" : "Izmeni"}
            </button>
          ) : null}
        </div>
        {editing && permissions.editHours ? (
          <>
            <HoursDayRows
              hours={saved.hours}
              onChange={(next) => void saved.change(next)}
              offLabel="Ne radim"
              pauseHint="Svakog radnog dana. U pauzi niko ne može da zakaže kod Vas."
            />
            <p className="mt-2 text-xs text-muted">
              Čuva se čim promenite. Salon i dalje određuje krajnje granice.
            </p>
            {saved.error ? (
              <p role="alert" className="mt-2 text-sm text-danger">
                {saved.error}
              </p>
            ) : null}
          </>
        ) : (
          <>
            <HoursSummaryList
              hours={saved.hours}
              variant="compact"
              className="space-y-1"
            />
            {permissions.editHours ? null : (
              <p className="mt-2 text-xs text-muted">
                Radno vreme menja vlasnik salona.
              </p>
            )}
          </>
        )}
      </div>

      {ownTimeOff.length > 0 ? (
        <div className={cardClass}>
          <h2 className="mb-2 font-semibold">Moj odmor</h2>
          <ul className="grid gap-1 text-sm">
            {ownTimeOff.map((item) => (
              <li key={`${item.start}-${item.end}`}>
                {timeOffLabel(item, home.today)}
                {item.start <= home.today ? (
                  <span className="text-xs text-accent-text"> · u toku</span>
                ) : null}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">
            Tih dana klijenti ne mogu da zakažu kod Vas. Odmor upisuje vlasnik
            salona.
          </p>
        </div>
      ) : null}

      {onSignOut ? (
        <button
          type="button"
          className={`${quietButton} justify-self-start`}
          onClick={() => void onSignOut()}
        >
          Odjavi se sa ovog telefona
        </button>
      ) : null}
    </section>
  );
}

/** When else the client came, for what and to whom; read once it is opened. */
function ClientHistory({ appointmentId }: { appointmentId: string }) {
  // Undefined while it is being read; null when there is no phone to go by.
  const [history, setHistory] = useState<StaffClientHistory | null>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let closed = false;
    void staffClientHistory(appointmentId)
      .catch(() => null)
      .then((result) => {
        if (closed) return;
        if (result?.ok) setHistory(result.history);
        else setFailed(true);
      });
    return () => {
      closed = true;
    };
  }, [appointmentId]);

  if (history === null) return null;
  return (
    <section
      aria-labelledby="staff-client-history-title"
      className="mt-3 rounded-xl bg-background px-3 py-2 text-sm"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h3 id="staff-client-history-title" className="text-muted">
          Istorija klijenta
        </h3>
        {history && (history.total > 0 || history.noShow > 0) ? (
          <p className="text-xs text-muted">
            dolazaka: {history.total}
            {history.noShow > 0 ? ` · nije došao: ${history.noShow}` : ""}
          </p>
        ) : null}
      </div>
      {failed ? (
        <p>Istorija nije učitana.</p>
      ) : history === undefined ? (
        <p role="status">Učitavanje…</p>
      ) : history.visits.length === 0 ? (
        <p>Nema drugih dolazaka.</p>
      ) : (
        <ul className="mt-1 grid gap-1">
          {history.visits.map((visit) => (
            <li key={visit.id} className="flex gap-3">
              <span className="w-20 shrink-0 text-muted tabular-nums">
                {visit.day}
              </span>
              <span className="min-w-0 [overflow-wrap:anywhere]">
                {visit.service}
                {visit.employee ? (
                  <span className="text-muted"> · {visit.employee}</span>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** The salon's note about the client, which the employee may change too. */
function ClientNote({
  appointmentId,
  note,
  onSaved,
}: {
  appointmentId: string;
  note: string;
  onSaved: (note: string) => void;
}) {
  // Null while the note is only being read.
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState("");

  const save = async () => {
    const result = await staffSaveClientNote(appointmentId, draft ?? "");
    if (!result.ok) {
      setError(result.error);
      return false;
    }
    setError("");
    setDraft(null);
    onSaved(result.note);
    return true;
  };

  return (
    <section
      aria-labelledby="staff-client-note-title"
      className="mt-3 rounded-xl bg-background px-3 py-2 text-sm"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 id="staff-client-note-title" className="text-muted">
          Beleška salona
        </h3>
        {draft === null ? (
          <button
            type="button"
            onClick={() => setDraft(note)}
            className="py-1 text-accent-text underline"
          >
            {note ? "Izmeni" : "Dodaj"}
          </button>
        ) : null}
      </div>
      {draft === null ? (
        note ? (
          <p className="whitespace-pre-line [overflow-wrap:anywhere]">{note}</p>
        ) : null
      ) : (
        <div className="mt-2 grid gap-2 pb-1">
          <textarea
            aria-labelledby="staff-client-note-title"
            autoFocus
            rows={3}
            maxLength={MAX_CLIENT_NOTE}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Npr. voli kraće sa strane. Bez podataka o zdravlju."
            className="rounded-xl border border-accent-muted/30 bg-surface p-3 text-base"
          />
          {error ? (
            <p role="alert" className="text-danger">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <SaveButton onClick={save} className={mainButton} />
            <button
              type="button"
              className={quietButton}
              onClick={() => {
                setDraft(null);
                setError("");
              }}
            >
              Odustani
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
