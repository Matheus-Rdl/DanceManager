import { test } from "node:test";
import assert from "node:assert/strict";
import { getFinancialLaunchExportRows as rows } from "../../src/services/reports/financial/financialLaunchRows.js";
import { filterFinancialLaunchAccounts } from "../../src/features/financial/utils/financialLaunchIndicators.js";

const account = { id: "noh", name: "Noh" };
const revenue = { id: "r1", description: "Rifa", category: "Rifas", initiator: { name: "Pety" }, reference: "2026-07", dueDate: "2026-07-03", amount: 120, receivedAmount: 150, receivedAt: "2026-08-03", status: "received", displayStatus: "received", method: "Pix", accountId: "noh", sourceType: "manual" };
const expense = { id: "e1", description: "Aluguel", category: "Aluguel", reference: "2026-07", dueDate: "2026-07-10", amount: 200, paidAmount: 210, paidAt: "2026-07-11", status: "paid", displayStatus: "paid", accountId: "noh", recurrenceId: "rec1", sourceType: "manual" };

test("revenue exports distinct numeric planned and received amounts, actual dates, account and IDs", () => {
  const [row] = rows([revenue], [account], "revenue");
  assert.equal(row.expectedAmount, 120); assert.equal(row.realizedAmount, 150);
  assert.equal(row.realizedAmount - row.expectedAmount, 30);
  assert.equal(row.reference, "2026-07"); assert.equal(row.dueDate.toISOString(), "2026-07-03T00:00:00.000Z");
  assert.equal(row.settledDate.toISOString(), "2026-08-03T00:00:00.000Z");
  assert.equal(row.accountName, "Noh"); assert.equal(row.accountId, "noh"); assert.equal(row.id, "r1");
  assert.equal(row.initiator, "Pety"); assert.equal(row.status, "Recebido");
});
test("expense uses paid fields and recurrence", () => {
  const [row] = rows([expense], [account], "expense");
  assert.equal(row.realizedAmount, 210); assert.equal(row.recurrence, "Sim"); assert.equal(row.status, "Paga");
  assert.equal(row.settledDate.toISOString(), "2026-07-11T00:00:00.000Z"); assert.equal(row.initiator, "Não informado");
});
test("cancelled, pending, overdue and zeroed records never contribute realized cash even with stale fields", () => {
  for (const [kind, original, status, displayStatus, expected] of [
    ["revenue", revenue, "cancelled", "cancelled", "Cancelado"], ["expense", expense, "cancelled", "cancelled", "Cancelada"],
    ["revenue", revenue, "pending", "overdue", "Em atraso"], ["expense", expense, "pending", "pending", "Pendente"],
    ["expense", expense, "zeroed", "zeroed", "Zerada"]
  ]) {
    const [row] = rows([{ ...original, status, displayStatus }], [account], kind);
    assert.equal(row.status, expected); assert.equal(row.realizedAmount, null); assert.equal(row.settledDate, null);
    assert.equal(row.accountId, ""); assert.equal(row.accountName, ""); assert.equal(row.method, "");
    assert.equal(row.expectedAmount, original.amount);
  }
});
test("exports every filtered row in order, not just the first 25", () => {
  const all = Array.from({length: 72}, (_, index) => ({...revenue, id: `r${index}`, accountId: index % 2 ? "noh" : "other"}));
  all.push({...revenue, id: "pending", status: "pending", displayStatus: "pending", accountId: null});
  const filtered = filterFinancialLaunchAccounts(all, "noh", "revenue");
  const exported = rows(filtered, [account], "revenue");
  assert.equal(exported.length, 37); assert.deepEqual(exported.map(x => x.id), filtered.map(x => x.id));
  assert.equal(exported.at(-1).id, "pending"); assert.equal(exported.reduce((sum,x)=>sum+(x.realizedAmount ?? 0),0), 36*150);
});
test("missing and unknown accounts are distinguished and never assigned to Noh automatically", () => {
  const [missing, unknown] = rows([{...revenue, accountId: null},{...revenue, accountId: "other"}], [account], "revenue");
  assert.equal(missing.accountName, "Não identificada"); assert.equal(unknown.accountName, "Conta não localizada"); assert.equal(unknown.accountId, "other");
});
test("invalid amounts fail visibly rather than becoming zero; zeroed amounts stay numeric", () => {
  for (const value of [null, "", NaN, -1, Infinity]) assert.throws(() => rows([{...revenue, receivedAmount: value}], [], "revenue"), /Valor inválido/);
  assert.equal(rows([{...expense, status: "zeroed", amount: 0}], [], "expense")[0].expectedAmount, 0);
});
test("source labels and literal text remain intact, including formula-like descriptions", () => {
  const [row] = rows([{...revenue, description: "=1+1", sourceType: "privateLesson", notes: "@teste"}], [], "revenue");
  assert.equal(row.description, "=1+1"); assert.equal(row.notes, "@teste"); assert.equal(row.source, "Aulas particulares");
});
