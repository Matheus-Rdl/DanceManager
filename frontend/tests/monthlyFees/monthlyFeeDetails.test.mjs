import test from "node:test";
import assert from "node:assert/strict";
import { fetchMonthlyFeeDetails } from "../../src/services/monthlyFeeDetails.js";
const response = (body, ok = true) => ({ ok, json: async () => ({ success: ok, body }) });
const fee = { id: "fee/1", paidAmount: 100 };
const payments = [{ id: "p1", monthlyFeeId: fee.id, paidAt: "2026-01-01", status: "confirmed" }, { id: "p2", monthlyFeeId: fee.id, paidAt: "2026-11-01", status: "reversed" }];
test("reads only exact fee and full payment history, including reversals and other periods", async () => {
  const calls = [], signal = new AbortController().signal;
  const result = await fetchMonthlyFeeDetails(fee.id, { base: "/api/", signal, fetcher: async (url, options) => { calls.push([url, options]); return response(url.includes("/payments?") ? payments : fee); } });
  assert.deepEqual(result, { fee, payments });
  assert.deepEqual(calls.map(([url]) => url), ["/api/monthly-fees/fee%2F1", "/api/payments?monthlyFeeId=fee%2F1"]);
  assert.ok(calls.every(([, options]) => options.method === "GET" && options.signal === signal));
});
test("rejects empty fee id before fetching", async () => {
  await assert.rejects(fetchMonthlyFeeDetails("", { fetcher: () => assert.fail("unexpected request") }), /não identificada/);
});
test("surfaces HTTP failures rather than showing an empty history", async () => {
  await assert.rejects(fetchMonthlyFeeDetails(fee.id, { fetcher: async () => response("Não encontrada", false) }), /Não encontrada/);
});
test("rejects mismatched payment data", async () => {
  await assert.rejects(fetchMonthlyFeeDetails(fee.id, { fetcher: async url => response(url.includes("/payments?") ? [{ monthlyFeeId: "other" }] : fee) }), /Resposta inválida/);
});
