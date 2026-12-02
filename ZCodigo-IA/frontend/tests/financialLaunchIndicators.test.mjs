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
