import test from "node:test";
import assert from "node:assert/strict";
import { getFinancialReceiptExportRows, receiptExcelDate } from "../../src/services/reports/financial/financialReceiptRows.js";
const payment = (id, extras = {}) => ({ id, amount: 100.5, paidAt: "2026-12-01", method: "Pix", accountId: "a", student: { name: "Maria", mat: "0042" }, monthlyFee: { reference: "2026-11" }, receiptPlan: { name: "Raiz" }, ...extras });

test("exports all supplied filtered rows, not just one page", () => {
  const rows = getFinancialReceiptExportRows(Array.from({ length: 137 }, (_, i) => payment(`p${i}`)));
  assert.equal(rows.length, 137);
  assert.equal(rows[136].paymentId, "p136");
});
test("keeps partial payments separate and removes reversed ones", () => {
  const rows = getFinancialReceiptExportRows([payment("p1", { amount: 25.1 }), payment("p2", { amount: 74.9 }), payment("p3", { status: "reversed" })]);
  assert.deepEqual(rows.map(row => row.amount), [25.1, 74.9]);
  assert.equal(rows.reduce((sum, row) => sum + row.amount, 0), 100);
});
test("resolves each payment's own account including inactive accounts", () => {
  const rows = getFinancialReceiptExportRows([payment("p1"), payment("p2", { accountId: "b" })], [{ id: "a", name: "Noh", active: true }, { id: "b", name: "Carteira", active: false }]);
  assert.deepEqual(rows.map(row => row.accountName), ["Noh", "Carteira"]);
});
test("preserves missing historical links without inventing account or plan names", () => {
  const rows = getFinancialReceiptExportRows([payment("p1", { accountId: null, receiptPlan: null, monthlyFee: null }), payment("p2", { accountId: "missing" })]);
  assert.equal(rows[0].accountName, "Não identificada");
  assert.equal(rows[0].plan, "Plano não identificado");
  assert.equal(rows[0].reference, "");
  assert.equal(rows[1].accountName, "Conta não localizada");
});
test("keeps numeric amounts, registration leading zeros and historical competency", () => {
  const [row] = getFinancialReceiptExportRows([payment("p1")]);
  assert.equal(row.amount, 100.5);
  assert.equal(row.registration, "0042");
  assert.equal(row.reference, "2026-11");
  assert.equal(row.date, "2026-12-01");
  assert.equal(row.plan, "Raiz");
});
test("uses UTC calendar dates and leaves invalid dates unchanged", () => {
  assert.equal(receiptExcelDate("2026-12-01").toISOString(), "2026-12-01T00:00:00.000Z");
  assert.equal(receiptExcelDate("2026-02-30"), "2026-02-30");
  assert.equal(receiptExcelDate(""), "");
});
test("handles empty results and rejects invalid amounts", () => {
  assert.deepEqual(getFinancialReceiptExportRows([]), []);
  assert.throws(() => getFinancialReceiptExportRows([payment("p1", { amount: "invalid" })]), /valor inválido/);
});
