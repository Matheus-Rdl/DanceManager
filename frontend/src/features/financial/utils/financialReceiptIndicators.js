import { shiftMonth } from "./financialPeriod.js";

/* EN: Compare adjacent, non-overlapping intervals of equal calendar-month length.
   PT: Compara intervalos consecutivos, sem sobreposição e com a mesma quantidade de meses. */
export function previousReceiptRange(from, to) {
  const [fromYear, fromMonth] = from.split("-").map(Number);
  const [toYear, toMonth] = to.split("-").map(Number);
  const months = (toYear - fromYear) * 12 + toMonth - fromMonth + 1;
  return { from: shiftMonth(from, -months), to: shiftMonth(to, -months) };
}

/* EN: Use the same receipt rules for both periods; count distinct paying students and exclude reversals from cash receipts.
   PT: Usa as mesmas regras nos dois períodos; conta alunos pagantes distintos e exclui estornos dos recebimentos. */
export function summarizeReceiptIndicators(receipts) {
  const students = new Set();
  let receivedCents = 0, reversedCents = 0, paymentsCount = 0, reversedCount = 0;
  for (const item of receipts) {
    const amount = Math.round((Number(item.amount) || 0) * 100);
    if (item.status === "reversed") {
      reversedCents += amount;
      reversedCount += 1;
    } else {
      receivedCents += amount;
      paymentsCount += 1;
      if (item.userId != null && String(item.userId) !== "") students.add(String(item.userId));
    }
  }
  return { receivedCents, reversedCents, paymentsCount, reversedCount, payingStudents: students.size };
}

/* EN: Distinguish unavailable data from a valid zero baseline; avoid infinite percentages.
   PT: Distingue dados indisponíveis de uma base válida igual a zero; evita percentuais infinitos. */
export function receiptChange(current, previous, description) {
  if (!Number.isFinite(current) || !Number.isFinite(previous)) return { label: "Comparação indisponível", direction: 0, neutral: true };
  if (previous === 0 && current !== 0) return { label: "Sem base anterior", direction: 0, neutral: true };
  const change = previous === 0 ? 0 : (current - previous) / Math.abs(previous) * 100;
  if (Math.abs(change) < 0.05) return { label: `0,0% vs. ${description}`, direction: 0, neutral: true };
  const formatted = Math.abs(change).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return { label: `${change > 0 ? "+" : "−"}${formatted}% vs. ${description}`, direction: Math.sign(change), neutral: false };
}
