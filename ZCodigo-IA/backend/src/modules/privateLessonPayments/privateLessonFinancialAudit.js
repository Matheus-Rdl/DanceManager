import { paymentSummary, paymentId } from "../../models/privateLessonPaymentRules.js";
import { privateLessonRevenueFields, assertMatchingRevenue } from "./privateLessonRevenueIntegration.js";
import { refundExpenseFields, assertExpense } from "./privateLessonRefundIntegration.js";

/* EN: Reconcile existing financial links without repairing or mutating records.
   PT: Confere os vínculos financeiros existentes sem corrigir ou alterar registros. */
export function auditPrivateLessonFinance({ schoolId, packages, revenues, expenses }) {
  const issues = [], expectedReceipts = new Set(), expectedRefunds = new Set(), packageIds = new Set();
  let paymentCount = 0, refundCount = 0;
  const issue = (code, id, packageId = null) => issues.push({ code, id, packageId });
  const scopedIndex = (rows, sourceType) => {
    const index = new Map();
    for (const row of rows) {
      if (row.schoolId !== schoolId || row.sourceType !== sourceType) continue;
      if (!paymentId(row.sourceId)) { issue("INVALID_FINANCIAL_SOURCE", row.id); continue; }
      if (index.has(row.sourceId)) issue("DUPLICATE_FINANCIAL_SOURCE", row.id);
      else index.set(row.sourceId, row);
    }
    return index;
  };
  const revenueIndex = scopedIndex(revenues, "privateLesson"), expenseIndex = scopedIndex(expenses, "privateLessonRefund");
  for (const pkg of packages) {
    if (pkg.schoolId !== schoolId) continue;
    if (!paymentId(pkg.id) || packageIds.has(pkg.id)) { issue("INVALID_PACKAGE_ID", pkg.id); continue; }
    packageIds.add(pkg.id);
    try { paymentSummary(pkg); } catch { issue("INVALID_PACKAGE_LEDGER", pkg.id, pkg.id); }
    /* Even an invalid ledger can contain valid links; inspect those rather than silently skipping them. */
    for (const [items, expected, index, kind, fields, verify] of [
      [pkg.payments, expectedReceipts, revenueIndex, "REVENUE", p => privateLessonRevenueFields(schoolId, pkg.id, p, pkg.name), assertMatchingRevenue],
      [pkg.refunds, expectedRefunds, expenseIndex, "EXPENSE", r => refundExpenseFields(schoolId, pkg, r), assertExpense]
    ]) {
      if (!Array.isArray(items)) continue;
      for (const row of items) {
        if (kind === "REVENUE") paymentCount++; else refundCount++;
        if (!paymentId(row?.id)) { issue(`INVALID_${kind}_LINK`, pkg.id, pkg.id); continue; }
        if (expected.has(row.id)) issue(`DUPLICATE_${kind}_LINK`, row.id, pkg.id);
        expected.add(row.id);
        const actual = index.get(row.id);
        if (!actual) { issue(`MISSING_${kind}`, row.id, pkg.id); continue; }
        try { verify(actual, fields(row)); } catch { issue(`MISMATCH_${kind}`, row.id, pkg.id); }
      }
    }
  }
  for (const [id] of revenueIndex) if (!expectedReceipts.has(id)) issue("ORPHAN_REVENUE", id);
  for (const [id] of expenseIndex) if (!expectedRefunds.has(id)) issue("ORPHAN_EXPENSE", id);
  return { packageCount: packageIds.size, paymentCount, refundCount, revenueCount: revenueIndex.size, expenseCount: expenseIndex.size, issues };
}
