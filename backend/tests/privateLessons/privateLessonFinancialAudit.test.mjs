import test from "node:test";
import assert from "node:assert/strict";
import { auditPrivateLessonFinance } from "../../src/modules/privateLessonPayments/privateLessonFinancialAudit.js";
import { privateLessonRevenueFields } from "../../src/modules/privateLessonPayments/privateLessonRevenueIntegration.js";
import { refundExpenseFields } from "../../src/modules/privateLessonPayments/privateLessonRefundIntegration.js";
import { paymentSummary } from "../../src/models/privateLessonPaymentRules.js";
const id = n => `abcdef00-0000-4000-8000-${String(n).padStart(12, "0")}`;
function fixture() {
  const payment = { id: id(2), requestId: id(3), accountId: id(4), amount: 760, receivedAt: "2026-11-10", method: "Pix", notes: "", createdAt: "2026-11-10T15:00:00.000Z" };
  const refund = { id: id(5), requestId: id(5), paymentId: payment.id, accountId: id(4), amount: 190, refundedAt: "2026-11-20", method: "Pix", reason: "Cancelamento", createdAt: "2026-11-20T15:00:00.000Z" };
  const pkg = { id: id(1), schoolId: "default", name: "4 aulas", status: "cancelled", amount: 760, payments: [payment], refunds: [refund] };
  return { schoolId: "default", packages: [pkg], revenues: [privateLessonRevenueFields("default", pkg.id, payment, pkg.name)], expenses: [refundExpenseFields("default", pkg, refund)] };
}
const codes = data => auditPrivateLessonFinance(data).issues.map(i => i.code);
test("reconciliation accepts linked receipt and refund and never mutates input", () => { const data = fixture(), before = structuredClone(data); assert.deepEqual(auditPrivateLessonFinance(data), { packageCount: 1, paymentCount: 1, refundCount: 1, revenueCount: 1, expenseCount: 1, issues: [] }); assert.deepEqual(data, before); });
test("empty or manual legacy entries are not treated as missing links", () => { assert.deepEqual(codes({ schoolId: "default", packages: [], revenues: [{schoolId:"default",sourceType:"manual"}], expenses: [] }), []); });
test("reports missing and mismatched records", () => { const data = fixture(); data.revenues = []; data.expenses[0].paidAmount = 1; assert.deepEqual(codes(data), ["MISSING_REVENUE", "MISMATCH_EXPENSE"]); });
test("reports orphans and duplicate financial sources", () => { const data = fixture(); data.packages = []; data.revenues.push({...data.revenues[0]}); assert.deepEqual(codes(data), ["DUPLICATE_FINANCIAL_SOURCE", "ORPHAN_REVENUE", "ORPHAN_EXPENSE"]); });
test("other schools and manual entries remain outside reconciliation", () => { const data = fixture(); data.revenues.push({...data.revenues[0],schoolId:"other"}); data.expenses.push({schoolId:"default",sourceType:"manual"}); assert.deepEqual(codes(data), []); });
test("one financial source may not belong to multiple packages", () => { const data = fixture(); data.packages.push({...data.packages[0], id:id(99)}); assert.ok(codes(data).includes("DUPLICATE_REVENUE_LINK")); assert.ok(codes(data).includes("DUPLICATE_EXPENSE_LINK")); });
test("refund IDs and request IDs cannot differ only by letter case", () => { for (const key of ["id", "requestId"]) { const data = fixture(), pkg = data.packages[0], original = pkg.refunds[0]; pkg.refunds.push({...original,id:id(6),requestId:id(6),[key]:original[key].toUpperCase()}); assert.throws(() => paymentSummary(pkg), {statusCode:409}); assert.ok(codes(data).includes("INVALID_PACKAGE_LEDGER")); } });
test("refunds on active or completed packages are inconsistent", () => { for(const status of ["active","completed"]) { const data=fixture(); data.packages[0].status=status; assert.throws(()=>paymentSummary(data.packages[0]),{statusCode:409}); } });
