import { getContractColor, FALLBACK_PLAN_COLOR } from "../../../utils/planColors.js";

/* EN: Group actual receipts by historical plan, keeping unidentified receipts in the total.
   PT: Agrupa recebimentos reais pelo plano histórico, mantendo recebimentos não identificados no total. */
export function groupReceiptPlans(payments = []) {
  const groups = new Map();
  for (const payment of payments) {
    if (payment.status === "reversed") continue;
    const amount = Math.round((Number(payment.amount) || 0) * 100);
    const name = String(payment.receiptPlan?.name || "").trim();
    const key = name ? `plan:${name}` : "unknown";
    const current = groups.get(key) || {
      key, label: name || "Plano não identificado", amount: 0, count: 0,
      color: name ? getContractColor(name, [{ name, colorId: payment.receiptPlan?.colorId }]).fg : FALLBACK_PLAN_COLOR.fg
    };
    current.amount += amount;
    current.count += 1;
    groups.set(key, current);
  }
  const items = [...groups.values()].sort((a, b) => b.amount - a.amount || a.label.localeCompare(b.label, "pt-BR"));
  return { items, totalCents: items.reduce((sum, item) => sum + item.amount, 0) };
}
