import { describe, expect, it } from "vitest";
import {
  type BusyInterval,
  type Employee,
  type Service,
  findFirstAvailable,
  getAvailableSlots,
  INITIAL_HOURS,
  toDateTime,
} from "@/lib/booking";
import {
  cancelNoticeMessage,
  DEFAULT_SLOT_RULES,
  hoursLabel,
  SLOT_PRESETS,
  type SlotRules,
  slotPresetOf,
  slotRulesFromRow,
  slotRulesSummary,
  slotRulesToRow,
  withinCancelNotice,
} from "@/lib/slot-rules";

import { sampleSlots } from "@/lib/slot-rules-sample";

const DATE = "2026-03-16";
const at = (time: string, date = DATE) => toDateTime(date, time).getTime();
const EARLY = at("06:00");

const service = (id: string, duration: number) =>
  ({ id, name: id, duration, price: "", sortOrder: 0, category: "", details: "" }) satisfies Service;
const services = [service("brada", 20), service("fade", 45), service("sat", 60)];

const employee = (id: string, over: Partial<Employee["hours"][number]> = {}): Employee => ({
  id,
  name: id,
  hours: INITIAL_HOURS.map((item) => ({
    ...item,
    enabled: true,
    start: "09:00",
    end: "17:00",
    ...over,
  })),
  serviceIds: services.map((item) => item.id),
});

const busy = (from: string, to: string, staffId: string | null = "ana"): BusyInterval => ({
  staffId,
  startTime: toDateTime(DATE, from).toISOString(),
  endTime: toDateTime(DATE, to).toISOString(),
  status: "confirmed",
});

const day = [busy("09:00", "09:45"), busy("13:00", "14:00")];
const rulesOf = (id: string, over: Partial<SlotRules> = {}): SlotRules => ({
  ...DEFAULT_SLOT_RULES,
  ...SLOT_PRESETS.find((item) => item.id === id)!.fill,
  ...over,
});

const slots = (
  rules: SlotRules,
  over: Partial<Parameters<typeof getAvailableSlots>[0]> = {},
) =>
  getAvailableSlots({
    service: services[1],
    date: DATE,
    employees: [employee("ana")],
    appointments: day,
    staffId: "ana",
    services,
    rules,
    now: EARLY,
    ...over,
  });

describe("slot rules", () => {
  it("offers the plain half hours until the salon chooses otherwise", () => {
    const expected = "10:00 10:30 11:00 11:30 12:00 14:00 14:30 15:00 15:30 16:00";
    expect(slots(DEFAULT_SLOT_RULES).join(" ")).toBe(expected);
    expect(slots(rulesOf("half-hours")).join(" ")).toBe(expected);
  });

  it("fills up to the appointments without more times to choose from", () => {
    const offered = slots(rulesOf("no-gaps"));
    expect(offered.join(" ")).toBe(
      "09:45 10:30 11:00 11:30 12:15 14:00 14:30 15:00 15:30 16:00",
    );
    expect(offered).toHaveLength(slots(DEFAULT_SLOT_RULES).length);
  });

  it("offers only times that touch an appointment, and all on an empty day", () => {
    expect(slots(rulesOf("tight"))).toEqual(["09:45", "12:15", "14:00"]);
    expect(slots(rulesOf("tight"), { appointments: [] })).toEqual(
      slots(DEFAULT_SLOT_RULES, { appointments: [] }),
    );
  });

  it("keeps the pause between appointments", () => {
    expect(slots(rulesOf("no-gaps", { bufferMinutes: 10 }))).toEqual(
      "09:55 10:30 11:00 11:30 12:05 14:10 14:30 15:00 15:30 16:00".split(" "),
    );
    const plain = slots(rulesOf("half-hours", { bufferMinutes: 15 }));
    expect(plain).toContain("10:00");
    expect(plain).toContain("12:00");
    expect(plain).not.toContain("14:00");
  });

  it("offers a short gap rather than nothing", () => {
    const appointments = [busy("09:00", "12:00"), busy("13:00", "17:00")];
    expect(
      slots(rulesOf("half-hours", { shortGaps: false }), { appointments }),
    ).toEqual(["12:00"]);
    const odd = [busy("09:00", "12:10"), busy("13:15", "17:00")];
    expect(
      slots(rulesOf("half-hours", { shortGaps: false }), { appointments: odd }),
    ).toEqual(["12:30"]);
  });

  it("counts a gap as short by what this employee does", () => {
    const only = { ...employee("ana"), serviceIds: ["fade", "sat"] };
    const offered = slots(rulesOf("no-gaps"), { employees: [only] });
    // 10:30 would leave 45 minutes after 09:45, enough; 11:30 leaves 45 too.
    expect(offered).toContain("10:30");
    // 12:00 leaves 15 minutes before 13:00.
    expect(offered).not.toContain("12:00");
  });

  it("does not mind a gap at a pause or at the end of the day", () => {
    const withPause = employee("ana", { breakStart: "12:00", breakEnd: "12:30" });
    const offered = slots(rulesOf("no-gaps"), {
      employees: [withPause],
      appointments: [busy("09:00", "10:00")],
    });
    expect(offered).toContain("11:00");
    expect(offered).not.toContain("11:30");
    expect(offered).toContain("16:00");
  });

  it("starts from now when the first gap has already begun", () => {
    const now = at("14:10");
    expect(slots(rulesOf("tight"), { now })).toEqual([
      "14:30",
      "15:00",
      "15:30",
      "16:00",
    ]);
  });

  it("holds the shortest notice and the furthest day", () => {
    const rules = { ...DEFAULT_SLOT_RULES, minNoticeMinutes: 120 as const };
    expect(slots(rules, { now: at("10:00") })[0]).toBe("12:00");
    expect(slots(rules, { now: at("10:01") })[0]).toBe("14:00");
    expect(
      findFirstAvailable({
        service: services[1],
        employees: [employee("ana")],
        appointments: day,
        staffId: "ana",
        fromDate: DATE,
        rules: { ...DEFAULT_SLOT_RULES, minNoticeMinutes: 1440 },
        now: at("17:00", "2026-03-15"),
      }),
    ).toEqual({ date: "2026-03-17", slot: "09:00" });
  });

  it("offers one time per step for „prvi slobodni“, each free for someone", () => {
    const employees = [employee("ana"), employee("mila")];
    const appointments = [...day, busy("10:00", "10:20", "mila")];
    const offered = slots(rulesOf("no-gaps"), {
      employees,
      appointments,
      staffId: null,
    });
    const steps = offered.map((time) => Math.floor((at(time) - at("09:00")) / 1_800_000));
    expect(new Set(steps).size).toBe(steps.length);
    expect(offered).toContain("10:20");
    // One reservation nobody is assigned to takes the only free employee.
    expect(
      slots(rulesOf("no-gaps"), {
        employees,
        appointments: [...appointments, busy("13:00", "14:00", null)],
        staffId: null,
      }).some((time) => time >= "12:30" && time < "14:00"),
    ).toBe(false);
  });

  it("never offers a time that is not free, whatever the rules", () => {
    const appointments = [
      busy("09:35", "10:05"),
      busy("10:50", "11:40"),
      busy("12:10", "12:30"),
      busy("15:15", "16:45"),
    ];
    for (const stepMinutes of [15, 30, 60] as const)
      for (const offerAfter of [true, false])
        for (const offerBefore of [true, false])
          for (const shortGaps of [true, false])
            for (const onlyAdjacent of [true, false])
              for (const bufferMinutes of [0, 5, 10, 15] as const)
                for (const item of services) {
                  const rules = {
                    ...DEFAULT_SLOT_RULES,
                    stepMinutes,
                    offerAfter,
                    offerBefore,
                    shortGaps,
                    onlyAdjacent,
                    bufferMinutes,
                  };
                  const offered = slots(rules, { appointments, service: item });
                  expect(offered).toEqual([...new Set(offered)].sort());
                  for (const time of offered) {
                    const start = at(time);
                    const end = start + item.duration * 60_000;
                    expect(start).toBeGreaterThanOrEqual(at("09:00"));
                    expect(end).toBeLessThanOrEqual(at("17:00"));
                    for (const taken of appointments) {
                      const pause = bufferMinutes * 60_000;
                      expect(
                        end + pause <= Date.parse(taken.startTime) ||
                          start >= Date.parse(taken.endTime) + pause,
                      ).toBe(true);
                    }
                  }
                }
  });
});

describe("slot rules in the settings", () => {
  it("reads and writes the row, and falls back on anything unknown", () => {
    const rules = rulesOf("tight", { bufferMinutes: 5, horizon: "3m", minNoticeMinutes: 60 });
    expect(slotRulesFromRow(slotRulesToRow(rules))).toEqual(rules);
    expect(slotRulesFromRow(null)).toEqual(DEFAULT_SLOT_RULES);
    expect(
      slotRulesFromRow({ slot_step_minutes: 7, booking_horizon: "9m" }),
    ).toEqual(DEFAULT_SLOT_RULES);
    expect(slotRulesToRow({ offerAfter: false })).toEqual({ slot_after: false });
  });

  it("names the way a day fills up", () => {
    expect(slotRulesSummary(DEFAULT_SLOT_RULES)).toBe("Na pola sata · do 2 meseca unapred");
    expect(slotPresetOf(rulesOf("no-gaps", { stepMinutes: 15 }))).toBeNull();
    expect([60, 120, 720, 1440].map(hoursLabel)).toEqual([
      "1 sat",
      "2 sata",
      "12 sati",
      "24 sata",
    ]);
  });

  it("closes cancelling once the notice has passed", () => {
    const rules = { ...DEFAULT_SLOT_RULES, cancelNoticeMinutes: 120 as const };
    const start = toDateTime(DATE, "12:00").toISOString();
    expect(withinCancelNotice(rules, start, at("10:00"))).toBe(true);
    expect(withinCancelNotice(rules, start, at("10:01"))).toBe(false);
    expect(withinCancelNotice(DEFAULT_SLOT_RULES, start, at("11:59"))).toBe(true);
    expect(cancelNoticeMessage(rules, "061")).toContain("2 sata pre termina. Pozovite salon: 061.");
  });
});

describe("the example in the settings", () => {
  it("shows what each ready-made way offers", () => {
    expect(sampleSlots(rulesOf("tight"))).toEqual(["09:45", "12:15", "14:00"]);
    // The notice and the horizon do not empty it.
    expect(
      sampleSlots(rulesOf("half-hours", { minNoticeMinutes: 1440, horizon: "2w" })),
    ).toEqual(slots(DEFAULT_SLOT_RULES));
  });
});
