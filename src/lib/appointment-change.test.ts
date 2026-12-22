import { describe, expect, it } from "vitest";
import { changeAnswerDeadline, changeLabel } from "@/lib/appointment-change";

const at = (time: string) => new Date(`2026-12-23T${time}:00.000Z`);

describe("changeAnswerDeadline", () => {
  it("is two hours before the earlier of the two times", () => {
    const now = at("06:00");
    expect(changeAnswerDeadline(at("12:00"), at("14:00"), now)).toEqual(at("10:00"));
    expect(changeAnswerDeadline(at("14:00"), at("12:00"), now)).toEqual(at("10:00"));
  });

  it("leaves the salon at least half an hour", () => {
    expect(changeAnswerDeadline(at("12:00"), at("14:00"), at("10:30"))).toEqual(
      at("11:00"),
    );
  });

  it("never runs past the earlier time", () => {
    expect(changeAnswerDeadline(at("12:00"), at("14:00"), at("11:50"))).toEqual(
      at("12:00"),
    );
  });
});

describe("changeLabel", () => {
  it("gives only the hours within one day", () => {
    expect(changeLabel("2026-12-23T09:30:00Z", "2026-12-23T11:00:00Z")).toBe(
      "sa 10:30 na 12:00",
    );
  });

  it("writes the days out when they differ", () => {
    expect(changeLabel("2026-12-23T09:30:00Z", "2026-12-24T11:00:00Z")).toBe(
      "sa sre 23. dec u 10:30 na čet 24. dec u 12:00",
    );
  });

  it("is empty without both times", () => {
    expect(changeLabel("", "2026-12-24T11:00:00Z")).toBe("");
  });
});
