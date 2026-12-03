import { periodRange } from "./financialPeriod.js";
import { previousReceiptRange, receiptChange } from "./financialReceiptIndicators.js";

/* EN: Planned and outstanding amounts use the due-date competence, not cash settlement dates.
   PT: Valores previstos e pendentes usam a competência do vencimento, não a data de liquidação. */
export function summarizeFinancialLaunches(items = []) {
  let expectedCents = 0, pendingCents = 0, overdueCents = 0;
  let expectedCount = 0, pendingCount = 0, overdueCount = 0;
  for (const item of items) {
    if (!['received', 'paid', 'pending'].includes(item.status)) continue;
    const amount = Number(item.amount);
    if (!Number.isFinite(amount) || amount < 0) continue;
    const cents = Math.round(amount * 100);
    expectedCents += cents; expectedCount++;
    if (item.status !== 'pending') continue;
    pendingCents += cents; pendingCount++;
    if (item.displayStatus === 'overdue') { overdueCents += cents; overdueCount++; }
  }
  return { expected: expectedCents / 100, pending: pendingCents / 100, overdue: overdueCents / 100,
    expectedCount, pendingCount, overdueCount };
}

/* EN: Use the same adjacent comparison interval as the monthly-fee receipts view.
   PT: Usa o mesmo intervalo anterior consecutivo da tela de recebimentos de mensalidades. */
export function previousLaunchPeriod(period) {
  const { from, to } = periodRange(period);
  const previous = previousReceiptRange(from, to);
  return { mode: period.mode, reference: previous.to, year: previous.to.slice(0, 4) };
}

export function launchComparison(current, previous, mode, { loading = false, neutral = false } = {}) {
  if (!Number.isFinite(current)) return undefined;
  if (loading) return { label: "Carregando comparação...", direction: 0, neutral: true };
  const description = mode === "month" ? "mês anterior" : mode === "year" ? "ano anterior" : "período anterior";
  const result = receiptChange(current, previous, description);
  return neutral ? { ...result, neutral: true } : result;
}

/* EN: Missing count means an older API, not zero settlements.
   PT: Contagem ausente indica API antiga, não zero liquidações. */
export function cashLaunchMetrics(totals, kind) {
  const key = kind === "expense" ? "expensesPaid" : "otherRevenuesReceived";
  const amount = totals?.[key], count = totals?.[`${key}Count`];
  return { amount: Number.isFinite(amount) ? amount : undefined, count: Number.isSafeInteger(count) && count >= 0 ? count : undefined };
}

/* EN: Filter settled rows by their actual account; keep non-settled records available for management.
   PT: Filtra lançamentos liquidados pela conta efetiva; mantém os demais registros disponíveis para gestão. */
export function filterFinancialLaunchAccounts(items = [], accountId = "", kind) {
  if (!accountId) return items;
  const selected = new Set(accountId.split(",").filter(Boolean));
  const settledStatus = kind === "expense" ? "paid" : "received";
  return items.filter(item => item.status !== settledStatus || (item.accountId != null && selected.has(String(item.accountId))));
}
