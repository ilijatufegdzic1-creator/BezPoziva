import {
  addCalendarDays,
  formatEarningsByCurrency,
  toDateKey,
  toDateTime,
  weekdayInSalon,
} from "@/lib/booking";
import type {
  SalonEvent,
  SalonEventMeta,
  SalonEventType,
} from "@/lib/salon-events";

/**
 * "Obaveštenja" of our demo salons. Nothing is written for them: the list is
 * made up here, mixed like a real salon's week, and it is the same every day
 * (today always has today's script, yesterday always yesterday's), so the
 * demo looks alive without rows piling up in the database. A client's salon
 * never comes through here.
 */

/**
 * How far back the demo's bell counts. Shorter than a real salon's two days:
 * a visitor should meet a few new rows, not most of the list.
 */
export const DEMO_UNSEEN_WINDOW_MS = 6 * 60 * 60 * 1000;

/** How many days back the made-up list goes, today included. */
export const DEMO_EVENT_DAYS = 7;

export type DemoEventsInput = {
  nowMs: number;
  staff: Array<{ id: string; name: string }>;
  /**
   * `staffIds`: who does the service. Left out, anyone may be named next to
   * it; given, an employee is only ever named with a service of their own.
   */
  services: Array<{ name: string; price: string; staffIds?: string[] }>;
  /** Weekdays the salon is closed (0 is Sunday): no appointment falls there. */
  closedWeekdays?: number[];
};

const CLIENTS = [
  "Marija Petrović",
  "Nikola Jovanović",
  "Jelena Ilić",
  "Stefan Marković",
  "Ana Đorđević",
  "Miloš Nikolić",
  "Ivana Stojanović",
  "Luka Pavlović",
  "Milica Kostić",
  "Nemanja Lazić",
  "Tamara Živković",
  "Vuk Stanković",
  "Katarina Mitić",
  "Filip Todorović",
  "Sofija Ristić",
  "Dušan Popović",
  "Tijana Vasić",
  "Ognjen Simić",
  "Maja Tomić",
  "Lazar Milošević",
  "Jovana Kovačević",
  "Uroš Stevanović",
  "Dragana Perić",
  "Aleksa Bogdanović",
];

const COMMENTS = [
  "Sve pohvale, dolazim opet.",
  "Brzo, tačno na vreme i bez čekanja.",
  "Odlična usluga i prijatna atmosfera.",
  "Zakazivanje preko sajta je trajalo minut.",
  "Veoma ljubazno osoblje, preporuka.",
  "Tačno ono što mi je trebalo.",
  "Preporuka svima, vidimo se uskoro.",
  "Bez čekanja i bez poziva, svaka čast.",
  "Najbolji salon u kraju.",
  "Odlično iskustvo, hvala.",
];

type Story =
  | "booking"
  | "cancel"
  | "move"
  | "salon_added"
  | "salon_moved"
  | "salon_cancelled"
  | "no_show"
  | "review";

/** How often each kind of story comes up, out of the sum. */
const STORY_WEIGHTS: Array<[Story, number]> = [
  ["booking", 7],
  ["review", 3],
  ["cancel", 2],
  ["salon_added", 2],
  ["move", 1],
  ["salon_moved", 1],
  ["salon_cancelled", 1],
  ["no_show", 1],
];

const WEIGHT_SUM = STORY_WEIGHTS.reduce((sum, [, weight]) => sum + weight, 0);

const storyFor = (roll: number): Story => {
  let left = roll * WEIGHT_SUM;
  for (const [story, weight] of STORY_WEIGHTS) {
    left -= weight;
    if (left < 0) return story;
  }
  return "booking";
};

/** Small seeded generator: the same seed always gives the same numbers. */
const seeded = (seed: number) => {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const pick = <T>(list: T[], roll: number): T | undefined =>
  list.length > 0 ? list[Math.floor(roll * list.length)] : undefined;

const clock = (minuteOfDay: number) =>
  `${String(Math.floor(minuteOfDay / 60)).padStart(2, "0")}:${String(minuteOfDay % 60).padStart(2, "0")}`;

/** A moment of a salon day, as ISO. */
const at = (dayKey: string, minuteOfDay: number) =>
  toDateTime(dayKey, clock(Math.max(0, Math.min(minuteOfDay, 23 * 60 + 59))));

/** The half-hour an appointment can start at, 09:00 to 17:30. */
const slot = (roll: number) => 9 * 60 + Math.floor(roll * 18) * 30;

/** The given day if the salon works then, else the nearest one that way. */
const workingDay = (dayKey: string, closed: number[], step: 1 | -1) => {
  let day = dayKey;
  for (let tries = 0; tries < 6 && closed.includes(weekdayInSalon(day)); tries += 1) {
    day = addCalendarDays(day, step);
  }
  return day;
};

const DAY_OPENS = 8 * 60;
const DAY_SPAN = 11 * 60 + 30;
const REVIEW_AT = 20 * 60 + 5;

const eventsOfDay = (
  dayKey: string,
  daysAgo: number,
  { staff, services, closedWeekdays = [] }: Omit<DemoEventsInput, "nowMs">,
) => {
  const random = seeded(0x51ed270b + daysAgo * 0x9e3779b1);
  const events: SalonEvent[] = [];
  const add = (
    key: string,
    type: SalonEventType,
    minuteOfDay: number,
    patch: Partial<SalonEvent> & { meta?: SalonEventMeta } = {},
  ) => {
    events.push({
      id: `demo-${daysAgo}-${key}`,
      type,
      appointmentId: null,
      clientName: "",
      serviceName: "",
      staffName: "",
      startTime: null,
      actorName: "",
      meta: {},
      ...patch,
      createdAt: at(dayKey, minuteOfDay).toISOString(),
    });
  };

  const stories = 5 + Math.floor(random() * 3);
  const firstClient = Math.floor(random() * CLIENTS.length);
  let noShows = 0;

  for (let index = 0; index < stories; index += 1) {
    // Every story draws the same count of numbers, whatever it turns out to
    // be and however many employees the salon has, so the times and kinds do
    // not depend on the salon's data.
    const [kind, when, service, employee, day, time, extra, other] =
      Array.from({ length: 8 }, random);
    const story = storyFor(kind);
    const minute = DAY_OPENS + Math.floor(when * DAY_SPAN);
    const person = pick(staff, employee);
    // A nail technician is not written next to a massage: the service comes
    // from what the named employee does (anything, when nobody is listed).
    const own = person
      ? services.filter(
          (item) => !item.staffIds || item.staffIds.includes(person.id),
        )
      : services;
    const base = {
      // 7 and the list's length share no divisor, so a day repeats nobody.
      clientName: CLIENTS[(firstClient + index * 7) % CLIENTS.length],
      serviceName: pick(own.length > 0 ? own : services, service)?.name ?? "",
      staffName: person?.name ?? "",
    };
    const upcoming = at(
      workingDay(addCalendarDays(dayKey, 1 + Math.floor(day * 6)), closedWeekdays, 1),
      slot(time),
    ).toISOString();
    const earlier = at(
      workingDay(addCalendarDays(dayKey, 1 + Math.floor(extra * 4)), closedWeekdays, 1),
      slot(other),
    ).toISOString();
    // In a salon with several employees, half of what the salon does is done
    // by an employee from their own page.
    const actorName = staff.length > 1 && extra < 0.5 ? (person?.name ?? "") : "";

    switch (story) {
      case "booking":
        add(`${index}-booked`, "booked", minute, {
          ...base,
          startTime: upcoming,
        });
        add(`${index}-confirmed`, "confirmed", minute + 4 + Math.floor(extra * 40), {
          ...base,
          startTime: upcoming,
        });
        break;
      case "cancel":
        add(`${index}`, "client_cancelled", minute, {
          ...base,
          startTime: upcoming,
        });
        break;
      case "move":
        add(`${index}`, "client_move_request", minute, {
          ...base,
          startTime: upcoming,
          meta: { previousStart: earlier },
        });
        break;
      case "salon_added":
        add(`${index}`, "salon_added", minute, {
          ...base,
          startTime: upcoming,
          actorName,
        });
        break;
      case "salon_moved":
        add(`${index}`, "salon_moved", minute, {
          ...base,
          startTime: upcoming,
          actorName,
          meta: { previousStart: earlier },
        });
        break;
      case "salon_cancelled":
        add(`${index}`, "salon_cancelled", minute, {
          ...base,
          startTime: upcoming,
          actorName,
        });
        break;
      case "no_show": {
        noShows += 1;
        // Marked a little after the appointment's time, never before 09:00.
        const marked = Math.max(minute, 9 * 60 + 40);
        const start = Math.floor((marked - 25) / 30) * 30;
        add(`${index}`, "no_show", marked, {
          ...base,
          startTime: at(dayKey, start).toISOString(),
          actorName,
        });
        break;
      }
      case "review":
        // A rating comes the day after the appointment.
        add(`${index}`, "review", minute, {
          ...base,
          startTime: at(
            workingDay(addCalendarDays(dayKey, -1), closedWeekdays, -1),
            slot(time),
          ).toISOString(),
          meta: {
            rating: extra < 0.7 ? 5 : 4,
            // Stepped through the list, so a week does not repeat one line.
            ...(other < 0.25
              ? {}
              : {
                  comment:
                    COMMENTS[(firstClient + daysAgo * 3 + index) % COMMENTS.length],
                }),
            ...(person ? { staffId: person.id } : {}),
          },
        });
        break;
    }
  }

  // The evening's summary, with numbers that fit the salon's size and prices.
  const completed = (8 + Math.floor(random() * 6)) * Math.max(1, staff.length);
  const prices = Array.from(
    { length: completed },
    () => pick(services, random())?.price ?? "",
  );
  add("review", "daily_review", REVIEW_AT, {
    meta: {
      completed,
      ...(noShows > 0 ? { noShow: noShows } : {}),
      ...(services.length > 0
        ? { earnings: formatEarningsByCurrency(prices) }
        : {}),
    },
  });

  return events;
};

/**
 * The demo's list as it stands at `nowMs`, newest first: what today's script
 * has reached so far, then the days before it.
 */
export const demoSalonEvents = ({
  nowMs,
  ...salon
}: DemoEventsInput): SalonEvent[] => {
  const today = toDateKey(new Date(nowMs));
  const events: SalonEvent[] = [];
  for (let daysAgo = 0; daysAgo < DEMO_EVENT_DAYS; daysAgo += 1) {
    events.push(
      ...eventsOfDay(addCalendarDays(today, -daysAgo), daysAgo, salon),
    );
  }
  return sortEventsNewestFirst(
    events.filter((event) => new Date(event.createdAt).getTime() <= nowMs),
  );
};

export const sortEventsNewestFirst = (events: SalonEvent[]) =>
  [...events].sort((a, b) => {
    const byTime =
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    return byTime !== 0 ? byTime : a.id.localeCompare(b.id);
  });

/** How many made-up events are newer than the given moment. */
export const countDemoSalonEventsSince = (sinceIso: string, nowMs: number) => {
  const since = new Date(sinceIso).getTime();
  return demoSalonEvents({ nowMs, staff: [], services: [] }).filter(
    (event) => new Date(event.createdAt).getTime() > since,
  ).length;
};
