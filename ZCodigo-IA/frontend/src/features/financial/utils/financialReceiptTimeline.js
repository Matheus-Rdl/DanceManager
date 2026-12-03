import { timelineBucketKey, timelineCalendar } from "./financialTimeline.js";
export { timelineAxisStyle as receiptAxisStyle, timelineAxisLabels as receiptAxisLabels, timelineSelection as receiptSelection } from "./financialTimeline.js";

/* EN: Group valid receipts in cents and count distinct students for each interval.
   PT: Agrupa recebimentos válidos em centavos e conta alunos distintos em cada intervalo. */
export function buildReceiptBars(payments, period, grouping) {
  const { start, endExclusive, buckets } = timelineCalendar(period, grouping);
  const sums = new Map();
  for (const item of Array.isArray(payments) ? payments : []) {
    if (item.status === "reversed") continue;
    const paidAt = String(item.paidAt || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(paidAt) || paidAt < start || paidAt >= endExclusive) continue;
    const amountCents = Math.round(Number(item.amount || 0) * 100);
    if (!Number.isFinite(amountCents) || amountCents <= 0) continue;
    const key = timelineBucketKey(paidAt, grouping);
    const bucket = sums.get(key) || { amountCents: 0, paymentsCount: 0, students: new Set() };
    bucket.amountCents += amountCents;
    bucket.paymentsCount += 1;
    if (item.userId != null && String(item.userId) !== "") bucket.students.add(String(item.userId));
    sums.set(key, bucket);
  }
  return buckets.map(item => {
    const bucket = sums.get(item.key);
    return { ...item,
      amountCents: bucket?.amountCents || 0, amount: (bucket?.amountCents || 0) / 100,
      paymentsCount: bucket?.paymentsCount || 0, payingStudents: bucket?.students.size || 0 };
  });
}

