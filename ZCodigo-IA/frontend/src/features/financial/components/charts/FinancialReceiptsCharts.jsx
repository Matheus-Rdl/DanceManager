import { useMemo } from "react";
import { Text } from "@chakra-ui/react";
import { FiCreditCard, FiDollarSign, FiPieChart, FiUsers } from "react-icons/fi";
import { COLORS, formatPeriod, money } from "../../utils/financialPeriod.js";
import { FinancialChartCard, FinancialDonut, FinancialDonutLegend } from "./FinancialDonutChart";
import FinancialTimelineChart from "./FinancialTimelineChart.jsx";

import { buildReceiptBars } from "../../utils/financialReceiptTimeline.js";
export { buildReceiptBars } from "../../utils/financialReceiptTimeline.js";

const count = value => Math.round(Number(value) || 0).toLocaleString("pt-BR");
const STATUS_COLORS = { paid: "#168559", pending: "#f2bf38", overdue: "#ed4a55" };
/* EN: Derive fee status from the EXISTING overview summary so it matches the
   Overview's settlement rate. Counts follow the fee's reference, not paidAt.
   PT: Usa o resumo existente da Visão Geral para manter a mesma taxa de quitação.
   Quantidades seguem a competência da cobrança, não a data do pagamento. */
export function buildFeeStatusItems(summary) {
  const total = Math.max(0, Math.round(Number(summary?.totalFeesCount) || 0));
  const paid = Math.min(total, Math.max(0, Math.round(Number(summary?.paidFeesCount) || 0)));
  const overdue = Math.min(total - paid, Math.max(0, Math.round(Number(summary?.overdueFeesCount) || 0)));
  return [
    { label: "Quitadas", amount: paid, color: STATUS_COLORS.paid },
    { label: "Em aberto", amount: total - paid - overdue, color: STATUS_COLORS.pending },
    { label: "Atrasadas", amount: overdue, color: STATUS_COLORS.overdue }
  ];
}

function StatusChart({ summary, period, loading, error }) {
  const items = useMemo(() => buildFeeStatusItems(summary), [summary]);
  const total = items.reduce((sum, item) => sum + item.amount, 0);
  return <FinancialChartCard icon={FiPieChart} heading="Status das mensalidades"
    caption={`Distribuição das cobranças por competência · ${formatPeriod(period)}`}>
    {loading ? <Text py={8} color={COLORS.gray} fontSize="12px">Carregando status...</Text>
      : error ? <Text py={8} color="#ed4a55" fontSize="12px">Não foi possível consultar o status das mensalidades.</Text>
      : !total ? <Text py={8} color={COLORS.gray} fontSize="12px">Nenhuma mensalidade cadastrada na competência selecionada.</Text>
      : <>
        <FinancialDonut items={items} centerValue={total} centerLabel="Mensalidades"
          formatValue={count}
          ariaLabel={`Status de ${count(total)} mensalidades: ${items.map(item => `${item.label} ${count(item.amount)}`).join(", ")}`} />
        <FinancialDonutLegend items={items} total={total} formatValue={count} totalsLine totalLabel="Total de mensalidades" />
      </>}
  </FinancialChartCard>;
}

/* EN: Monthly-fee details remain specific to this module.
   PT: Os indicadores de mensalidades continuam específicos deste módulo. */
function getReceiptDetails(item, total) {
  const percent = total > 0 ? item.amount / total * 100 : 0;
  return [
    { icon: FiDollarSign, label: "Valor recebido", value: money(item.amount) },
    { icon: FiCreditCard, label: "Pagamentos realizados", value: count(item.paymentsCount) },
    { icon: FiUsers, label: "Alunos pagantes", value: count(item.payingStudents) },
    { icon: FiPieChart, label: "Participação no total", value: `${percent.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%` }
  ];
}

export default function FinancialReceiptsCharts({ period, payments, summary, loading, error, summaryLoading, summaryError }) {
  return <FinancialTimelineChart period={period} rows={payments} buildBars={buildReceiptBars}
    loading={loading} error={error} getDetails={getReceiptDetails}
    leadingChart={<StatusChart summary={summary} period={period} loading={summaryLoading} error={summaryError}/>}/>;
}
