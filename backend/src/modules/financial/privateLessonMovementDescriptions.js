import { participantFilter } from "../privateLessonPackages/privateLessonPackagesRules.js";
import { paymentId } from "../../models/privateLessonPaymentRules.js";

const receiptType = "privateLesson";
const refundType = "privateLessonRefund";
const sourceKey = (type, id) => `${type}:${id}`;
const validParticipant = id => typeof id === "string" && /^[a-f0-9]{24}$/.test(id);
const clean = value => typeof value === "string" ? value.trim() : "";

/* Resolve current participant names only for display. Never rewrite the ledger or infer names from descriptions. */
export async function withPrivateLessonDescriptions(rows, { schoolId, packageModel, userModel }) {
  const receiptIds = new Set(), refundIds = new Set();
  for (const row of rows) {
    if (!paymentId(row.sourceId)) continue;
    if (row.sourceType === receiptType) receiptIds.add(row.sourceId);
    if (row.sourceType === refundType) refundIds.add(row.sourceId);
  }
  const matches = [];
  if (receiptIds.size) matches.push({ "payments.id": { $in: [...receiptIds] } });
  if (refundIds.size) matches.push({ "refunds.id": { $in: [...refundIds] } });
  if (!matches.length) return rows;
  const packages = await packageModel.find({ schoolId, $or: matches })
    .select("schoolId name participantIds payments.id refunds.id").lean();
  const bySource = new Map();
  for (const pkg of packages) {
    if (pkg.schoolId !== schoolId) continue;
    for (const [type, records, ids] of [[receiptType, pkg.payments, receiptIds], [refundType, pkg.refunds, refundIds]]) {
      for (const record of records ?? []) {
        if (!ids.has(record.id)) continue;
        const key = sourceKey(type, record.id);
        // Ambiguous links are never assigned to a participant.
        bySource.set(key, bySource.has(key) ? null : pkg);
      }
    }
  }
  const participantIds = [...new Set([...bySource.values()].filter(Boolean)
    .flatMap(pkg => Array.isArray(pkg.participantIds) ? pkg.participantIds.filter(validParticipant) : []))];
  const users = participantIds.length ? await userModel.find(participantFilter(schoolId, participantIds))
    .setOptions({ strictQuery: false }).select("_id user_name").lean() : [];
  const names = new Map(users.map(user => [String(user._id).toLowerCase(), clean(user.user_name)]));
  return rows.map(row => {
    const pkg = bySource.get(sourceKey(row.sourceType, row.sourceId));
    if (!pkg || !Array.isArray(pkg.participantIds) || !pkg.participantIds.length) return row;
    const participants = pkg.participantIds.map(id => names.get(id) || "Participante não encontrado");
    const prefix = row.sourceType === refundType ? "Devolução de aulas particulares" : "Aulas particulares";
    return { ...row, description: `${prefix} — ${participants.join(" e ")} — ${clean(pkg.name) || "Pacote"}` };
  });
}
