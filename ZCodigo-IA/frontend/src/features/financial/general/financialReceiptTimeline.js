import { formatDate, formatMonth, periodRange, shiftMonth } from "./financialPeriod.js";

const parseUTCDate = value => new Date(`${value}T00:00:00.000Z`);
const iso = date => date.toISOString().slice(0, 10);
const addDays = (date, days) => { const cursor = parseUTCDate(date); cursor.setUTCDate(cursor.getUTCDate() + days); return iso(cursor); };
const mondayOf = date => { const cursor = parseUTCDate(date); cursor.setUTCDate(cursor.getUTCDate() - ((cursor.getUTCDay() + 6) % 7)); return iso(cursor); };
const shortDate = date => `${date.slice(8, 10)}/${date.slice(5, 7)}`;

/* EN: Group valid receipts in cents and count distinct students for each interval.
   PT: Agrupa recebimentos válidos em centavos e conta alunos distintos em cada intervalo. */
export function buildReceiptBars(payments, period, grouping) {
  const { from, to } = periodRange(period);
  const start = `${from}-01`, endExclusive = `${shiftMonth(to, 1)}-01`;
  const sums = new Map();
  for (const item of Array.isArray(payments) ? payments : []) {
    if (item.status === "reversed") continue;
    const paidAt = String(item.paidAt || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(paidAt) || paidAt < start || paidAt >= endExclusive) continue;
    const amountCents = Math.round(Number(item.amount || 0) * 100);
    if (!Number.isFinite(amountCents) || amountCents <= 0) continue;
    const key = grouping === "month" ? paidAt.slice(0, 7) : grouping === "week" ? mondayOf(paidAt) : paidAt;
    const bucket = sums.get(key) || { amountCents: 0, paymentsCount: 0, students: new Set() };
    bucket.amountCents += amountCents;
    bucket.paymentsCount += 1;
    if (item.userId != null && String(item.userId) !== "") bucket.students.add(String(item.userId));
    sums.set(key, bucket);
  }
  const keys = [];
  if (grouping === "month") {
    for (let month = from; month <= to; month = shiftMonth(month, 1)) keys.push(month);
  } else {
    for (let date = grouping === "week" ? mondayOf(start) : start; date < endExclusive; date = addDays(date, grouping === "week" ? 7 : 1)) keys.push(date);
  }
  return keys.map(key => {
    const bucket = sums.get(key);
    /* EN: Clip partial weeks to the global period so the detail matches the plotted amount.
       PT: Limita semanas parciais ao período global para que o detalhe corresponda ao valor do gráfico. */
    const firstDay = key < start ? start : key;
    const weekEnd = grouping === "week" ? addDays(key, 6) : key;
    const lastDay = weekEnd >= endExclusive ? addDays(endExclusive, -1) : weekEnd;
    const periodLabel = grouping === "month" ? formatMonth(key) : grouping === "week" && firstDay !== lastDay
      ? `${formatDate(firstDay)} a ${formatDate(lastDay)}` : formatDate(firstDay);
    return { key, label: grouping === "month" ? `${key.slice(5, 7)}/${key.slice(2, 4)}` : shortDate(firstDay), periodLabel,
      amountCents: bucket?.amountCents || 0, amount: (bucket?.amountCents || 0) / 100,
      paymentsCount: bucket?.paymentsCount || 0, payingStudents: bucket?.students.size || 0 };
  });
}

/* EN: Never force a final label if it overlaps the previous one. Keep all bars.
   PT: Nunca força a última data se ela sobrepõe a anterior. Mantém todas as barras. */
export function receiptAxisLabels(length, availableWidth, minSpacing = 48) {
  if (length <= 0 || availableWidth < minSpacing) return [];
  const slot = availableWidth / length;
  const step = Math.max(1, Math.ceil(minSpacing / slot));
  const indices = [];
  for (let index = 0; index < length; index += step) indices.push(index);
  if (length - 1 - indices[indices.length - 1] >= step) indices.push(length - 1);
  return indices;
}

/* EN: Keep the explicit selection; otherwise use the last interval with receipts.
   PT: Mantém a seleção explícita; caso contrário, usa o último intervalo com recebimentos. */
export function receiptSelection(bars, key) {
  return bars.find(item => item.key === key) || [...bars].reverse().find(item => item.amountCents > 0) || null;
}
