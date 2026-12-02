import { useMemo } from "react";
import { Box, Flex, HStack, Text, VStack } from "@chakra-ui/react";
import { FiBarChart2 } from "react-icons/fi";
import { FinancialChartCard } from "./FinancialDonutChart";
import { COLORS, money } from "../../utils/financialPeriod.js";
import { groupReceiptPlans } from "../../utils/financialReceiptPlans.js";

/* EN: Use the shared chart card and configured plan colors; scale bars against the highest receipt.
   PT: Reutiliza o card de gráfico e as cores dos planos; escala as barras pelo maior recebimento. */
export default function FinancialReceiptPlansChart({ payments, loading, error }) {
  const { items, totalCents } = useMemo(() => groupReceiptPlans(payments), [payments]);
  const highest = items.reduce((max, item) => Math.max(max, item.amount), 0);
  const percent = amount => (totalCents > 0 ? amount / totalCents * 100 : 0).toLocaleString("pt-BR", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  return <FinancialChartCard icon={FiBarChart2} heading="Recebimentos por plano"
    caption="Distribuição dos pagamentos válidos por plano do contrato, conforme a data do recebimento.">
    {loading ? <Text py={3} color={COLORS.gray} fontSize="12px">Carregando planos...</Text>
      : error ? <Text py={3} color={COLORS.red} fontSize="12px">Não foi possível carregar os recebimentos por plano.</Text>
      : !totalCents ? <Text py={3} color={COLORS.gray} fontSize="12px">Nenhum recebimento válido neste período.</Text>
      : <VStack w="100%" minW={0} align="stretch" gap={3}>
        {items.map(item => <Box key={item.key} minW={0}>
          <Flex justify="space-between" align="center" wrap="wrap" gap={2} mb={1}>
            <HStack minW={0} gap={2}>
              <Box flexShrink={0} w="10px" h="10px" borderRadius="full" bg={item.color}/>
              <Text fontSize="12px" fontWeight="600" color="#213b33" overflowWrap="anywhere">{item.label}</Text>
            </HStack>
            <HStack gap={2} flexShrink={0}>
              <Text fontSize="11px" color={COLORS.gray}>{percent(item.amount)}%</Text>
              <Text fontSize="12px" fontWeight="700" color={COLORS.green}>{money(item.amount / 100)}</Text>
            </HStack>
          </Flex>
          <Box h="9px" borderRadius="full" bg="#ebf0ed" overflow="hidden" role="img"
            aria-label={`${item.label}: ${money(item.amount / 100)}, ${percent(item.amount)}% do total`}>
            <Box h="100%" borderRadius="full" bg={item.color} w={`${highest > 0 ? item.amount / highest * 100 : 0}%`}/>
          </Box>
        </Box>)}
        <Flex borderTop="1px solid #e1e9e7" pt={3} justify="space-between" align="center" wrap="wrap" gap={2}>
          <Text fontSize="12px" fontWeight="600" color={COLORS.green}>Total recebido</Text>
          <Text fontSize="15px" fontWeight="800" color={COLORS.green}>{money(totalCents / 100)}</Text>
        </Flex>
      </VStack>}
  </FinancialChartCard>;
}
