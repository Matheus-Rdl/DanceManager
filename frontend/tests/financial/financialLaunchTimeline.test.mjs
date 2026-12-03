import test from "node:test";
import assert from "node:assert/strict";
import { buildLaunchBars, launchTimelineAvailable } from "../../src/features/financial/utils/financialLaunchTimeline.js";
import { timelineSelection } from "../../src/features/financial/utils/financialTimeline.js";

const period = { mode: "month", reference: "2026-09" };
const rows = [
  { date: "2026-08-31", category: "Aluguel", amount: 500, count: 1 },
  { date: "2026-09-01", category: "Rifas", amount: 100.10, count: 2 },
  { date: "2026-09-01", category: "Eventos", amount: 50.20, count: 1 },
  { date: "2026-09-06", category: "Eventos", amount: 100, count: 3 },
  { date: "2026-09-07", category: "Rifas", amount: 150.70, count: 1 },
  { date: "2026-09-30", category: "Pró-labore", amount: 30, count: 1 },
  { date: "2026-10-01", category: "Aluguel", amount: 900, count: 1 }
];

test("daily cash buckets preserve cents, settlement counts and main category", () => {
  const bars = buildLaunchBars(rows, period, "day");
  assert.equal(bars.length, 30);
  assert.deepEqual(bars[0], { key: "2026-09-01", label: "", periodLabel: "01/09/2026", amountCents: 15030, amount: 150.3, paymentsCount: 3, mainCategory: "Rifas" });
  assert.equal(bars[1].amount, 0);
  assert.equal(bars[1].mainCategory, "—");
});

test("weekly boundaries clip to the month, and main category sums across days", () => {
  const bars = buildLaunchBars(rows, period, "week");
  assert.equal(bars[0].periodLabel, "01/09/2026 a 06/09/2026");
  assert.equal(bars[0].mainCategory, "Eventos");
  assert.equal(bars[0].paymentsCount, 6);
  assert.equal(bars.at(-1).periodLabel, "28/09/2026 a 30/09/2026");
  assert.equal(bars.at(-1).mainCategory, "Pró-labore");
});

test("each grouping reconciles to the same cash amount and transaction count", () => {
  for (const grouping of ["day", "week", "month"]) {
    const bars = buildLaunchBars(rows, period, grouping);
    assert.equal(bars.reduce((sum, bar) => sum + bar.amountCents, 0), 43100);
    assert.equal(bars.reduce((sum, bar) => sum + bar.paymentsCount, 0), 8);
  }
});

test("six-month, twelve-month and year groupings retain the shared axis rules", () => {
  for (const mode of ["6", "12", "year"]) {
    const range = { mode, reference: "2026-09", year: "2026" };
    assert.ok(buildLaunchBars(rows, range, "week").every(bar => bar.label === ""));
    const bars = buildLaunchBars(rows, range, "month");
    assert.equal(bars.length, mode === "year" ? 12 : Number(mode));
    assert.equal(bars.find(bar => bar.key === "2026-09").label, "Set");
  }
});

test("default selection and explicit zero slots use the shared selection rules", () => {
  const bars = buildLaunchBars(rows, period, "day");
  assert.equal(timelineSelection(bars, null).key, "2026-09-30");
  assert.equal(timelineSelection(bars, "2026-09-02").amount, 0);
  assert.equal(timelineSelection(buildLaunchBars([], period, "day"), null), null);
});

test("missing or mismatched totals are not silently reported as zero", () => {
  assert.equal(launchTimelineAvailable(rows, period, 431, 8), true);
  assert.equal(launchTimelineAvailable(rows, period, 431, 7), false);
  assert.equal(launchTimelineAvailable(rows, period, 430.99, 8), false);
  assert.equal(launchTimelineAvailable(undefined, period, 0, 0), false);
  assert.equal(launchTimelineAvailable([], period, 0, 0), true);
});

test("empty category normalizes to Outros and category ties are deterministic", () => {
  const bars = buildLaunchBars([
    { date: "2026-09-01", category: "  ", amount: 100, count: 1 },
    { date: "2026-09-01", category: "Eventos", amount: 100, count: 1 },
    { date: "2026-09-02", category: null, amount: 50, count: 1 }
  ], period, "day");
  assert.equal(bars[0].mainCategory, "Eventos");
  assert.equal(bars[1].mainCategory, "Outros");
});
