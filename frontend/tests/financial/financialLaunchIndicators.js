import { test } from "node:test";
import assert from "node:assert/strict";
import { summarizeFinancialLaunches as summarize } from "../src/features/financial/utils/financialLaunchIndicators.js";

test("empty competence has zero indicators", () => {
  assert.deepEqual(summarize([]), { expected: 0, pending: 0, overdue: 0, expectedCount: 0, pendingCount: 0, overdueCount: 0 });
});
test("revenue uses planned amounts and includes overdue in pending", () => {
  const rows = [{ status: "received", amount: 100, receivedAmount: 75 }, { status: "pending", displayStatus: "overdue", amount: 50 }, { status: "pending", displayStatus: "pending", amount: 25 }, { status: "cancelled", amount: 1000 }];
  assert.deepEqual(summarize(rows), { expected: 175, pending: 75, overdue: 50, expectedCount: 3, pendingCount: 2, overdueCount: 1 });
});
test("expenses exclude zeroed and cancelled records and sum cents", () => {
  const rows = [{ status: "paid", amount: 100, paidAmount: 120 }, { status: "zeroed", amount: 200 }, { status: "cancelled", amount: 50 }, { status: "pending", displayStatus: "overdue", amount: 0.1 }, { status: "pending", amount: 0.2 }];
  assert.deepEqual(summarize(rows), { expected: 100.3, pending: 0.3, overdue: 0.1, expectedCount: 3, pendingCount: 2, overdueCount: 1 });
});

import { cashLaunchMetrics, launchComparison, previousLaunchPeriod } from "../src/features/financial/utils/financialLaunchIndicators.js";
import { periodRange } from "../src/features/financial/utils/financialPeriod.js";

test("previous periods are adjacent and equally long, including year boundaries", () => {
  for (const [mode, from, to] of [["month", "2026-06", "2026-06"], ["6", "2025-08", "2026-01"], ["12", "2024-08", "2025-07"], ["year", "2025-01", "2025-12"]]) {
    assert.deepEqual(periodRange(previousLaunchPeriod({ mode, reference: "2026-07", year: "2026" })), { from, to });
  }
  assert.deepEqual(periodRange(previousLaunchPeriod({mode: "month", reference: "2026-01", year: "2026"})), {from: "2025-12", to: "2025-12"});
});
test("cash counts are separate from expected amounts and monthly-fee payments", () => {
  const totals = { otherRevenuesReceived: 150, otherRevenuesReceivedCount: 1, expensesPaid: 100, expensesPaidCount: 2, monthlyFeesReceived: 300 };
  assert.deepEqual(cashLaunchMetrics(totals, "revenue"), { amount: 150, count: 1 });
  assert.deepEqual(cashLaunchMetrics(totals, "expense"), { amount: 100, count: 2 });
});
test("old API and missing totals are unavailable, not zero", () => {
  assert.deepEqual(cashLaunchMetrics({ expensesPaid: 25 }, "expense"), { amount: 25, count: undefined });
  assert.deepEqual(cashLaunchMetrics(null, "revenue"), { amount: undefined, count: undefined });
  assert.equal(cashLaunchMetrics({ expensesPaid: 0, expensesPaidCount: 0 }, "expense").count, 0);
});
test("comparison preserves direction, percentage, and appropriate interval", () => {
  assert.deepEqual(launchComparison(150,120,"month"), { label: "+25,0% vs. mês anterior", direction: 1, neutral: false });
  assert.deepEqual(launchComparison(75,100,"year"), { label: "−25,0% vs. ano anterior", direction: -1, neutral: false });
  assert.equal(launchComparison(2,1,"6", {neutral: true}).neutral, true);
  assert.equal(launchComparison(2,1,"12").label, "+100,0% vs. período anterior");
});
test("missing, loading, and zero baselines do not produce misleading percentages", () => {
  assert.equal(launchComparison(100,undefined,"month").label,"Comparação indisponível");
  assert.equal(launchComparison(100,0,"month").label,"Sem base anterior");
  assert.equal(launchComparison(0,0,"month").label,"0,0% vs. mês anterior");
  assert.equal(launchComparison(100,undefined,"month",{loading:true}).label,"Carregando comparação...");
  assert.equal(launchComparison(undefined,100,"month"),undefined);
});

import { filterFinancialLaunchAccounts } from "../src/features/financial/utils/financialLaunchIndicators.js";
const accountsFixture = [
  { id: "r1", status: "received", accountId: "noh", amount: 100, receivedAmount: 150 },
  { id: "r2", status: "received", accountId: "infinite", amount: 200, receivedAmount: 200 },
  { id: "r3", status: "received", accountId: "wallet", amount: 40 },
  { id: "r4", status: "received", accountId: null, amount: 50 },
  { id: "r5", status: "pending", amount: 80, displayStatus: "overdue" },
  { id: "r6", status: "cancelled", accountId: null, amount: 120 }
];
test("all accounts preserve legacy and management records", () => {
  assert.equal(filterFinancialLaunchAccounts(accountsFixture, "", "revenue"), accountsFixture);
});
test("one or multiple accounts filter settled revenues without double counting", () => {
  assert.deepEqual(filterFinancialLaunchAccounts(accountsFixture, "noh", "revenue").map(r => r.id), ["r1", "r5", "r6"]);
  assert.deepEqual(filterFinancialLaunchAccounts(accountsFixture, "noh,infinite,noh", "revenue").map(r => r.id), ["r1", "r2", "r5", "r6"]);
  assert.deepEqual(filterFinancialLaunchAccounts(accountsFixture, "wallet", "revenue").map(r => r.id), ["r3", "r5", "r6"]);
});
test("pending and overdue remain consolidated even when filtering cash", () => {
  const original = summarize(accountsFixture);
  const filtered = summarize(filterFinancialLaunchAccounts(accountsFixture, "infinite", "revenue"));
  assert.equal(filtered.pending, original.pending);
  assert.equal(filtered.overdue, original.overdue);
  assert.equal(filtered.pendingCount, original.pendingCount);
  assert.equal(filtered.overdueCount, original.overdueCount);
});
test("expenses filter paid rows, keeping pending, cancelled and zeroed", () => {
  const rows = [{ id: "e1", status: "paid", accountId: "noh" }, { id: "e2", status: "paid", accountId: "wallet" }, { id: "e3", status: "pending" }, { id: "e4", status: "cancelled" }, { id: "e5", status: "zeroed" }, { id: "e6", status: "paid" }];
  assert.deepEqual(filterFinancialLaunchAccounts(rows, "wallet", "expense").map(r => r.id), ["e2", "e3", "e4", "e5"]);
});
test("no matching account still preserves non-settled records", () => {
  assert.deepEqual(filterFinancialLaunchAccounts(accountsFixture, "other", "revenue").map(r => r.id), ["r5", "r6"]);
});
