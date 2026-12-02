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
