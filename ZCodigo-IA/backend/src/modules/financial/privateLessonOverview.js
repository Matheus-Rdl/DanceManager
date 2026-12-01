import { paymentSummary } from "../../models/privateLessonPaymentRules.js";

/* EN: Current outstanding amounts include completed packages with unpaid balances. Active students are unique across shared packages.
   PT: O saldo atual inclui pacotes concluídos com valores pendentes. Alunos ativos são únicos entre os pacotes compartilhados. */
export function summarizePrivateLessonPackages(packages) {
  const participants = new Set();
  let outstandingCents = 0;
  for (const pkg of packages) {
    if (!["active", "completed"].includes(pkg.status)) continue;
    outstandingCents += Math.round(paymentSummary(pkg).outstandingAmount * 100);
    if (pkg.status === "active") {
      for (const id of pkg.participantIds || []) participants.add(String(id).toLowerCase());
    }
  }
  return { outstandingAmount: outstandingCents / 100, activeStudentsCount: participants.size };
}

/* EN: Use a broad indexed UTC interval, then the exact local month in São Paulo.
   PT: Usa um intervalo UTC amplo indexável e depois o mês local exato de São Paulo. */
export function completedPrivateLessonPipeline(schoolId, from, after) {
  const day = 86400000;
  const start = new Date(Date.parse(`${from}-01T00:00:00.000Z`) - day).toISOString();
  const end = new Date(Date.parse(`${after}-01T00:00:00.000Z`) + day).toISOString();
  return [
    { $match: { schoolId, status: "completed", startsAt: { $gte: start, $lt: end } } },
    { $project: { month: { $dateToString: { format: "%Y-%m", date: { $toDate: "$startsAt" }, timezone: "America/Sao_Paulo" } } } },
    { $match: { month: { $gte: from, $lt: after } } },
    { $count: "total" }
  ];
}

/* EN: Operational indicators are school-wide, independent of the selected bank account.
   PT: Indicadores operacionais abrangem a escola, independentemente da conta financeira selecionada. */
export async function getPrivateLessonOverview({ packageModel, lessonModel, schoolId, from, after }) {
  const [packages, lessons] = await Promise.all([
    packageModel.find({ schoolId, status: { $in: ["active", "completed"] } })
      .select("status amount participantIds payments refunds -_id").lean(),
    lessonModel.aggregate(completedPrivateLessonPipeline(schoolId, from, after))
  ]);
  return { ...summarizePrivateLessonPackages(packages), completedLessonsCount: lessons[0]?.total || 0 };
}
