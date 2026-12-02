import { money, formatDate } from "../../financial/utils/financialPeriod.js";

export const integrationLabel = sourceType => ({ privateLesson: "Aulas particulares", privateLessonRefund: "Devolução de aulas particulares" })[sourceType] || sourceType;

/* Presentation only: keep the original audit entry and identifiers intact. */
export function privateLessonHistoryEntry(item, entry) {
  const refund = item?.sourceType === "privateLessonRefund";
  if ((!refund && item?.sourceType !== "privateLesson") || entry?.action !== "created") return null;
  const snapshot = entry.after;
  const date = snapshot?.[refund ? "paidAt" : "receivedAt"];
  const amount = snapshot?.amount;
  const validDate = typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
  return {
    title: refund ? "Devolução registrada" : "Recebimento registrado",
    details: refund ? "Devolução registrada pelo módulo de aulas particulares." : "Recebimento registrado pelo módulo de aulas particulares.",
    fields: [
      { label: refund ? "Data da devolução" : "Data do recebimento", value: validDate ? formatDate(date) : "—" },
      { label: refund ? "Valor devolvido" : "Valor recebido", value: typeof amount === "number" && Number.isFinite(amount) && amount > 0 ? money(amount) : "—" },
      { label: "Responsável", value: snapshot?.initiator?.name || "Não informado" }
    ]
  };
}
