import { periodRange } from "./financialPeriod.js";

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
