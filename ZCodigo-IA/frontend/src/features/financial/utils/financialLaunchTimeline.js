import { timelineBucketKey, timelineCalendar } from "./financialTimeline.js";

/* EN: Group daily cash aggregates in cents, retaining transaction counts and category totals.
   PT: Agrupa o caixa diário em centavos, preservando contagens de transações e totais por categoria. */
export function buildLaunchBars(rows, period, grouping) {
  const { start, endExclusive, buckets } = timelineCalendar(period, grouping);
  const sums = new Map();
  for (const row of Array.isArray(rows) ? rows : []) {
    const date = row.date;
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date < start || date >= endExclusive) continue;
    const cents = Math.round(Number(row.amount) * 100);
    const count = Number(row.count);
    if (!Number.isFinite(cents) || cents <= 0 || !Number.isInteger(count) || count < 0) continue;
    const key = timelineBucketKey(date, grouping);
    const bucket = sums.get(key) || { amountCents: 0, paymentsCount: 0, categories: new Map() };
    const category = String(row.category || "Outros").trim() || "Outros";
    bucket.amountCents += cents;
    bucket.paymentsCount += count;
    bucket.categories.set(category, (bucket.categories.get(category) || 0) + cents);
    sums.set(key, bucket);
  }
  return buckets.map(item => {
    const bucket = sums.get(item.key);
    const amountCents = bucket?.amountCents || 0;
    const mainCategory = bucket ? [...bucket.categories].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "pt-BR"))[0]?.[0] : null;
    return { ...item, amountCents, amount: amountCents / 100, paymentsCount: bucket?.paymentsCount || 0, mainCategory: mainCategory || "—" };
  });
}

/* EN: Missing or inconsistent aggregates must not be presented as zero cash.
   PT: Agregados ausentes ou inconsistentes não devem ser exibidos como caixa zerado. */
export function launchTimelineAvailable(rows, period, amount, count) {
  if (!Array.isArray(rows) || !Number.isFinite(amount) || !Number.isInteger(count) || count < 0) return false;
  const bars = buildLaunchBars(rows, period, "month");
  return bars.reduce((sum, bar) => sum + bar.amountCents, 0) === Math.round(amount * 100)
    && bars.reduce((sum, bar) => sum + bar.paymentsCount, 0) === count;
}
