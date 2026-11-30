import { uuid } from "./privateLessonPaymentForm.js";
import { validInstant } from "./privateLessonSchedulingView.js";

/* EN: A missing or malformed profile must never fall back to the unfiltered school list.
   PT: Perfil ausente ou inválido nunca deve carregar a lista geral da escola. */
export const profileParticipantId = value => typeof value === "string" && /^[a-f0-9]{24}$/i.test(value) ? value.toLowerCase() : null;
export function resolveProfileParticipant(state) {
  return profileParticipantId(state?.userId || state?.studentId || state?.userData?._id || state?.userData?.id);
}
export function validateProfilePackages(rows, id) {
  const seen = new Set();
  const bad = () => { throw new Error("Resumo de aulas do aluno inválido."); };
  for (const row of rows) {
    if (!uuid(row?.id) || seen.has(row.id) || !Array.isArray(row.participantIds) || !row.participantIds.includes(id) || !["active","completed","cancelled"].includes(row.status)) bad();
    seen.add(row.id);
    const s = row.schedule;
    if (!s || !["lessonCount","completedCount","scheduledCount","absentCount","cancelledCount","remainingCount","availableToSchedule"].every(k => Number.isSafeInteger(s[k]) && s[k]>=0) || s.lessonCount!==row.lessonCount || s.lessonCount<1 || s.remainingCount!==s.lessonCount-s.completedCount || s.scheduledCount>s.remainingCount || s.availableToSchedule!==(row.status==="active"?s.remainingCount-s.scheduledCount:0) || !Array.isArray(s.upcoming) || s.upcoming.length>Math.min(5,s.scheduledCount) || (row.status!=="active" && s.upcoming.length)) bad();
    const lessonIds = new Set();
    for (const l of s.upcoming) {
      if (!uuid(l?.id) || lessonIds.has(l.id) || l.packageId!==row.id || l.status!=="scheduled" || !validInstant(l.startsAt) || !validInstant(l.endsAt) || l.startsAt>=l.endsAt) bad();
      lessonIds.add(l.id);
    }
  }
  return rows;
}
/* EN: Shared purchases contribute once to this profile; cancelled credits are never available.
   PT: Pacotes compartilhados contam uma vez neste perfil; créditos cancelados não ficam disponíveis. */
export function summarizeProfilePackages(rows) {
  const total = { completed:0, scheduled:0, remaining:0, available:0, upcoming:[] };
  for (const row of rows) {
    const s = row.schedule;
    total.completed += s.completedCount;
    if (row.status!=="active") continue;
    total.scheduled += s.scheduledCount;
    total.remaining += s.remainingCount;
    total.available += s.availableToSchedule;
    total.upcoming.push(...s.upcoming.map(l=>({...l, packageName:row.name})));
  }
  total.upcoming = total.upcoming.sort((a,b)=>a.startsAt.localeCompare(b.startsAt)||a.id.localeCompare(b.id)).slice(0,5);
  return total;
}
