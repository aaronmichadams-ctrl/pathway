// Unit tests for the pilot timeline. Run with `npm test`.
import assert from "node:assert/strict";
import { test } from "node:test";
import { pilotTimeline } from "./pilot.ts";

const day = (y, m, d) => new Date(y, m - 1, d);
const weekday = (isoDate) => new Date(`${isoDate}T12:00:00`).getDay();

test("kickoff is the next Friday at least 5 days out", () => {
  assert.equal(pilotTimeline(day(2026, 11, 27)).dates.kickoff, "2026-12-04"); // Friday: 7 days
  assert.equal(pilotTimeline(day(2026, 11, 28)).dates.kickoff, "2026-12-04"); // Saturday: 6 days
  assert.equal(pilotTimeline(day(2026, 11, 29)).dates.kickoff, "2026-12-04"); // Sunday: 5 days
  assert.equal(pilotTimeline(day(2026, 11, 30)).dates.kickoff, "2026-12-11"); // Monday: 4 days is too soon
  assert.equal(pilotTimeline(day(2026, 12, 3)).dates.kickoff, "2026-12-11"); // Thursday
});

test("kickoff is always next calendar week outside the holidays", () => {
  for (let i = 0; i < 14; i++) {
    const t = pilotTimeline(day(2026, 9, 1 + i));
    assert.equal(t.kickoffNextWeek, true);
    assert.ok(t.kickoffInDays >= 5 && t.kickoffInDays <= 11);
  }
});

test("a November kickoff skips the Dec 24 to Jan 1 week when counting pilot weeks", () => {
  const t = pilotTimeline(day(2026, 11, 27));
  assert.deepEqual(t.dates, {
    kickoff: "2026-12-04",
    setup: "2026-12-11",
    week1: "2026-12-18",
    midpoint: "2027-01-22", // week 2 starts Jan 1 instead of Dec 25
    end: "2027-02-26",
    decision: "2027-03-05",
  });
  assert.equal(t.holidayAdjusted, true);
});

test("away from the holidays the offsets are 1, 2, 6, 11 and 12 weeks after kickoff", () => {
  const t = pilotTimeline(day(2026, 3, 2));
  assert.deepEqual(t.dates, {
    kickoff: "2026-03-13",
    setup: "2026-03-20",
    week1: "2026-03-27",
    midpoint: "2026-04-24",
    end: "2026-05-29",
    decision: "2026-06-05",
  });
  assert.equal(t.holidayAdjusted, false);
});

test("no meeting lands inside the holiday break, and every date is a Friday, on any start date", () => {
  for (let i = 0; i < 400; i++) {
    const t = pilotTimeline(day(2026, 6, 1 + i));
    const all = Object.values(t.dates);
    for (const d of all) assert.equal(weekday(d), 5, `${d} should be a Friday`);
    for (const d of [t.dates.kickoff, t.dates.setup, t.dates.decision]) {
      const [, m, dd] = d.split("-").map(Number);
      assert.ok(!((m === 12 && dd >= 24) || (m === 1 && dd === 1)), `${d} is inside the holiday break`);
    }
    assert.deepEqual([...all].sort(), all, "dates stay in order");
  }
});
