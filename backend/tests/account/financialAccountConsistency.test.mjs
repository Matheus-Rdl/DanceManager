import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateFinancialAccountBalances as balances } from '../../src/modules/financialAccounts/financialAccountsBalanceRules.js';
import { buildFinancialMovements as movements } from '../../src/modules/financial/financialMovements.js';
import { validateFinancialAccountIds, accountMatchForSchool } from '../../src/modules/financial/financialAccountFilterRules.js';
import { assertTransferAfterOpening } from '../../src/modules/financialTransfers/financialTransfersRules.js';
import { validatePaymentChange, paymentSnapshot } from '../../src/modules/payments/paymentRules.js';
import { getFinancialMovementExportRows, filterFinancialMovementRows, movementAccountNames, movementAccountSummary } from '../../../frontend/src/services/reports/financial/financialMovementRows.js';

/* EN: Independent fixtures; no database writes or real account identifiers.
   PT: Dados fictícios independentes; sem gravações no banco ou identificadores reais. */
const noh = '11111111-1111-4111-8111-111111111111';
const infinite = '22222222-2222-4222-8222-222222222222';
const accounts = [
  {id:noh,name:'Noh',active:true,isDefault:true,balanceDate:'2026-06-30',initialBalance:1000},
  {id:infinite,name:'InfinitePay',active:true,isDefault:false,balanceDate:'2026-06-30',initialBalance:200}
];
const day = '2026-07-10';
const payment = {id:'p1',monthlyFeeId:'fee1',userId:'u1',status:'confirmed',accountId:noh,amount:100,paidAt:day,method:'Pix'};
const second = {...payment,id:'p2',accountId:infinite,amount:200,method:'Cartão'};
const revenue = {id:'r1',status:'received',accountId:infinite,receivedAmount:350,receivedAt:day,method:'Pix'};
const expense = {id:'e1',status:'paid',accountId:infinite,paidAmount:200,paidAt:day,method:'Pix'};
const transfer = {id:'t1',status:'completed',fromAccountId:noh,toAccountId:infinite,amount:80,transferredAt:'2026-07-10T12:00:00.000Z'};
const fixture = () => ({accounts,payments:[payment,second],revenues:[revenue],expenses:[expense]});
const values = (records, asOf=day) => balances(records,asOf).accounts.map(a=>a.balance);
test('partial payments and settlements belong to their actual account',()=>{
  assert.deepEqual(values(fixture()),[1100,550]);
  assert.equal(balances(fixture(),day).totalBalance,1650);
});
test('moving a payment changes only allocation, not consolidated balance',()=>{
  const data=fixture(); data.payments=[{...payment,accountId:infinite},second];
  assert.deepEqual(values(data),[1000,650]); assert.equal(balances(data,day).totalBalance,1650);
});
test('correcting revenue or expense account preserves consolidated balance',()=>{
  const data=fixture(); data.revenues=[{...revenue,accountId:noh}]; data.expenses=[{...expense,accountId:noh}];
  assert.deepEqual(values(data),[1250,400]); assert.equal(balances(data,day).totalBalance,1650);
});
test('administrative reversal removes only the reversed receipt',()=>{
  const data=fixture(); data.payments=[{...payment,status:'reversed'},second];
  assert.deepEqual(values(data),[1000,550]); assert.equal(movements(data).totals.received,550);
});
test('pending and cancelled records do not affect balances or movements',()=>{
  const data=fixture(); data.revenues.push({...revenue,id:'pending',status:'pending'}); data.expenses.push({...expense,id:'cancelled',status:'cancelled'});
  assert.deepEqual(values(data),[1100,550]); assert.equal(movements(data).totals.paid,200);
});
test('transfer reallocates cash, and reversal restores it on reversal date',()=>{
  const data={...fixture(),transfers:[transfer]}; assert.deepEqual(values(data),[1020,630]);
  assert.equal(balances(data,day).totalBalance,1650);
  data.transfers=[{...transfer,status:'reversed',reversedAt:'2026-07-11T12:00:00.000Z'}];
  assert.deepEqual(values(data),[1020,630]); assert.deepEqual(values(data,'2026-07-11'),[1100,550]);
  assert.equal(movements(data).totals.balance,450);
});
test('opening date is inclusive in opening balance; future records are excluded',()=>{
  const data=fixture(); data.payments.push({...payment,id:'old',paidAt:'2026-06-30'}, {...payment,id:'future',paidAt:'2026-07-11'});
  assert.deepEqual(values(data),[1100,550]);
});
test('multi-account filtering does not duplicate mixed-account installments',()=>{
  const both=movements(fixture(),{}, {accountId:{$in:[noh,infinite,noh]}});
  const one=movements(fixture(),{}, {accountId:infinite});
  assert.equal(both.totals.received,650); assert.equal(one.totals.received,550);
  const fee=both.rows.find(r=>r.origin==='monthlyFee'); assert.equal(fee.amount,300); assert.equal(fee.details.length,2);
  assert.equal(one.rows.find(r=>r.origin==='monthlyFee').amount,200);
});
test('statement and Excel resolve each installment account after method filtering',()=>{
  const rows=movements(fixture()).rows; const fee=rows.find(r=>r.origin==='monthlyFee'); const names=movementAccountNames(accounts);
  assert.equal(movementAccountSummary(fee,names),'Noh · InfinitePay');
  const filtered=filterFinancialMovementRows([fee],{method:'Cartão'});
  assert.equal(movementAccountSummary(filtered[0],names),'InfinitePay');
  const exported=getFinancialMovementExportRows(filtered,{accounts});
  assert.equal(exported.length,1); assert.equal(exported[0].amount,200); assert.equal(exported[0].accountName,'InfinitePay');
});
test('unassigned and unknown accounts are not silently labelled as Noh',()=>{
  const names=movementAccountNames(accounts);
  assert.equal(movementAccountSummary({accountId:null},names),'Não identificada');
  assert.equal(movementAccountSummary({accountId:'missing'},names),'Conta não localizada');
});
test('payment correction preserves explicit account in validation and audit snapshot',()=>{
  const input={amount:100,paidAt:day,method:'Pix',reason:'Corrigir conta financeira',accountId:infinite};
  assert.equal(validatePaymentChange(input,{edit:true}).accountId,infinite);
  assert.equal(paymentSnapshot(payment).accountId,noh);
  assert.equal(paymentSnapshot({...payment,accountId:infinite}).accountId,infinite);
  const {accountId,...rest}=input; assert.equal(Object.hasOwn(validatePaymentChange(rest,{edit:true}),'accountId'),false);
});
test('account filter rejects invalid and out-of-school IDs and deduplicates',async()=>{
  assert.deepEqual(validateFinancialAccountIds(`${noh},${infinite},${noh}`),[noh,infinite]);
  assert.throws(()=>validateFinancialAccountIds(`${noh},`));
  const model={find:()=>({select:()=>({lean:async()=>[{id:noh}]})})};
  await assert.rejects(accountMatchForSchool(`${noh},${infinite}`,{accountModel:model,getSchoolId:()=> 'default'}),e=>e.statusCode===404);
});

test('transfer and reversal must occur after both opening dates',()=>{
  for (const account of accounts) {
    assert.doesNotThrow(()=>assertTransferAfterOpening(account,day));
    assert.throws(()=>assertTransferAfterOpening(account,'2026-06-30'),e=>e.statusCode===409);
    assert.throws(()=>assertTransferAfterOpening(account,'2026-06-29'),e=>e.statusCode===409);
  }
});
