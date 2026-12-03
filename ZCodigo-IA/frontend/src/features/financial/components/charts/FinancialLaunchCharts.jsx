import { useMemo } from "react";
import { FiCreditCard, FiDollarSign, FiLayers, FiPieChart } from "react-icons/fi";
import FinancialTimelineChart from "./FinancialTimelineChart.jsx";
import FinancialLaunchCategoryChart from "./FinancialLaunchCategoryChart.jsx";
import { buildLaunchBars, launchTimelineAvailable } from "../../utils/financialLaunchTimeline.js";
import { money } from "../../utils/financialPeriod.js";

const EXPENSE_PALETTE = { bar: "#ed4a55", active: "#d9343a", highlight: "#f7b7bc", detailsBackground: "#fff3f3" };
const percent = (amount, total) => `${(total > 0 ? amount / total * 100 : 0).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
const getDetails = expense => (item, total) => [
  { icon: FiDollarSign, label: expense ? "Valor pago" : "Valor recebido", value: money(item.amount) },
  { icon: FiCreditCard, label: expense ? "Pagamentos realizados" : "Recebimentos realizados", value: item.paymentsCount.toLocaleString("pt-BR") },
  { icon: FiLayers, label: "Categoria principal", value: item.mainCategory },
  { icon: FiPieChart, label: "Participação no total", value: percent(item.amount, total) }
];

/* EN: Share the same chart and full-width details layout as monthly fees.
   PT: Compartilha o gráfico e os detalhes em largura completa das mensalidades. */
export default function FinancialLaunchCharts({ kind, cash, period }) {
  const expense = kind === "expense";
  const rows = cash.launchTimeline?.[expense ? "expenses" : "revenues"];
  const amount = cash.totals?.[expense ? "expensesPaid" : "otherRevenuesReceived"];
  const count = cash.totals?.[expense ? "expensesPaidCount" : "otherRevenuesReceivedCount"];
  const available = useMemo(() => launchTimelineAvailable(rows, period, amount, count), [rows, period, amount, count]);
  const details = useMemo(() => getDetails(expense), [expense]);
  const error = cash.error || (!cash.loading && !available ? "Distribuição temporal indisponível. Atualize o backend ou confira os valores realizados." : "");
  return <FinancialTimelineChart period={period} rows={available ? rows : []} buildBars={buildLaunchBars}
    leadingChart={<FinancialLaunchCategoryChart kind={kind} cash={cash} period={period}/>}
    loading={cash.loading} error={error} getDetails={details}
    title={expense ? "Pagamentos" : "Recebimentos"}
    caption={expense ? "Despesas efetivamente pagas por data de pagamento" : "Proventos efetivamente recebidos por data de recebimento"}
    totalLabel={expense ? "Total pago" : "Total recebido"}
    loadingLabel={expense ? "Carregando pagamentos..." : "Carregando recebimentos..."}
    errorLabel={error || undefined}
    emptyLabel={expense ? "Nenhuma despesa paga neste período." : "Nenhum provento recebido neste período."}
    zeroLabel={expense ? "Sem pagamentos" : "Sem recebimentos"}
    palette={expense ? EXPENSE_PALETTE : undefined}/>;
}
