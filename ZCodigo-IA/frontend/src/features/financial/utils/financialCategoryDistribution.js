const CATEGORY_COLORS = ["#075749", "#24ad72", "#f2bf38", "#9bdc9c", "#d9e1e1"];
const round = value => Math.round(Number(value || 0) * 100) / 100;

/* EN: Group small categories under Others so the ring and legend stay readable.
   PT: Agrupa categorias menores em Outros para manter o gráfico e a legenda legíveis. */
export function visibleCategories(categories) {
  const totals = new Map();
  for (const item of Array.isArray(categories) ? categories : []) {
    const name = String(item.category || "Outros").trim() || "Outros";
    const amount = round(item.amount);
    if (amount <= 0 || !Number.isFinite(amount)) continue;
    totals.set(name, round((totals.get(name) || 0) + amount));
  }
  const sorted = [...totals].map(([label, amount]) => ({ label, amount }))
    .sort((a, b) => b.amount - a.amount || a.label.localeCompare(b.label, "pt-BR"));
  if (sorted.length <= 5) return sorted.map((item, index) => ({ ...item, color: CATEGORY_COLORS[index] }));

  const major = sorted.filter(item => item.label !== "Outros").slice(0, 4);
  const majorNames = new Set(major.map(item => item.label));
  const other = round(sorted.filter(item => !majorNames.has(item.label)).reduce((sum, item) => sum + item.amount, 0));
  return [...major.map((item, index) => ({ ...item, color: CATEGORY_COLORS[index] })),
  { label: "Outros", amount: other, color: CATEGORY_COLORS[4] }];
}
