import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import DataAccess from "../../src/modules/privateLessonPackages/privateLessonPackagesDataAccess.js";
import { packageListFilters } from "../../src/modules/privateLessonPackages/privateLessonPackagesRules.js";

const a="507f1f77bcf86cd799439011", b="507f1f77bcf86cd799439012", c="507f1f77bcf86cd799439013";
const first=randomUUID(), second=randomUUID(), foreign=randomUUID();
const now="2026-11-26T12:00:00.000Z";
const pkg=(id,participantIds,schoolId="default",status="active")=>({id,participantIds,schoolId,status,amount:760,lessonCount:10});
const lesson=(packageId,status,day,schoolId="default")=>({id:randomUUID(),packageId,status,schoolId,startsAt:`2026-12-${day}T17:00:00.000Z`,endsAt:`2026-12-${day}T18:00:00.000Z`,notes:"private"});
function fixture() {
  const packages=[pkg(first,[a,b]),pkg(second,[a]),pkg(foreign,[a,c],"other")];
  const lessons=[lesson(first,"completed","01"),lesson(first,"absent","02"),lesson(first,"cancelled","03"),...Array.from({length:6},(_,i)=>lesson(first,"scheduled",String(i+10))),lesson(second,"scheduled","04"),lesson(foreign,"scheduled","02","other")];
  const calls={lessons:0,packages:0,users:0};
  const api=new DataAccess({resolveSchoolId:()=>"default",clock:()=>now,
    model:{find(q){calls.packages++;return {sort(){return this;},async lean(){return packages.filter(p=>p.schoolId===q.schoolId&&(!q.participantIds||p.participantIds.includes(q.participantIds)));}};}},
    userModel:{find(){calls.users++;return {setOptions(){return this;},select(){return this;},async lean(){return [];}};}},
    lessonModel:{find(q){calls.lessons++;assert.equal(q.schoolId,"default");return {select(fields){assert.equal(fields,"-_id id packageId status startsAt endsAt");return this;},sort(){return this;},async lean(){return lessons.filter(l=>l.schoolId===q.schoolId&&q.packageId.$in.includes(l.packageId)).map(({id,packageId,status,startsAt,endsAt})=>({id,packageId,status,startsAt,endsAt})).sort((x,y)=>x.startsAt.localeCompare(y.startsAt));}};}}
  });return {api,packages,lessons,calls};
}
test("profile summary only accepts an explicit scalar flag with a participant",()=>{
  assert.deepEqual(packageListFilters({participantId:a,includeSchedule:"true"}),{participantIds:a});
  for(const q of [{includeSchedule:"true"},{participantId:a,includeSchedule:true},{participantId:a,includeSchedule:"false"},{participantId:a,includeSchedule:{$ne:null}}])assert.throws(()=>packageListFilters(q),{statusCode:400});
});
test("one batched lesson read, correct credit counts, capped upcoming and school scope",async()=>{
  const {api,calls}=fixture();const rows=await api.list({participantId:a,includeSchedule:"true"});
  assert.equal(rows.length,2);assert.equal(calls.lessons,1);assert.equal(calls.users,1);
  const s=rows[0].schedule;assert.equal(s.completedCount,1);assert.equal(s.scheduledCount,6);assert.equal(s.availableToSchedule,3);assert.equal(s.remainingCount,9);assert.equal(s.upcoming.length,5);assert.equal(s.upcoming[0].startsAt,"2026-12-10T17:00:00.000Z");assert.equal(Object.hasOwn(s.upcoming[0],"notes"),false);
});
test("shared package has identical schedule in both profiles without new documents",async()=>{
  const {api,packages,lessons}=fixture();const before=structuredClone({packages,lessons});
  const x=await api.list({participantId:a,includeSchedule:"true"}),y=await api.list({participantId:b,includeSchedule:"true"});
  assert.equal(y.length,1);assert.equal(y[0].id,x[0].id);assert.deepEqual(y[0].schedule,x[0].schedule);assert.deepEqual({packages,lessons},before);
});
test("general list and empty participant avoid the extra lesson query",async()=>{
  const {api,calls}=fixture();assert.equal(Object.hasOwn((await api.list())[0],"schedule"),false);assert.deepEqual(await api.list({participantId:c,includeSchedule:"true"}),[]);assert.equal(calls.lessons,0);
});
test("cancelled package retains completed lessons but has no available credits or upcoming",async()=>{
  const {api,packages,lessons}=fixture();packages[0].status="cancelled";lessons.filter(l=>l.packageId===first&&l.status==="scheduled").forEach(l=>l.status="cancelled");const s=(await api.list({participantId:b,includeSchedule:"true"}))[0].schedule;assert.equal(s.completedCount,1);assert.equal(s.availableToSchedule,0);assert.deepEqual(s.upcoming,[]);
});
test("invalid stored interval fails instead of displaying a misleading schedule",async()=>{
  const {api,lessons}=fixture();lessons[0].endsAt=lessons[0].startsAt;await assert.rejects(api.list({participantId:b,includeSchedule:"true"}),{statusCode:409});
});
