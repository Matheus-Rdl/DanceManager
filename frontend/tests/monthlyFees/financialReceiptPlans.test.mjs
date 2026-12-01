import test from "node:test";
import assert from "node:assert/strict";
import { groupReceiptPlans } from "../../src/features/financial/general/financialReceiptPlans.js";
import { getContractColor, FALLBACK_PLAN_COLOR } from "../../src/utils/planColors.js";
const receipt = (amount, name, colorId, status) => ({ amount, receiptPlan: name ? { name, colorId } : null, status });

test("groups partial payments and sorts by received amount", () => {
  const result = groupReceiptPlans([receipt(100, "Raiz"), receipt(50, "Raiz"), receipt(200, "Beco")]);
  assert.deepEqual(result.items.map(item => [item.label, item.amount, item.count]), [["Beco", 20000, 1], ["Raiz", 15000, 2]]);
  assert.equal(result.totalCents, 35000);
});
test("excludes reversals but accepts legacy payments", () => {
  assert.equal(groupReceiptPlans([receipt(50, "Raiz", null, "reversed"), receipt(30, "Raiz")]).totalCents, 3000);
});
test("keeps unidentified receipts in the total", () => {
  const result = groupReceiptPlans([receipt(10, "Raiz"), receipt(22), receipt(3)]);
  assert.equal(result.totalCents, 3500);
  assert.equal(result.items[0].label, "Plano não identificado");
  assert.equal(result.items[0].color, FALLBACK_PLAN_COLOR.fg);
});
test("reuses configured, system and legacy plan colors", () => {
  const result = groupReceiptPlans([receipt(20, "Novo", "rose"), receipt(10, "Mensal"), receipt(5, "Raiz")]);
  assert.equal(result.items[0].color, getContractColor("Novo", [{ name: "Novo", colorId: "rose" }]).fg);
  assert.equal(result.items[1].color, getContractColor("Mensal").fg);
  assert.equal(result.items[2].color, getContractColor("Raiz").fg);
});
test("sums cents accurately and handles empty results", () => {
  assert.equal(groupReceiptPlans([receipt(0.1, "Raiz"), receipt(0.2, "Raiz")]).totalCents, 30);
  assert.deepEqual(groupReceiptPlans([]), { items: [], totalCents: 0 });
});
