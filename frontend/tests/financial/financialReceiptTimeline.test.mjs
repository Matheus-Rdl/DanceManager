import test from "node:test";
import assert from "node:assert/strict";
import { buildReceiptBars, receiptAxisLabels, receiptAxisStyle, receiptSelection } from "../../src/features/financial/utils/financialReceiptTimeline.js";

const period = { mode: "month", reference: "2026-09" };
const rows = [
  { paidAt: "2026-08-31", amount: 90, userId: "a" },
  { paidAt: "2026-09-01", amount: 100.10, userId: "a" },
  { paidAt: "2026-09-01", amount: 50.20, userId: "a" },
  { paidAt: "2026-09-01", amount: 49.70, userId: "b" },
  { paidAt: "2026-09-01", amount: 999, userId: "c", status: "reversed" },
  { paidAt: "2026-09-14", amount: 1720, userId: "b" },
  { paidAt: "2026-09-30", amount: 25, userId: "a" },
  { paidAt: "2026-10-01", amount: 10, userId: "d" }
];

test("daily totals, partial payments and distinct students", () => {
  const bars = buildReceiptBars(rows, period, "day");
  assert.equal(bars.length, 30);
  assert.deepEqual(bars[0], { key: "2026-09-01", label: "", periodLabel: "01/09/2026", amountCents: 20000, amount: 200, paymentsCount: 3, payingStudents: 2 });
  assert.equal(bars[1].amount, 0);
  assert.equal(bars.reduce((sum, row) => sum + row.amountCents, 0), 194500);
});

test("weeks are clipped to the filtered interval", () => {
  const bars = buildReceiptBars(rows, period, "week");
  assert.equal(bars.length, 5);
  assert.equal(bars[0].periodLabel, "01/09/2026 a 06/09/2026");
  assert.equal(bars[0].amount, 200);
  assert.equal(bars[4].periodLabel, "28/09/2026 a 30/09/2026");
  assert.equal(bars[4].amount, 25);
  assert.equal(bars.reduce((sum, row) => sum + row.amountCents, 0), 194500);
});

test("monthly and yearly buckets preserve totals and count unique students per month", () => {
  const bars = buildReceiptBars(rows, { mode: "year", year: "2026", reference: "2026-09" }, "month");
  assert.equal(bars.length, 12);
  assert.equal(bars[8].periodLabel, "Setembro de 2026");
  assert.equal(bars[8].amount, 1945);
  assert.equal(bars[8].paymentsCount, 5);
  assert.equal(bars[8].payingStudents, 2);
});

test("axis labels maintain minimum spacing on desktop and mobile without forcing the last date", () => {
  for (const length of [1, 5, 12, 28, 30, 31, 53]) {
    for (const width of [40, 160, 280, 460, 670, 1200]) {
      const labels = receiptAxisLabels(length, width);
      assert.ok(labels.every(i => i >= 0 && i < length));
      for (let i = 1; i < labels.length; i++) assert.ok((labels[i] - labels[i-1]) * width / length >= 48 - 1e-9);
    }
  }
  assert.deepEqual(receiptAxisLabels(30, 540), [0, 3, 6, 9, 12, 15, 18, 21, 24, 27]);
  assert.deepEqual(receiptAxisLabels(12, 40), []);
  assert.deepEqual(receiptAxisLabels(5, 300), [0, 1, 2, 3, 4]);
});

test("selection defaults to last positive amount, preserves explicit zero selection and ignores stale keys", () => {
  const bars = buildReceiptBars(rows.slice(0, 6), period, "day");
  assert.equal(receiptSelection(bars, null).key, "2026-09-14");
  assert.equal(receiptSelection(bars, "2026-09-15").amount, 0);
  assert.equal(receiptSelection(bars, "2026-08-01").key, "2026-09-14");
  assert.equal(receiptSelection(buildReceiptBars([], period, "day"), null), null);
});

test("six and twelve month groupings use the existing period range", () => {
  for (const mode of ["6", "12"]) {
    const bars = buildReceiptBars(rows, { mode, reference: "2026-09" }, "month");
    assert.equal(bars.length, Number(mode));
    assert.equal(bars.at(-1).amount, 1945);
    assert.equal(bars.at(-1).key, "2026-09");
  }
});


test("daily axes use only ticks and monthly weekly axes use short sequential labels", () => {
  assert.equal(receiptAxisStyle("day", period).ticks, true);
  assert.ok(buildReceiptBars(rows, period, "day").every(bar => bar.label === ""));
  assert.deepEqual(receiptAxisStyle("week", period), { ticks: false, fontSize: 9, minSpacing: 24 });
  assert.deepEqual(buildReceiptBars(rows, period, "week").map(bar => bar.label), ["S1", "S2", "S3", "S4", "S5"]);
  const sixWeekMonth = { mode: "month", reference: "2026-08" };
  assert.equal(buildReceiptBars([], sixWeekMonth, "week").at(-1).label, "S6");
});

test("weekly axes use ticks for six months, twelve months and year", () => {
  for (const mode of ["6", "12", "year"]) {
    const range = { mode, reference: "2026-09", year: "2026" };
    assert.equal(receiptAxisStyle("week", range).ticks, true);
    assert.ok(buildReceiptBars(rows, range, "week").every(bar => bar.label === ""));
  }
});

test("monthly labels are abbreviated in Portuguese and follow the actual month across years", () => {
  const annual = { mode: "year", year: "2026", reference: "2026-09" };
  assert.deepEqual(buildReceiptBars(rows, annual, "month").map(bar => bar.label), ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"]);
  assert.deepEqual(buildReceiptBars([], { mode: "6", reference: "2026-02" }, "month").map(bar => bar.label), ["Set", "Out", "Nov", "Dez", "Jan", "Fev"]);
  assert.equal(receiptAxisStyle("month", annual).fontSize, 11);
  for (const mode of ["week", "month"]) {
    const { minSpacing } = receiptAxisStyle(mode, period);
    for (const width of [40, 160, 280, 460, 670]) {
      const labels = receiptAxisLabels(12, width, minSpacing);
      for (let i = 1; i < labels.length; i++) assert.ok((labels[i] - labels[i-1]) * width / 12 >= minSpacing - 1e-9);
    }
  }
});

test("shared timeline helpers are the same functions used by monthly fees", async () => {
  const shared = await import("../../src/features/financial/utils/financialTimeline.js");
  assert.equal(receiptAxisLabels, shared.timelineAxisLabels);
  assert.equal(receiptAxisStyle, shared.timelineAxisStyle);
  assert.equal(receiptSelection, shared.timelineSelection);
  const bars = [{ key: "2026-01", amountCents: 15000, category: "Aluguel" }, { key: "2026-02", amountCents: 0 }];
  assert.equal(shared.timelineSelection(bars, null), bars[0]);
  assert.equal(shared.timelineSelection(bars, "2026-02"), bars[1]);
});
