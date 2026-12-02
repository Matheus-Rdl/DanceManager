import { useEffect, useMemo, useRef, useState } from "react";
import { Box, HStack, NativeSelect, SimpleGrid, Text, VStack } from "@chakra-ui/react";
import { FiBarChart2, FiCreditCard, FiDollarSign, FiPieChart, FiUsers } from "react-icons/fi";
import { COLORS, formatPeriod, money, periodRange } from "../../utils/financialPeriod.js";
import { FinancialChartCard, FinancialDonut, FinancialDonutLegend } from "./FinancialDonutChart";

import { buildReceiptBars, receiptAxisLabels, receiptAxisStyle, receiptSelection } from "../../utils/financialReceiptTimeline.js";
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

/* EN: Measure the chart itself, not the viewport, to keep labels readable in narrow grid columns.
   PT: Mede o próprio gráfico, não a janela, para manter as datas legíveis em colunas estreitas. */
function useChartWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => setWidth(Math.floor(element.getBoundingClientRect().width));
    measure();
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(measure);
      observer.observe(element);
      return () => observer.disconnect();
    }
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);
  return [ref, width];
}

function ReceiptPeriodDetails({ item, total }) {
  const [detailsRef, width] = useChartWidth();
  const percent = total > 0 ? item.amount / total * 100 : 0;
  const details = [
    { icon: FiDollarSign, label: "Valor recebido", value: money(item.amount) },
    { icon: FiCreditCard, label: "Pagamentos realizados", value: count(item.paymentsCount) },
    { icon: FiUsers, label: "Alunos pagantes", value: count(item.payingStudents) },
    { icon: FiPieChart, label: "Participação no total", value: `${percent.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%` }
  ];
  return <FinancialChartCard icon={FiBarChart2} heading="Detalhe do período selecionado"
    caption="Clique em uma barra para visualizar os detalhes do período.">
    <Box ref={detailsRef} w="100%" minW={0} aria-live="polite">
      <Text fontSize={{ base: "14px", md: "16px" }} fontWeight="700" color="#075749" mb={3}>{item.periodLabel}</Text>
      <SimpleGrid columns={width >= 680 ? 4 : width >= 280 ? 2 : 1} gap={2}>
        {details.map(({ icon: Icon, label, value }) => <HStack key={label} align="start" gap={2} minW={0}
          bg="#eef6f2" borderRadius="12px" p={3}>
          <Box color="#168559" flexShrink={0} mt="2px"><Icon size={18}/></Box>
          <Box minW={0}>
            <Text color={COLORS.gray} fontSize="11px" lineHeight="1.4">{label}</Text>
            <Text color="#075749" fontWeight="800" fontSize={{ base: "14px", md: "16px" }} overflowWrap="anywhere">{value}</Text>
          </Box>
        </HStack>)}
      </SimpleGrid>
    </Box>
  </FinancialChartCard>;
}

/* EN: Choose a useful default per period and keep user grouping selection local
   to this chart; the four global date filters remain unchanged.
   PT: Define agrupamento inicial conforme o período, sem modificar os quatro
   filtros globais já existentes. */
export default function FinancialReceiptsCharts({ period, payments, summary, loading, error, summaryLoading, summaryError }) {
  const { from, to } = periodRange(period);
  const singleMonth = from === to;
  const defaultGrouping = singleMonth ? "day" : "month";
  const [grouping, setGrouping] = useState(defaultGrouping);
  const [selection, setSelection] = useState(null);
  const [chartRef, width] = useChartWidth();
  useEffect(() => { setGrouping(defaultGrouping); setSelection(null); }, [defaultGrouping, from, to]);
  const actualGrouping = !singleMonth && grouping === "day" ? "month" : grouping;
  const scope = `${from}:${to}:${actualGrouping}`;
  const bars = useMemo(() => buildReceiptBars(payments, period, actualGrouping), [payments, period, actualGrouping]);
  const selected = receiptSelection(bars, selection?.scope === scope ? selection.key : null);
  const selectBar = key => setSelection({ scope, key });
  const total = bars.reduce((sum, item) => sum + item.amountCents, 0) / 100;
  const max = Math.max(0, ...bars.map(item => item.amount));
  const graphWidth = Math.max(220, width || 760), left = graphWidth < 400 ? 65 : 75, right = 19, top = 32, height = 180, bottom = 26;
  const drawWidth = graphWidth - left - right;
  const yBottom = top + height;
  const scaleMax = max ? Math.ceil(max / Math.pow(10, Math.floor(Math.log10(max)))) * Math.pow(10, Math.floor(Math.log10(max))) : 1;
  const barSlot = drawWidth / Math.max(1, bars.length);
  const barWidth = Math.min(24, Math.max(0.8, barSlot * 0.72));
  const axis = receiptAxisStyle(actualGrouping, period);
  const labelIndices = new Set(axis.ticks ? [] : receiptAxisLabels(bars.length, drawWidth * Math.min(1, (width || graphWidth) / graphWidth), axis.minSpacing));
  const numericLabel = value => value >= 1000 ? `R$ ${(value / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : money(value);
  const chartTitle = actualGrouping === "day" ? "Recebimentos por dia" : actualGrouping === "week" ? "Recebimentos por semana" : "Recebimentos por mês";
  const showChart = !loading && !error && total > 0;
  const selectedIndex = bars.findIndex(item => item.key === selected?.key);
  const tooltipText = selected ? money(selected.amount) : "";
  const tooltipWidth = Math.max(90, tooltipText.length * 7 + 16);
  const tooltipCenter = Math.max(tooltipWidth / 2 + 2, Math.min(graphWidth - tooltipWidth / 2 - 2, left + (selectedIndex + 0.5) * barSlot));
  const tooltipY = selected ? Math.max(1, yBottom - selected.amount / scaleMax * height - 30) : 1;
  /* EN: Both chart cards share a grid row; details span the entire width below it.
     PT: Os dois gráficos compartilham uma linha; os detalhes ocupam toda a largura abaixo. */
  return <VStack align="stretch" gap={3} minW={0}>
    <SimpleGrid columns={{ base: 1, xl: 2 }} gap={3} alignItems="stretch">
      <StatusChart summary={summary} period={period} loading={summaryLoading} error={summaryError}/>
      <FinancialChartCard icon={FiBarChart2} heading={chartTitle}
        caption={`Dinheiro recebido por data de pagamento · ${formatPeriod(period)}`}
        actions={<NativeSelect.Root size="xs" width="110px" flexShrink={0}>
          <NativeSelect.Field aria-label="Agrupar recebimentos" value={actualGrouping} onChange={event => { setGrouping(event.target.value); setSelection(null); }}
            fontSize="11px" color="#075749" bg="#f6faf8" borderRadius="8px">
            {singleMonth && <option value="day">Por dia</option>}
            <option value="week">Por semana</option>
            <option value="month">Por mês</option>
          </NativeSelect.Field><NativeSelect.Indicator />
        </NativeSelect.Root>}>
        <Box ref={chartRef} w="100%" minW={0}>
          {loading ? <Text py={8} color={COLORS.gray} fontSize="12px">Carregando recebimentos...</Text>
            : error ? <Text py={8} color="#ed4a55" fontSize="12px">Não foi possível consultar os recebimentos.</Text>
            : !total ? <Text py={8} color={COLORS.gray} fontSize="12px">Nenhum recebimento válido neste período.</Text>
            : <>
              <svg viewBox={`0 0 ${graphWidth} ${top + height + bottom}`} width="100%" role="group"
                aria-label={`${chartTitle}, total ${money(total)} no período. Selecione uma barra para consultar os detalhes.`}>
                {/* EN: Replace the browser outline with a compact, visible keyboard focus marker.
                    PT: Substitui o contorno do navegador por uma marca de foco compacta e visível pelo teclado. */}
                <style>{`.receipt-timeline-bar:focus { outline: none; } .receipt-timeline-bar:focus-visible > .receipt-timeline-focus { opacity: 1; }`}</style>
                {[0, 1, 2, 3, 4].map(index => {
                  const value = scaleMax * index / 4;
                  const y = yBottom - height * index / 4;
                  return <g key={index} aria-hidden="true">
                    <line x1={left} x2={graphWidth - right} y1={y} y2={y} stroke="#e1e9e7" strokeDasharray={index ? "4 3" : "none"}/>
                    <text x={left - 0} y={y + 0} textAnchor="end" fontSize="11" fill="#607873">{numericLabel(value)}</text>
                  </g>;
                })}
                {bars.map((item, index) => {
                  const active = item.key === selected?.key;
                  const barHeight = item.amount / scaleMax * height;
                  const x = left + index * barSlot + (barSlot - barWidth) / 2;
                  const visibleHeight = active ? Math.max(2, barHeight) : barHeight;
                  const y = yBottom - visibleHeight;
                  return <g key={item.key} className="receipt-timeline-bar" role="button" tabIndex={0} aria-pressed={active}
                    aria-label={`${item.periodLabel}: ${money(item.amount)}`} onClick={() => selectBar(item.key)}
                    onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); selectBar(item.key); } }}
                    style={{ cursor: "pointer", outline: "none" }}>
                    <title>{`${item.periodLabel}: ${item.amount > 0 ? money(item.amount) : "Sem recebimentos"}`}</title>
                    {/* EN: Each full slot is clickable, including days without receipts.
                        PT: Toda a faixa é clicável, inclusive dias sem recebimentos. */}
                    <rect x={left + index * barSlot} y={top} width={barSlot} height={height + 20} fill="transparent"/>
                    {active && <rect x={x - 1} y={y - 1} width={barWidth + 2} height={visibleHeight + 2} rx="3" fill="none" stroke="#9bdcba" strokeWidth="2" pointerEvents="none"/>}
                    <rect x={x} y={y} width={barWidth} height={visibleHeight} rx="2" fill={active ? "#075749" : "#168559"} pointerEvents="none"/>
                    {axis.ticks && <line x1={x + barWidth / 2} x2={x + barWidth / 2} y1={yBottom + 4} y2={yBottom + (active ? 12 : 9)} stroke={active ? "#075749" : "#a8bbb4"} strokeWidth={active ? 2 : 0.8} pointerEvents="none"/>}
                    {labelIndices.has(index) && <text x={x + barWidth / 2} y={yBottom + 17} textAnchor="middle" style={{ fontSize: `${axis.fontSize}px` }} fill={active ? "#075749" : "#526c63"} pointerEvents="none">{item.label}</text>}
                    <rect className="receipt-timeline-focus" x={left + index * barSlot + barSlot * 0.1} y={yBottom + 1} width={barSlot * 0.8} height={2} rx="1" fill="#075749" opacity="0" pointerEvents="none"/>
                  </g>;
                })}
                {selected?.amount > 0 && <g pointerEvents="none" aria-hidden="true">
                  <rect x={tooltipCenter - tooltipWidth / 2} y={tooltipY} width={tooltipWidth} height="23" rx="6" fill="#075749"/>
                  <text x={tooltipCenter} y={tooltipY + 15} textAnchor="middle" fill="white" fontSize="11" fontWeight="700">{tooltipText}</text>
                </g>}
              </svg>
              <Text textAlign="right" fontSize="10px" color={COLORS.gray} mt={1}>Total recebido: {money(total)}</Text>
            </>}
        </Box>
      </FinancialChartCard>
    </SimpleGrid>
    {showChart && selected && <ReceiptPeriodDetails item={selected} total={total}/>}
  </VStack>;
}
