import { describe, expect, it } from "vitest";
import { clientTotals } from "./client-visits";

const NOW = new Date("2026-12-22T12:00:00Z").getTime();
const visit = (status: string, day: string) => ({
  status,
  start_time: `2026-${day}T09:00:00Z`,
});

describe("a client's totals", () => {
  it("leaves out cancelled reservations and those that wait", () => {
    const totals = clientTotals(
      [
        visit("pending", "12-30"),
        visit("confirmed", "12-28"),
        visit("cancelled", "12-20"),
        visit("no_show", "12-10"),
        visit("completed", "11-20"),
        visit("confirmed", "11-01"),
        visit("cancelled", "10-01"),
      ],
      NOW,
    );
    expect(totals).toEqual({
      reserved: 4,
      showedUp: 2,
      noShow: 1,
      newest: "2026-12-28T09:00:00Z",
      oldest: "2026-11-01T09:00:00Z",
      lastVisit: "2026-11-20T09:00:00Z",
    });
  });

  it("counts a confirmed one as a visit only when its time has come", () => {
    const rows = [visit("confirmed", "12-22")];
    const start = new Date(rows[0].start_time).getTime();
    expect(clientTotals(rows, start - 1).showedUp).toBe(0);
    expect(clientTotals(rows, start + 1).showedUp).toBe(1);
  });

  it("has nothing to count for a client who only cancelled", () => {
    expect(clientTotals([visit("cancelled", "12-01")], NOW)).toEqual({
      reserved: 0,
      showedUp: 0,
      noShow: 0,
      newest: null,
      oldest: null,
      lastVisit: null,
    });
  });
});
