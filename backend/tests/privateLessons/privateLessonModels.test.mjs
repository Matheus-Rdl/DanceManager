import test from "node:test";
import assert from "node:assert/strict";
import PrivateLessonPlan from "../../src/models/PrivateLessonPlan.js";
import PrivateLessonPackage from "../../src/models/PrivateLessonPackage.js";
import PrivateLessonCalendarLock from "../../src/models/PrivateLessonCalendarLock.js";
import PrivateLesson from "../../src/models/PrivateLesson.js";
import Revenue from "../../src/models/Revenue.js";
import Expense from "../../src/models/Expense.js";
import { refundExpenseFields } from "../../src/modules/privateLessonPayments/privateLessonRefundIntegration.js";
import { privateLessonRevenueFields } from "../../src/modules/privateLessonPayments/privateLessonRevenueIntegration.js";

const now = "2026-11-26T15:00:00.000Z";
const base = { id: "test-id", schoolId: "default", createdAt: now, updatedAt: now };
const participants = ["507f1f77bcf86cd799439011", "507f1f77bcf86cd799439012", "507f1f77bcf86cd799439013"];
const plan = { ...base, name: "4 aulas", nameKey: "4-aulas", lessonCount: 4, amount: 760 };
const pkg = { ...base, planId: "plan-id", name: "4 aulas", participantIds: participants, lessonCount: 4, amount: 760, contractedOn: "2026-11-26" };
const lesson = { ...base, packageId: "package-id", startsAt: "2026-12-01T17:00:00.000Z", endsAt: "2026-12-01T18:00:00.000Z" };
const error = async (Model, data, field) => assert.rejects(new Model(data).validate(), err => Boolean(err.errors?.[field]), `Expected validation error: ${field}`);

test("plan validates, has correct collection and school/name unique index", async () => {
  const doc = new PrivateLessonPlan(plan);
  await doc.validate();
  assert.equal(doc.active, true);
  assert.equal(PrivateLessonPlan.collection.name, "privateLessonPlans");
  assert.ok(PrivateLessonPlan.schema.indexes().some(([key, opts]) => key.schoolId === 1 && key.nameKey === 1 && opts.unique));
  await error(PrivateLessonPlan, { ...plan, lessonCount: 2.5 }, "lessonCount");
  await error(PrivateLessonPlan, { ...plan, amount: 1.001 }, "amount");
});
test("package shares one purchase with any number of distinct users", async () => {
  const doc = new PrivateLessonPackage(pkg);
  await doc.validate();
  assert.equal(doc.status, "active");
  assert.equal(doc.participantIds.length, 3);
  assert.equal(PrivateLessonPackage.collection.name, "privateLessonPackages");
  await new PrivateLessonPackage({ ...pkg, planId: null, lessonCount: 6, amount: 1000 }).validate();
  await error(PrivateLessonPackage, { ...pkg, participantIds: [] }, "participantIds");
  await error(PrivateLessonPackage, { ...pkg, participantIds: [participants[0], participants[0].toUpperCase()] }, "participantIds");
  await error(PrivateLessonPackage, { ...pkg, participantIds: ["000052"] }, "participantIds");
  await error(PrivateLessonPackage, { ...pkg, contractedOn: "2026-02-30" }, "contractedOn");
  await error(PrivateLessonPackage, { ...pkg, status: "paid" }, "status");
  assert.equal(PrivateLessonPackage.schema.path("dueDate"), undefined);
  assert.equal(PrivateLessonPackage.schema.path("expiresAt"), undefined);
});
test("lesson validates its interval and supports reschedulable absences", async () => {
  const doc = new PrivateLesson(lesson);
  await doc.validate();
  assert.equal(doc.status, "scheduled");
  assert.equal(PrivateLesson.collection.name, "privateLessons");
  for (const status of ["completed", "absent", "cancelled"]) await new PrivateLesson({ ...lesson, status }).validate();
  await error(PrivateLesson, { ...lesson, endsAt: lesson.startsAt }, "endsAt");
  await error(PrivateLesson, { ...lesson, startsAt: "2026-12-01 14:00" }, "startsAt");
  await error(PrivateLesson, { ...lesson, status: "paid" }, "status");
  assert.equal(PrivateLesson.schema.path("teacherId"), undefined);
});

test("embedded receipt validates and existing packages default to no payments", async () => {
  const receipt = { id: "00000000-0000-4000-8000-000000000001", requestId: "00000000-0000-4000-8000-000000000002",
    accountId: "00000000-0000-4000-8000-000000000003", amount: 300, receivedAt: "2026-11-26", method: "Pix", createdAt: now };
  assert.equal(new PrivateLessonPackage(pkg).payments.length, 0);
  await new PrivateLessonPackage({ ...pkg, payments: [receipt] }).validate();
  for (const invalid of [{ amount: -1 }, { amount: 0.001 }, { accountId: "bad" }, { receivedAt: "2026-02-30" }]) {
    await assert.rejects(new PrivateLessonPackage({ ...pkg, payments: [{ ...receipt, ...invalid }] }).validate(), { name: "ValidationError" });
  }
});

test("integrated revenue validates against the existing schema and unique source index", async () => {
  const receipt = { id: "00000000-0000-4000-8000-000000000001", amount: 300,
    accountId: "00000000-0000-4000-8000-000000000003", receivedAt: "2026-11-26", method: "Pix", notes: "", createdAt: now };
  const fields = privateLessonRevenueFields("default", pkg.id, receipt, pkg.name);
  await new Revenue(fields).validate();
  assert.ok(Revenue.schema.indexes().some(([key, opts]) => key.schoolId === 1 && key.sourceType === 1 && key.sourceId === 1 && opts.unique));
});

/* EN: Schema validation only, no connection to MongoDB.
   PT: Validação de schema apenas, sem conexão ao MongoDB. */
test("recurring metadata and school calendar lock schema", async () => {
  const recurring = { ...lesson, seriesId: "series-id", seriesIndex: 1, seriesCount: 4 };
  await new PrivateLesson(recurring).validate();
  await error(PrivateLesson, { ...recurring, seriesCount: 101 }, "seriesCount");
  await error(PrivateLesson, { ...recurring, seriesIndex: 0.5 }, "seriesIndex");
  assert.equal(PrivateLessonCalendarLock.collection.name, "privateLessonCalendarLocks");
  await new PrivateLessonCalendarLock({ _id: "default", version: 1 }).validate();
});

/* EN: Old records remain valid; new history fields are optional and validated.
   PT: Registros antigos continuam válidos; novos campos de histórico são opcionais e validados. */
test("replacement history validates without requiring migration", async () => {
  await new PrivateLesson(lesson).validate();
  await new PrivateLesson({ ...lesson, rescheduledFromId: "00000000-0000-4000-8000-000000000001", statusChangedAt: now }).validate();
  await error(PrivateLesson, { ...lesson, rescheduledFromId: "bad" }, "rescheduledFromId");
  await error(PrivateLesson, { ...lesson, statusChangedAt: "bad" }, "statusChangedAt");
});

/* EN: Existing packages do not require cancellation metadata.
   PT: Pacotes existentes não exigem metadados de cancelamento. */
test("package cancellation audit fields validate",async () =>{
  await new PrivateLessonPackage({...pkg,status:"cancelled",cancelledAt:now,cancellationReason:"Solicitação",cancellationRequestId:"00000000-0000-4000-8000-000000000099"}).validate();
  await error(PrivateLessonPackage,{...pkg,cancelledAt:"bad"},"cancelledAt");
  await error(PrivateLessonPackage,{...pkg,cancellationRequestId:"bad"},"cancellationRequestId");
});

/* EN: Validate the refund subdocument and actual integrated expense without a database.
   PT: Valida a devolução e a despesa integrada sem acessar o banco. */
test("refund and its integrated expense validate against schemas", async () => {
  const receipt = { id: "00000000-0000-4000-8000-000000000001", requestId: "00000000-0000-4000-8000-000000000002", accountId: "00000000-0000-4000-8000-000000000003", amount: 300, receivedAt: "2026-11-26", method: "Pix", notes: "", createdAt: now };
  const refund = { id: "00000000-0000-4000-8000-000000000004", requestId: "00000000-0000-4000-8000-000000000004", paymentId: receipt.id, accountId: receipt.accountId, amount: 100, refundedAt: "2026-11-26", method: "Pix", reason: "Cancelamento", createdAt: now };
  const cancelled = { ...pkg, status: "cancelled", payments: [receipt], refunds: [refund] };
  await new PrivateLessonPackage(cancelled).validate();
  await new Expense(refundExpenseFields("default", cancelled, refund)).validate();
  await assert.rejects(new PrivateLessonPackage({ ...cancelled, refunds: [{ ...refund, amount: -1 }] }).validate(), { name: "ValidationError" });
  await assert.rejects(new PrivateLessonPackage({ ...cancelled, refunds: [{ ...refund, paymentId: "invalid" }] }).validate(), { name: "ValidationError" });
});
