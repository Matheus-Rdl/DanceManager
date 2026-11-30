import test from "node:test";
import assert from "node:assert/strict";
import { detailFinancial, detailProgress, receiptDescription, nextDetailView, detailPanelLocks } from "../../src/features/privateLessons/privateLessonDetailsView.js";
const pkg={id:"p",amount:760,lessonCount:4,status:"active"};
const financial={contractedAmount:760,paidAmount:500,outstandingAmount:260,paymentStatus:"partial",paymentCount:2};
const schedule={packageId:"p",packageStatus:"active",lessonCount:4,completedCount:1};
test("compact details preserve net receipts, outstanding and payment status",()=>{
  assert.deepEqual(detailFinancial(pkg,financial),{received:500,outstanding:260,status:"Parcial",count:2,refundCount:0,refundAmount:0});
  assert.match(receiptDescription(pkg,financial),/2 pagamento\(s\).*Parcial/);
});
test("cancelled package retains net receipts and never displays waived amount as collectible",()=>{
  const cancelled={...pkg,status:"cancelled"};
  const refunded={...financial,paidAmount:300,outstandingAmount:460,refundCount:1,refundedAmount:200};
  assert.equal(detailFinancial(cancelled,refunded).outstanding,0);
  assert.equal(detailFinancial(cancelled,refunded).received,300);
  assert.match(receiptDescription(cancelled,refunded),/Encerrado.*1 devolução/);
});
test("unknown and inconsistent financial summaries are not shown as zero",()=>{
  assert.equal(detailFinancial(pkg,null),null);
  assert.equal(detailFinancial(pkg,{...financial,contractedAmount:800,outstandingAmount:300}),null);
  assert.equal(detailFinancial(pkg,{...financial,outstandingAmount:0}),null);
  assert.match(receiptDescription(pkg,null),/indisponível/);
});
test("progress is tied to confirmed package and retains completed lessons on cancellation",()=>{
  assert.deepEqual(detailProgress(pkg,schedule),{completed:1,total:4,percent:25});
  assert.equal(detailProgress({...pkg,status:"cancelled"},{...schedule,packageStatus:"cancelled"}).percent,25);
  for(const invalid of [null,{...schedule,packageId:"other"},{...schedule,lessonCount:5},{...schedule,completedCount:5},{...schedule,completedCount:1.5},{...schedule,packageStatus:"completed"}])assert.equal(detailProgress(pkg,invalid),null);
});

test("detail navigation switches between exclusive screens and returns to summary",()=>{
  assert.equal(nextDetailView("details","schedule"),"schedule");
  assert.equal(nextDetailView("schedule","details"),"details");
  assert.equal(nextDetailView("details","payments"),"payments");
  assert.equal(nextDetailView("payments","details"),"details");
  assert.equal(nextDetailView("details","invalid"),"details");
});
test("navigation is blocked during writes and unresolved cancellation",()=>{
  assert.equal(nextDetailView("schedule","details",{busy:true}),"schedule");
  assert.equal(nextDetailView("details","payments",{cancelPending:true}),"details");
  assert.equal(nextDetailView("details","schedule",{cancelPending:true}),"details");
});
test("pending receipts or agenda block other writes but allow their own recovery",()=>{
  assert.deepEqual(detailPanelLocks({paymentPending:true}),{schedule:true,payments:false,cancellation:true});
  assert.deepEqual(detailPanelLocks({schedulePending:true}),{schedule:false,payments:true,cancellation:true});
  assert.deepEqual(detailPanelLocks({scheduleBusy:true}),{schedule:false,payments:true,cancellation:true});
  assert.deepEqual(detailPanelLocks({paymentBusy:true}),{schedule:true,payments:false,cancellation:true});
  assert.deepEqual(detailPanelLocks({cancelPending:true}),{schedule:true,payments:true,cancellation:false});
});
test("two pre-existing pending operations remain recoverable without allowing cancellation",()=>{
  assert.deepEqual(detailPanelLocks({schedulePending:true,paymentPending:true}),{schedule:false,payments:false,cancellation:true});
  assert.deepEqual(detailPanelLocks(),{schedule:false,payments:false,cancellation:false});
});
