import type { CSSProperties } from "react";
import { PhoneScreen } from "@/components/site/DeviceFrame";
import { FlowPlayer } from "@/components/site/FlowPlayer";
import { STACK, TAP, scene } from "@/components/site/flow";
import { MARKETING_MOVE_FLOW as FLOW } from "@/lib/marketing";

type StaffId = (typeof FLOW.staff)[number]["id"];
type Booking = { staff: StaffId; client: string; service: string; start: number; minutes: number };

/** Each employee's colour in the admin: the bar on the left and the block behind it. */
const TONES: Record<StaffId, { bar: string; tint: string }> = {
  mila: { bar: "#55263D", tint: "#E3D5CC" },
  sara: { bar: "#4DB6A4", tint: "#DDE8DC" },
  nina: { bar: "#DB7790", tint: "#F5E2DB" },
};

const PAGE = "bg-[#F9F2E5]";
const PANEL = "bg-[#FBF4E8] shadow-[0_1.2em_2.5em_-1em_rgba(42,22,32,0.7)]";
const LINE = "border-foreground/12";

/** The day grid starts at 09:00 and gives each hour this many em. */
const DAY_START = 540;
const GRID_HOUR = 5;
/** The move window shows the day from 10:00, a little larger. */
const SHEET_START = 600;
const SHEET_HOUR = 5.5;

const clock = (minute: number) =>
  `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;

const range = (start: number, minutes: number) => `${clock(start)}–${clock(start + minutes)}`;

const length = (minutes: number) =>
  [Math.floor(minutes / 60) ? `${Math.floor(minutes / 60)} h` : "", minutes % 60 ? `${minutes % 60} min` : ""]
    .filter(Boolean)
    .join(" ");

const staffName = (id: StaffId) => FLOW.staff.find((person) => person.id === id)?.name ?? "";

const tone = (id: StaffId): CSSProperties => ({
  backgroundColor: TONES[id].tint,
  borderLeftColor: TONES[id].bar,
});

const PLANNED: readonly Booking[] = FLOW.appointments;
const MOVED: Booking = FLOW.moved;
const MOVED_TO = FLOW.moved.path[FLOW.moved.path.length - 1];

/** The day as a list, the view the page opens in. */
function DayList() {
  const all = [...PLANNED, MOVED].sort((a, b) => a.start - b.start);
  return (
    <div className="absolute inset-0 space-y-[0.4em] px-[0.8em] pt-[0.7em]">
      {all.map((booking, index) => (
        <div key={booking.client} className="flex gap-[0.4em]">
          <div className="w-[2em] shrink-0 pt-[0.35em]">
            {all[index - 1]?.start === booking.start ? null : (
              <p className="text-[0.6em] font-semibold">{clock(booking.start)}</p>
            )}
          </div>
          <div
            style={tone(booking.staff)}
            className="min-w-0 flex-1 rounded-[0.6em] border-l-[0.22em] px-[0.55em] py-[0.35em]"
          >
            <div className="flex items-baseline justify-between gap-[0.4em]">
              <p className="truncate text-[0.74em] font-semibold leading-tight">{booking.client}</p>
              <p className="shrink-0 text-[0.6em] leading-tight">{length(booking.minutes)}</p>
            </div>
            <div className="flex items-baseline justify-between gap-[0.4em]">
              <p className="truncate text-[0.62em] leading-tight text-muted">{booking.service}</p>
              <p className="shrink-0 text-[0.6em] leading-tight text-muted">
                {staffName(booking.staff)}
              </p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** One appointment in an employee's column of the day grid. */
function GridBlock({
  booking,
  start = booking.start,
  className,
  style,
}: {
  booking: Booking;
  start?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const height = (booking.minutes / 60) * GRID_HOUR;
  return (
    <div
      style={{
        ...tone(booking.staff),
        top: `${((start - DAY_START) / 60) * GRID_HOUR}em`,
        height: `${height - 0.2}em`,
        ...style,
      }}
      className={`absolute inset-x-[0.2em] overflow-hidden rounded-[0.5em] border-l-[0.22em] px-[0.4em] py-[0.3em] ${className ?? ""}`}
    >
      <p className="truncate text-[0.68em] font-semibold leading-tight">{booking.client}</p>
      <p className="text-[0.58em] leading-snug text-muted">{range(start, booking.minutes)}</p>
      {height >= 4.5 ? (
        <p className="truncate text-[0.58em] leading-snug text-muted">{booking.service}</p>
      ) : null}
    </div>
  );
}

/** The same day as a schedule: a column for each employee. */
function DayGrid() {
  const hours = [9, 10, 11, 12, 13, 14];
  const tapTop = ((MOVED.start - DAY_START) / 60 + MOVED.minutes / 120) * GRID_HOUR;
  return (
    <div
      style={scene(0)}
      className={`site-move-grid site-flow-late absolute inset-0 flex pl-[0.5em] ${PAGE}`}
    >
      <div className="w-[2.3em] shrink-0 pt-[2.4em]">
        {hours.map((hour) => (
          <div key={hour} style={{ height: `${GRID_HOUR}em` }}>
            <p className="-mt-[0.6em] text-[0.56em] text-muted">{clock(hour * 60)}</p>
          </div>
        ))}
      </div>
      {FLOW.staff.map((person) => (
        <div key={person.id} className={`w-[7.8em] shrink-0 border-l ${LINE}`}>
          <div className={`h-[2.4em] border-b px-[0.45em] pt-[0.35em] ${LINE}`}>
            <p className="flex items-center gap-[0.5em] text-[0.68em] font-semibold leading-tight">
              <span
                className="h-[0.65em] w-[0.65em] rounded-full"
                style={{ backgroundColor: TONES[person.id].bar }}
              />
              {person.name}
            </p>
            <p className="text-[0.5em] leading-snug text-muted">{person.hours}</p>
          </div>
          <div className="relative" style={{ height: `${hours.length * GRID_HOUR}em` }}>
            {hours.map((hour, index) => (
              <span
                key={hour}
                className={`absolute inset-x-0 border-t ${LINE}`}
                style={{ top: `${index * GRID_HOUR}em` }}
              />
            ))}
            {PLANNED.filter((booking) => booking.staff === person.id).map((booking) => (
              <GridBlock key={booking.client} booking={booking} />
            ))}
            {person.id === MOVED.staff ? (
              <>
                <GridBlock booking={MOVED} className="site-move-from" style={scene(0)} />
                <GridBlock
                  booking={MOVED}
                  start={MOVED_TO}
                  className="site-move-to site-flow-late"
                  style={scene(3)}
                />
                <span
                  style={{ ...scene(1, 0.08), top: `${tapTop}em` }}
                  className={`${TAP} left-1/2 -ml-[1.4em] -mt-[1.4em] h-[2.8em] w-[2.8em]`}
                />
              </>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}

/** The page "Rezervisani termini", with the day shown as a list or a schedule. */
function AdminPage() {
  return (
    <div className={`absolute inset-0 flex flex-col text-left ${PAGE}`}>
      <div className="px-[0.9em] pt-[1.7em]">
        <p className="font-display text-[1.4em] font-bold leading-tight">{FLOW.title}</p>
        <div className="mt-[0.8em] grid grid-cols-7 gap-[0.2em] text-center">
          {FLOW.week.map(([name, number, count]) => (
            <div key={number}>
              <p className="text-[0.55em] text-muted">{name}</p>
              <div
                className={`mt-[0.25em] rounded-[0.55em] border py-[0.35em] ${
                  number === FLOW.day
                    ? "border-foreground bg-foreground/12"
                    : count
                      ? "border-foreground/15"
                      : "border-transparent"
                }`}
              >
                <p className="text-[0.78em] font-semibold leading-tight">{number}</p>
                <p className="text-[0.52em] leading-tight">{count || " "}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-[0.9em] flex items-center justify-between gap-[0.5em]">
          <p className="text-[0.86em] font-bold leading-tight">{FLOW.date}</p>
          <div className="flex shrink-0 rounded-[0.6em] border border-foreground/20 p-[0.15em]">
            <span className="relative px-[0.6em] py-[0.2em]">
              <span className="site-move-list absolute inset-0 rounded-[0.45em] bg-foreground/15" />
              <span className="relative text-[0.66em]">{FLOW.views.list}</span>
            </span>
            <span className="relative px-[0.6em] py-[0.2em]">
              <span
                style={scene(0)}
                className="site-move-grid site-flow-late absolute inset-0 rounded-[0.45em] bg-foreground/15"
              />
              <span className="relative text-[0.66em]">{FLOW.views.grid}</span>
              <span
                style={scene(0, 0.14)}
                className={`${TAP} left-1/2 top-1/2 -ml-[1.4em] -mt-[1.4em] h-[2.8em] w-[2.8em]`}
              />
            </span>
          </div>
        </div>
      </div>
      <div className={`relative mt-[0.8em] min-h-0 flex-1 overflow-hidden border-t ${LINE}`}>
        <DayList />
        <DayGrid />
      </div>
      <div className={`flex justify-around border-t py-[0.5em] ${LINE}`}>
        {FLOW.nav.map((item, index) => (
          <span
            key={item}
            className={`rounded-[0.5em] px-[0.5em] py-[0.2em] ${
              index === 0 ? "bg-foreground/12 font-semibold" : ""
            }`}
          >
            <span className="text-[0.55em]">{item}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** Scene 2: what the admin shows for the tapped appointment. */
function DetailsCard() {
  const { details } = FLOW;
  const rows = [
    `${details.staff}: ${staffName(MOVED.staff)}`,
    `${details.phone}: ${FLOW.moved.phone}`,
    `${details.length}: ${MOVED.minutes} min`,
  ];
  return (
    <div
      style={scene(1)}
      className={`site-move-card site-flow-late absolute inset-x-[0.9em] top-[9em] rounded-[1.3em] text-left ${PANEL}`}
    >
      <div className="p-[1.1em]">
        <div className="flex items-start justify-between gap-[0.5em]">
          <p className="text-[0.68em] text-muted">
            {clock(MOVED.start)} – {clock(MOVED.start + MOVED.minutes)}
          </p>
          <span className="rounded-full border border-foreground/25 bg-foreground/10 px-[0.5em] py-[0.1em]">
            <span className="block text-[0.52em] font-medium">{details.status}</span>
          </span>
        </div>
        <p className="font-display mt-[0.15em] text-[1.15em] font-bold leading-tight">
          {MOVED.service}
        </p>
        <div className="mt-[0.8em] flex items-start gap-[0.6em]">
          <div className="min-w-0 flex-1 space-y-[0.15em]">
            <p className="text-[0.84em] font-semibold leading-snug">{MOVED.client}</p>
            {rows.map((row) => (
              <p key={row} className="text-[0.74em] leading-snug text-muted">
                {row}
              </p>
            ))}
          </div>
          <div className="relative shrink-0">
            <div className="flex flex-col items-center gap-[0.2em] rounded-[0.9em] border border-foreground/25 px-[0.9em] py-[0.6em]">
              <svg viewBox="0 0 24 24" className="h-[1.3em] w-[1.3em]" fill="none">
                <path
                  d="M4 20h4L19.3 8.7a1.9 1.9 0 0 0 0-2.7L18 4.7a1.9 1.9 0 0 0-2.7 0L4 16v4Z"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinejoin="round"
                />
                <path d="m13.5 6.5 4 4" stroke="currentColor" strokeWidth="1.7" />
              </svg>
              <span className="text-[0.72em] font-medium leading-tight">{details.edit}</span>
            </div>
            <span
              style={scene(2, 0.02)}
              className={`${TAP} left-1/2 top-1/2 -ml-[1.5em] -mt-[1.5em] h-[3em] w-[3em]`}
            />
          </div>
        </div>
        <div className="mt-[0.9em] flex gap-[0.4em] text-center">
          {[details.noShow, details.cancel].map((action) => (
            <span key={action} className="flex-1 rounded-[0.8em] border border-accent/45 py-[0.4em]">
              <span className="text-[0.7em]">{action}</span>
            </span>
          ))}
        </div>
      </div>
      <div className={`border-t p-[0.8em] ${LINE}`}>
        <p className="rounded-full border border-foreground/20 py-[0.35em] text-center">
          <span className="text-[0.7em]">{details.close}</span>
        </p>
      </div>
    </div>
  );
}

/** Values that follow the block while it is dragged: the first, the ones in between, the last. */
function Ticks({ values }: { values: readonly string[] }) {
  return values.map((value, index) => {
    const last = index === values.length - 1;
    return (
      <span
        key={value}
        style={scene(2, index === 0 || last ? 0 : (index - 1) * 0.08)}
        className={
          index === 0
            ? "site-move-tick-first"
            : last
              ? "site-move-now site-flow-late"
              : "site-move-tick site-flow-late"
        }
      >
        {value}
      </span>
    );
  });
}

const STEPPER = "rounded-[0.6em] border border-foreground/20 px-[0.55em] py-[0.35em]";

/** Scene 3: the move window, with the appointment dragged down the day. */
function MoveSheet() {
  const { sheet } = FLOW;
  const hours = [10, 11, 12, 13, 14];
  const top = (minute: number) => ((minute - SHEET_START) / 60) * SHEET_HOUR;
  const before = PLANNED.filter(
    (booking) => booking.staff === MOVED.staff && booking.start < MOVED.start,
  );
  const after = PLANNED.filter(
    (booking) => booking.staff === MOVED.staff && booking.start > MOVED.start,
  );
  const steppers: [string, readonly string[]][] = [
    [sheet.start, FLOW.moved.path.map(clock)],
    [sheet.length, [String(MOVED.minutes)]],
  ];

  return (
    <div
      style={scene(2)}
      className={`site-move-sheet site-flow-late absolute inset-x-[0.5em] bottom-[0.5em] top-[1.5em] flex flex-col overflow-hidden rounded-[1.3em] text-left ${PANEL}`}
    >
      <div className="flex items-start justify-between gap-[0.6em] px-[1em] pb-[0.7em] pt-[0.9em]">
        <div className="min-w-0">
          <p className="font-display text-[1.15em] font-bold leading-tight">{sheet.title}</p>
          <p className="mt-[0.15em] truncate text-[0.7em] leading-snug">
            {MOVED.client}, {MOVED.service}
          </p>
          <p className="text-[0.58em] leading-snug text-muted">{sheet.now}</p>
        </div>
        <span className="flex h-[2em] w-[2em] shrink-0 items-center justify-center rounded-[0.6em] border border-foreground/20">
          <svg viewBox="0 0 20 20" className="h-[0.9em] w-[0.9em]" fill="none">
            <path d="m5 5 10 10M15 5 5 15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </span>
      </div>

      <div className={`grid grid-cols-7 border-t px-[0.7em] py-[0.45em] text-center ${LINE}`}>
        {FLOW.week.map(([name, number]) => (
          <div key={number}>
            <p className="text-[0.5em] text-muted">{name}</p>
            <p
              className={`mx-auto mt-[0.15em] w-fit rounded-[0.5em] border px-[0.45em] py-[0.1em] ${
                number === FLOW.day ? "border-foreground bg-foreground/12" : "border-transparent"
              }`}
            >
              <span className="text-[0.72em] font-semibold">{number}</span>
            </p>
          </div>
        ))}
      </div>

      <div className={`relative flex min-h-0 flex-1 overflow-hidden border-y ${LINE}`}>
        <div className="relative w-[2.5em] shrink-0">
          {hours.map((hour) => (
            <p
              key={hour}
              className="absolute right-[0.4em] mt-[0.15em] text-[0.56em] text-muted"
              style={{ top: `${top(hour * 60) / 0.56}em` }}
            >
              {clock(hour * 60)}
            </p>
          ))}
        </div>
        <div className={`relative mr-[0.7em] flex-1 border-x ${LINE}`}>
          {hours.map((hour) => (
            <span
              key={hour}
              className={`absolute inset-x-0 border-t ${LINE}`}
              style={{ top: `${top(hour * 60)}em` }}
            />
          ))}
          {[...before, ...after].map((booking) => (
            <div
              key={booking.client}
              style={{
                ...tone(booking.staff),
                top: `${Math.max(top(booking.start), 0)}em`,
                height: `${top(booking.start + booking.minutes) - Math.max(top(booking.start), 0) - 0.2}em`,
              }}
              className="absolute inset-x-[0.2em] overflow-hidden rounded-[0.5em] border-l-[0.22em] px-[0.45em] py-[0.25em]"
            >
              <p className="truncate text-[0.66em] leading-tight">
                <span className="text-muted">{clock(booking.start)}</span>{" "}
                <span className="font-semibold">{booking.client}</span>
              </p>
            </div>
          ))}
          <div
            style={
              {
                ...scene(2),
                top: `${top(MOVED.start)}em`,
                height: `${(MOVED.minutes / 60) * SHEET_HOUR - 0.2}em`,
                "--shift": `${top(MOVED_TO) - top(MOVED.start)}em`,
              } as CSSProperties
            }
            className="site-move-drag absolute inset-x-[0.2em] rounded-[0.6em] border-2 border-surface bg-surface/25"
          >
            <p
              className={`${STACK} absolute left-[0.3em] top-[0.3em] rounded-[0.35em] bg-[#FBF4E8] px-[0.35em]`}
            >
              <span className={`${STACK} text-[0.7em] font-bold`}>
                <Ticks values={FLOW.moved.path.map((start) => range(start, MOVED.minutes))} />
              </span>
            </p>
            <span className="absolute right-[0.5em] top-1/2 -mt-[0.2em] block h-[0.4em] w-[1em] border-y-[0.12em] border-surface" />
            <span
              style={scene(2)}
              className="site-move-finger site-flow-late absolute left-1/2 top-1/2 -ml-[1.4em] -mt-[1.4em] h-[2.8em] w-[2.8em] rounded-full border-2 border-accent bg-accent/35"
            />
          </div>
        </div>
      </div>

      <div className="flex items-center gap-[0.5em] px-[1em] pt-[0.6em]">
        <span className="h-[0.45em] w-[0.45em] shrink-0 rounded-full bg-surface" />
        <p className={`${STACK} text-[0.72em] leading-snug`}>
          <span style={scene(2)} className="site-move-was">
            {sheet.before}
          </span>
          <span style={scene(2)} className="site-move-now site-flow-late">
            {sheet.after}
          </span>
        </p>
      </div>

      <div className="mt-[0.6em] grid grid-cols-2 gap-[0.4em] px-[0.8em] text-center">
        {steppers.map(([label, values]) => (
          <div key={label}>
            <p className="text-[0.64em] text-muted">{label}</p>
            <div className="mt-[0.3em] flex justify-center gap-[0.2em]">
              <span className={STEPPER}>
                <span className="text-[0.7em]">−5</span>
              </span>
              <span className={`${STEPPER} bg-foreground/10`}>
                <span className={`${STACK} text-[0.7em] font-semibold`}>
                  {values.length > 1 ? <Ticks values={values} /> : <span>{values[0]}</span>}
                </span>
              </span>
              <span className={STEPPER}>
                <span className="text-[0.7em]">+5</span>
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="flex gap-[0.5em] px-[0.8em] pb-[0.9em] pt-[0.8em] text-center">
        <span className="flex-1 rounded-full border border-foreground/20 py-[0.4em]">
          <span className="text-[0.76em]">{sheet.back}</span>
        </span>
        <span className="relative flex-1">
          <span
            style={scene(2)}
            className="site-move-ready block rounded-full bg-surface py-[0.4em] text-background opacity-45"
          >
            <span className="text-[0.76em] font-semibold">{sheet.confirm}</span>
          </span>
          <span
            style={scene(3, 0.06)}
            className={`${TAP} left-1/2 top-1/2 -ml-[1.5em] -mt-[1.5em] h-[3em] w-[3em]`}
          />
        </span>
      </div>
    </div>
  );
}

/**
 * One appointment moved, in four scenes on the phone's screen: the day opens
 * as a schedule, a tap shows the appointment, it is dragged to a new time in
 * the move window, and the schedule shows it there.
 */
export function MoveExplainer() {
  return (
    <FlowPlayer
      label={FLOW.label}
      steps={FLOW.steps}
      className="site-move relative"
      buttonClassName="-left-4 -top-7 sm:left-0 sm:top-0"
    >
      <div aria-hidden="true" className="mx-auto w-[92%] max-w-[19rem] sm:ml-auto sm:mr-0 sm:w-[64%]">
        <PhoneScreen className="site-flow-phone">
          <div className="site-flow-screens absolute inset-0 text-foreground">
            <AdminPage />
            <div
              style={scene(1)}
              className="site-move-dim site-flow-late absolute inset-0 bg-[#2a1620]/60"
            />
            <DetailsCard />
            <MoveSheet />
            <p
              style={scene(3)}
              className="site-move-toast site-flow-late absolute inset-x-[0.9em] bottom-[3.2em] flex items-center gap-[0.5em] rounded-[0.8em] bg-surface px-[0.9em] py-[0.6em] text-background shadow-[0_0.6em_1.4em_-0.6em_rgba(42,22,32,0.8)]"
            >
              <svg viewBox="0 0 20 20" className="h-[1em] w-[1em] shrink-0" fill="none">
                <path d="m4.5 10.5 3.5 3.5 7.5-8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span className="text-[0.8em] font-semibold">{FLOW.done}</span>
            </p>
          </div>
        </PhoneScreen>
      </div>
    </FlowPlayer>
  );
}
