import test from "node:test";
import assert from "node:assert/strict";
import { withPrivateLessonDescriptions } from "../../src/modules/financial/privateLessonMovementDescriptions.js";
import { buildFinancialMovements } from "../../src/modules/financial/financialMovements.js";
const a="aaaaaaaaaaaaaaaaaaaaaaaa", b="bbbbbbbbbbbbbbbbbbbbbbbb", p="11111111-1111-4111-8111-111111111111", r="22222222-2222-4222-8222-222222222222";
const receipt={id:p,sourceType:"privateLesson",sourceId:p,description:"Aulas particulares — 1 aula (61b5b6a4)",category:"Aulas particulares",initiator:null,status:"received",receivedAt:"2026-09-03",receivedAmount:200,accountId:"noh"};
const refund={id:r,sourceType:"privateLessonRefund",sourceId:r,description:"Devolução antiga",category:"Devoluções de aulas particulares",initiator:null,status:"paid",paidAt:"2026-11-30",paidAmount:50,accountId:"noh"};
const pkg={schoolId:"default",name:"1 aula",participantIds:[a,b],payments:[{id:p}],refunds:[{id:r}]};
function fixture(packages=[pkg],users=[{_id:a,user_name:"NATALIA"},{_id:b,user_name:"PEDRO"}],schoolId="default") {
  const calls=[];
  const model=(label,records)=>({find(query){calls.push({label,query});return {setOptions(options){assert.equal(options.strictQuery,false);return this},select(fields){calls.push({label,fields});return this},async lean(){return records}}}});
  const deps={schoolId,packageModel:model("packages",packages),userModel:model("users",users)};
  return {calls,run:rows=>withPrivateLessonDescriptions(rows,deps)};
}
test("existing receipt and refund show all participants without changing ledger fields or totals",async()=>{
  const {run,calls}=fixture();const original=[receipt,refund];const named=await run(original);
  assert.equal(named[0].description,"Aulas particulares — NATALIA e PEDRO — 1 aula");assert.equal(named[1].description,"Devolução de aulas particulares — NATALIA e PEDRO — 1 aula");
  for(let i=0;i<2;i++){assert.deepEqual({...named[i],description:original[i].description},original[i]);assert.equal(named[i].initiator,null)}
  const before=buildFinancialMovements({revenues:[receipt],expenses:[refund]}); const after=buildFinancialMovements({revenues:[named[0]],expenses:[named[1]]});assert.deepEqual(after.totals,before.totals);assert.deepEqual(after.totals,{received:200,paid:50,balance:150,count:2});assert.equal(calls.filter(c=>c.query).length,2);
  assert.equal(receipt.description,"Aulas particulares — 1 aula (61b5b6a4)");
});
test("manual rows and categories alone do not trigger lookup",async()=>{const {run,calls}=fixture();const manual={...receipt,sourceType:"manual"};const rows=[manual];assert.equal(await run(rows),rows);assert.equal(calls.length,0)});
test("lookups are school scoped, using exact receipt and refund links",async()=>{const {run,calls}=fixture([{...pkg,schoolId:"other"}],[],"other");await run([receipt,refund]);assert.deepEqual(calls[0].query,{schoolId:"other",$or:[{"payments.id":{$in:[p]}},{"refunds.id":{$in:[r]}}]});assert.deepEqual(calls[2].query,{schoolId:"other",_id:{$in:[a,b]}})});
test("missing or ambiguous package leaves original description intact",async()=>{for(const packages of [[],[pkg,{...pkg,name:"Other"}],[{...pkg,schoolId:"other"}]]){const {run}=fixture(packages);assert.deepEqual(await run([receipt]),[receipt])}});
test("unavailable participant is identified without inventing a name",async()=>{const {run,calls}=fixture([pkg],[{_id:a,user_name:"NATALIA"}]);const [row]=await run([receipt]);assert.equal(row.description,"Aulas particulares — NATALIA e Participante não encontrado — 1 aula");assert.deepEqual(calls[2].query.$or,[{schoolId:"default"},{schoolId:{$exists:false}}])});
test("same ID in different integration types resolves independently and manual is unchanged",async()=>{const {run}=fixture([{...pkg,participantIds:[a],refunds:[]},{...pkg,participantIds:[b],payments:[],refunds:[{id:p}]}]);const manual={...receipt,sourceType:"manual"};const rows=await run([receipt,{...refund,sourceId:p},manual]);assert.equal(rows[0].description,"Aulas particulares — NATALIA — 1 aula");assert.equal(rows[1].description,"Devolução de aulas particulares — PEDRO — 1 aula");assert.equal(rows[2],manual)});
