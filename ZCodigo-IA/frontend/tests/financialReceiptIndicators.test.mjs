import test from "node:test";
import assert from "node:assert/strict";
import { previousReceiptRange, receiptChange, summarizeReceiptIndicators } from "../src/features/financial/general/financialReceiptIndicators.js";

test("previous month across a year boundary", () => {
  assert.deepEqual(previousReceiptRange("2026-01", "2026-01"), { from: "2025-12", to: "2025-12" });
});
test("six-month interval", () => {
  assert.deepEqual(previousReceiptRange("2026-07", "2026-12"), { from: "2026-01", to: "2026-06" });
});
test("rolling twelve months and calendar year", () => {
  assert.deepEqual(previousReceiptRange("2025-10", "2026-09"), { from: "2024-10", to: "2025-09" });
  assert.deepEqual(previousReceiptRange("2026-01", "2026-12"), { from: "2025-01", to: "2025-12" });
});
test("partial receipts, legacy payments, reversals, distinct students and cents", () => {
  const rows = [{ amount: 100.15, userId: "a" }, { amount: 20.2, userId: "a", status: "confirmed" },
    { amount: 40, userId: "b", status: "confirmed" }, { amount: 80, userId: "c", status: "reversed" }];
  assert.deepEqual(summarizeReceiptIndicators(rows), { receivedCents: 16035, reversedCents: 8000, paymentsCount: 3, reversedCount: 1, payingStudents: 2 });
});
test("empty receipts are a valid zero baseline", () => {
  assert.deepEqual(summarizeReceiptIndicators([]), { receivedCents: 0, reversedCents: 0, paymentsCount: 0, reversedCount: 0, payingStudents: 0 });
});
test("increase, decrease and unchanged comparison", () => {
  assert.deepEqual(receiptChange(110, 100, "mês anterior"), { label: "+10,0% vs. mês anterior", direction: 1, neutral: false });
  assert.equal(receiptChange(0, 100, "mês anterior").direction, -1);
  assert.equal(receiptChange(100, 100, "mês anterior").label, "0,0% vs. mês anterior");
});
test("zero and missing baselines never yield an invented percentage", () => {
  assert.equal(receiptChange(100, 0, "mês anterior").label, "Sem base anterior");
  assert.equal(receiptChange(0, 0, "mês anterior").label, "0,0% vs. mês anterior");
  assert.equal(receiptChange(100, undefined, "mês anterior").label, "Comparação indisponível");
  assert.equal(receiptChange(100, null, "mês anterior").label, "Comparação indisponível");
});
