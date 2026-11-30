import test from "node:test";
import assert from "node:assert/strict";
import { integrationLabel, privateLessonHistoryEntry } from "../../src/features/financial/general/privateLessonHistoryView.js";
const id = "61b5b6a4-7b75-49ce-8ab1-01f2f37cc383";
const item = { sourceType:"privateLesson", initiator:null, amount:900 };
const entry = { action:"created", at:"2026-11-26T23:54:13.000Z", details:`Recebimento integrado ao pacote ${id}`, before:null, after:{packageId:id,paymentId:id,accountId:id,amount:200,receivedAt:"2026-09-03"} };
const value = (view, label) => view.fields.find(f => f.label===label).value;
test("receipt history uses original snapshot, not current amount or creation date", () => {
  const view=privateLessonHistoryEntry(item,entry);
  assert.equal(view.title,"Recebimento registrado");
  assert.equal(value(view,"Data do recebimento"),"03/09/2026");
  assert.match(value(view,"Valor recebido"),/200,00/);
  assert.equal(value(view,"Responsável"),"Não informado");
  assert.ok(!JSON.stringify(view).includes(id));
});
test("refund history shows actual refund amount and date without internal IDs", () => {
  const view=privateLessonHistoryEntry({sourceType:"privateLessonRefund"},{...entry,after:{packageId:id,refundId:id,amount:50,paidAt:"2026-11-30"}});
  assert.equal(view.title,"Devolução registrada");
  assert.equal(value(view,"Data da devolução"),"30/11/2026");
  assert.match(value(view,"Valor devolvido"),/50,00/);
  assert.ok(!JSON.stringify(view).includes(id));
});
test("manual revenues and other events keep the original rendering", () => {
  assert.equal(privateLessonHistoryEntry({sourceType:"manual"},entry),null);
  assert.equal(privateLessonHistoryEntry(item,{...entry,action:"edited"}),null);
  assert.equal(privateLessonHistoryEntry(null,entry),null);
});
test("incomplete and invalid historical snapshots are not invented", () => {
  for(const after of [null,{receivedAt:"2026-02-30",amount:null},{receivedAt:"wrong",amount:"200"}]) {
    const view=privateLessonHistoryEntry(item,{...entry,after});
    assert.equal(value(view,"Data do recebimento"),"—");
    assert.equal(value(view,"Valor recebido"),"—");
  }
});
test("original audit details and identifiers are never mutated", () => {
  const before=structuredClone(entry);
  privateLessonHistoryEntry(item,entry);
  assert.deepEqual(entry,before);
});
test("only known integration labels are translated", () => {
  assert.equal(integrationLabel("privateLesson"),"Aulas particulares");
  assert.equal(integrationLabel("privateLessonRefund"),"Devolução de aulas particulares");
  assert.equal(integrationLabel("other"),"other");
});
