import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { resolveProfileParticipant, validateProfilePackages, summarizeProfilePackages } from "../../src/features/privateLessons/privateLessonProfileView.js";
import { createPrivateLessonPackagesService } from "../../src/services/privateLessonPackagesServices.js";
import { buildPurchasePayload, emptyPurchase } from "../../src/features/privateLessons/privateLessonPurchaseForm.js";
const a="507f1f77bcf86cd799439011", b="507f1f77bcf86cd799439012";
const id=randomUUID();
const upcoming={id:randomUUID(),packageId:id,status:"scheduled",startsAt:"2026-12-01T17:00:00.000Z",endsAt:"2026-12-01T18:00:00.000Z"};
const row={id,participantIds:[a,b],name:"4 aulas",status:"active",lessonCount:4,schedule:{lessonCount:4,completedCount:1,scheduledCount:1,absentCount:1,cancelledCount:0,remainingCount:3,availableToSchedule:2,upcoming:[upcoming]}};
const response=body=>({ok:true,status:200,json:async()=>({success:true,body})});
test("profile resolves student ID from existing navigation state and rejects missing IDs",()=>{
  assert.equal(resolveProfileParticipant({userId:a.toUpperCase()}),a);assert.equal(resolveProfileParticipant({studentId:b}),b);assert.equal(resolveProfileParticipant({userData:{_id:a}}),a);assert.equal(resolveProfileParticipant(null),null);assert.equal(resolveProfileParticipant({userId:"wrong"}),null);
});
test("profile service scopes read to participant and includes the schedule",async()=>{
  const signal=new AbortController().signal;const service=createPrivateLessonPackagesService({base:"/api",fetcher:async(url,opts)=>{assert.equal(url,`/api/private-lesson-packages?participantId=${a}&includeSchedule=true`);assert.deepEqual(opts,{method:"GET",signal});return response([row]);}});assert.deepEqual(await service.list({participantId:a,signal}),[row]);
});
test("invalid profile never falls back to global request",async()=>{
  const service=createPrivateLessonPackagesService({fetcher:()=>assert.fail("unexpected request")});for(const participantId of [null,"","invalid"])await assert.rejects(service.list({participantId}),/Identificador/);
});
test("rejects foreign, duplicate or inconsistent packages and lesson links",()=>{
  for(const rows of [[{...row,participantIds:[b]}],[row,row],[{...row,schedule:undefined}],[{...row,schedule:{...row.schedule,availableToSchedule:4}}],[{...row,schedule:{...row.schedule,upcoming:[{...upcoming,packageId:randomUUID()}]}}]])assert.throws(()=>validateProfilePackages(rows,a),/inválido/);
});
test("both participants have one shared package and the same lesson totals",()=>{
  const x=summarizeProfilePackages(validateProfilePackages([row],a));const y=summarizeProfilePackages(validateProfilePackages([row],b));assert.deepEqual(x,y);assert.equal(x.completed,1);assert.equal(x.remaining,3);assert.equal(x.available,2);assert.equal(x.scheduled,1);
});
test("cancelled credits excluded, historical completion retained",()=>{
  const cancelled={...row,id:randomUUID(),status:"cancelled",schedule:{...row.schedule,scheduledCount:0,availableToSchedule:0,upcoming:[]}};const result=summarizeProfilePackages(validateProfilePackages([row,cancelled],a));assert.equal(result.completed,2);assert.equal(result.remaining,3);assert.equal(result.available,2);assert.equal(result.upcoming.length,1);
});
test("next five lessons are sorted across packages",()=>{
  const rows=Array.from({length:6},(_,i)=>{const pkgId=randomUUID();return {...row,id:pkgId,schedule:{...row.schedule,upcoming:[{...upcoming,id:randomUUID(),packageId:pkgId,startsAt:`2026-12-0${6-i}T17:00:00.000Z`,endsAt:`2026-12-0${6-i}T18:00:00.000Z`}]}};});const result=summarizeProfilePackages(validateProfilePackages(rows,a));assert.equal(result.upcoming.length,5);assert.equal(result.upcoming[0].startsAt,"2026-12-01T17:00:00.000Z");assert.equal(result.upcoming.at(-1).startsAt,"2026-12-05T17:00:00.000Z");
});
test("purchase from profile requires current student while allowing other participants",()=>{
  const planId=randomUUID();const plans=[{id:planId,active:true}], users=[{id:a},{id:b}];const form={...emptyPurchase(),planId,participantIds:[a,b]};assert.deepEqual(buildPurchasePayload(form,plans,users,a).participantIds,[a,b]);assert.throws(()=>buildPurchasePayload({...form,participantIds:[b]},plans,users,a),/deste perfil/);assert.deepEqual(buildPurchasePayload({...form,participantIds:[b]},plans,users).participantIds,[b]);
});
