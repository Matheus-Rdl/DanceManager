import test from "node:test";
import assert from "node:assert/strict";
import { resolveFinancialAccountSelection as resolve, validateFinancialAccounts as validate } from "../../src/features/financial/utils/financialAccountSelection.js";

const noh = { id: "ec351a0e-ff49-4aae-97c0-9c3778c39f33", name: "Noh", active: true, isDefault: true };
const infinite = { id: "d1a51a0e-ff49-4aae-97c0-9c3778c39f34", name: "InfinitePay", active: true, isDefault: false };
const cash = { id: "a2a51a0e-ff49-4aae-97c0-9c3778c39f35", name: "Carteira", active: true, isDefault: false };
const inactive = { ...cash, active: false };
const rows = [infinite, noh, cash];

test("new settlements use the configured default, regardless of order or name", () => {
  assert.equal(resolve(validate(rows), undefined).selectedAccountId, noh.id);
  assert.equal(resolve([{ ...infinite, isDefault: true }], undefined).selectedAccountId, infinite.id);
});
test("explicit selection and cleared fields never silently fall back to Noh", () => {
  assert.equal(resolve(rows, infinite.id).selectedAccountId, infinite.id);
  assert.equal(resolve(rows, "").valid, false);
  assert.equal(resolve(rows, null).selectedAccountId, "");
});
test("future active accounts are available without code changes", () => {
  assert.equal(resolve(rows, cash.id).valid, true);
  assert.equal(resolve(rows, cash.id).activeAccounts.length, 3);
});
test("inactive existing account is preserved visibly but invalid for submission", () => {
  const result = resolve([noh, infinite, inactive], inactive.id);
  assert.equal(result.selectedAccountId, inactive.id);
  assert.equal(result.selectedAccount.name, "Carteira");
  assert.equal(result.valid, false);
  assert.equal(result.activeAccounts.length, 2);
});
test("missing historical account is not silently replaced", () => {
  const result = resolve([noh, infinite], cash.id);
  assert.equal(result.selectedAccountId, cash.id);
  assert.equal(result.selectedAccount, null);
  assert.equal(result.valid, false);
});
test("no active default or no accounts requires explicit selection", () => {
  assert.equal(resolve([infinite], undefined).selectedAccountId, "");
  assert.equal(resolve([{ ...noh, active: false }, infinite], undefined).valid, false);
  assert.equal(resolve([], undefined).valid, false);
});
test("invalid, duplicate and ambiguous accounts are rejected", () => {
  assert.throws(() => validate({ body: rows }), /inválida/);
  assert.throws(() => validate([noh, noh]), /inconsistente/);
  assert.throws(() => validate([{ ...noh, id: "bad" }]), /inconsistente/);
  assert.throws(() => validate([noh, { ...infinite, isDefault: true }]), /padrão/);
});
