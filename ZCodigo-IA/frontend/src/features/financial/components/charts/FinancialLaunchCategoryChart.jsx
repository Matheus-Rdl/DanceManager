import { Text } from "@chakra-ui/react";
import { FiPieChart } from "react-icons/fi";
import { FinancialChartCard, FinancialDonut, FinancialDonutLegend } from "./FinancialDonutChart.jsx";
import { visibleCategories } from "../../utils/financialCategoryDistribution.js";
import { COLORS, formatPeriod, money } from "../../utils/financialPeriod.js";

/* EN: Use settled cash categories from the same response as the cards, never the due-date list.
   PT: Usa categorias realizadas da mesma resposta dos cards, nunca a lista de vencimentos. */
export default function FinancialLaunchCategoryChart({ kind, cash, period }) {
  const expense = kind === "expense";
  const categories = cash.categories?.[expense ? "expenses" : "revenues"];
  const items = visibleCategories(categories);
  const total = Math.round(items.reduce((sum, item) => sum + item.amount, 0) * 100) / 100;
  const expected = cash.totals?.[expense ? "expensesPaid" : "otherRevenuesReceived"];
  const available = Array.isArray(categories) && Number.isFinite(expected) && Math.round(expected * 100) === Math.round(total * 100);
  const heading = expense ? "Despesas por categoria" : "Recebimentos por categoria";
  const caption = `${expense ? "Despesas efetivamente pagas" : "Proventos efetivamente recebidos"} · ${formatPeriod(period)}`;
  const message = cash.loading ? "Carregando distribuição por categoria..." : cash.error ? "Não foi possível consultar as categorias." : !available ? "Distribuição por categoria indisponível. Atualize o backend ou confira os valores realizados." : expense ? "Nenhuma despesa paga no período." : "Nenhum provento recebido no período.";
  return <FinancialChartCard icon={FiPieChart} heading={heading} caption={caption}>
    {available && !cash.loading && !cash.error && total > 0 ? <>
      <FinancialDonut items={items} centerValue={total} centerLabel={expense ? "Total pago" : "Total recebido"}
        ariaLabel={`${heading}: ${items.map(item => `${item.label} ${money(item.amount)}`).join(", ")}`}/>
      <FinancialDonutLegend items={items} total={total} totalsLine totalLabel={expense ? "Total pago" : "Total recebido"}/>
    </> : <Text py={8} color={COLORS.gray} fontSize="12px" textAlign="center">{message}</Text>}
  </FinancialChartCard>;
}
