import { formatDate, formatMonth, MONTHS, periodRange, shiftMonth } from "./financialPeriod.js";

/* EN: Use ticks for dense timelines; keep short labels only where useful.
   PT: Usa traços nas linhas do tempo densas e legendas curtas apenas onde são úteis. */
export function timelineAxisStyle(grouping, period) {
  const { from, to } = periodRange(period);
  if (grouping === "day" || (grouping === "week" && from !== to)) return { ticks: true, fontSize: 0, minSpacing: 0 };
  return grouping === "week" ? { ticks: false, fontSize: 9, minSpacing: 24 } : { ticks: false, fontSize: 11, minSpacing: 32 };
}

/* EN: Never force a final label if it overlaps the previous one. Keep all bars.
   PT: Nunca força a última data se ela sobrepõe a anterior. Mantém todas as barras. */
export function timelineAxisLabels(length, availableWidth, minSpacing = 48) {
  if (length <= 0 || availableWidth < minSpacing) return [];
  const slot = availableWidth / length;
  const step = Math.max(1, Math.ceil(minSpacing / slot));
  const indices = [];
  for (let index = 0; index < length; index += step) indices.push(index);
  if (length - 1 - indices[indices.length - 1] >= step) indices.push(length - 1);
  return indices;
}

/* EN: Keep the explicit selection; otherwise use the last interval with a positive amount.
   PT: Mantém a seleção explícita; caso contrário, usa o último intervalo com valor positivo. */
export function timelineSelection(bars, key) {
  return bars.find(item => item.key === key) || [...bars].reverse().find(item => item.amountCents > 0) || null;
}

/* EN: Shared calendar boundaries and labels for every cash timeline.
   PT: Limites de calendário e legendas compartilhados por todas as linhas do tempo de caixa. */
const parseUTCDate = value => new Date(`${value}T00:00:00.000Z`);
const iso = date => date.toISOString().slice(0, 10);
const addDays = (date, days) => { const cursor = parseUTCDate(date); cursor.setUTCDate(cursor.getUTCDate() + days); return iso(cursor); };
const mondayOf = date => { const cursor = parseUTCDate(date); cursor.setUTCDate(cursor.getUTCDate() - ((cursor.getUTCDay() + 6) % 7)); return iso(cursor); };
export const timelineBucketKey = (date, grouping) => grouping === "month" ? date.slice(0, 7) : grouping === "week" ? mondayOf(date) : date;
export function timelineCalendar(period, grouping) {
  const { from, to } = periodRange(period);
  const start = `${from}-01`, endExclusive = `${shiftMonth(to, 1)}-01`;
  const keys = [];
  if (grouping === "month") {
    for (let month = from; month <= to; month = shiftMonth(month, 1)) keys.push(month);
  } else {
    for (let date = grouping === "week" ? mondayOf(start) : start; date < endExclusive; date = addDays(date, grouping === "week" ? 7 : 1)) keys.push(date);
  }
  const { ticks } = timelineAxisStyle(grouping, period);
  return { start, endExclusive, buckets: keys.map((key, index) => {
    const firstDay = key < start ? start : key;
    const weekEnd = grouping === "week" ? addDays(key, 6) : key;
    const lastDay = weekEnd >= endExclusive ? addDays(endExclusive, -1) : weekEnd;
    const periodLabel = grouping === "month" ? formatMonth(key) : grouping === "week" && firstDay !== lastDay
      ? `${formatDate(firstDay)} a ${formatDate(lastDay)}` : formatDate(firstDay);
    return { key, label: ticks ? "" : grouping === "week" ? `S${index + 1}` : MONTHS[Number(key.slice(5, 7)) - 1].slice(0, 3), periodLabel };
  }) };
}
