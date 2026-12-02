import { Box, Button, Flex, Heading, HStack, SimpleGrid, Text, VStack } from "@chakra-ui/react";
import { FiAlertCircle, FiArrowDownLeft, FiArrowUpRight, FiCalendar, FiClock, FiDollarSign } from "react-icons/fi";
import FinancialStatCard from "./FinancialStatCard.jsx";
import { COLORS, money } from "../../utils/financialPeriod.js";

/* EN: Both modules share the Overview card style and explicitly separate cash from competence.
   PT: Os dois módulos compartilham o padrão de cards da Visão Geral e distinguem caixa de competência. */
export default function FinancialLaunchIndicators({ kind, summary, loading, error, cash, onRetry }) {
  const expense = kind === "expense";
  const Icon = expense ? FiArrowUpRight : FiArrowDownLeft;
  const available = !loading && !error;
  const value = amount => available ? money(amount) : "—";
  const count = amount => available ? `${amount.toLocaleString("pt-BR")} lançamento(s)` : "";
  const actual = cash.totals?.[expense ? "expensesPaid" : "otherRevenuesReceived"];
  return <VStack align="stretch" gap={3} minW={0}>
    <HStack align="start" gap={3} px={1}>
      <Flex flexShrink={0} w="38px" h="38px" borderRadius="12px" align="center" justify="center" bg={expense ? "#fff0f0" : "#e9f6f1"} color={expense ? "#ed4a55" : "#075749"}><Icon size={20}/></Flex>
      <Box minW={0}>
        <Heading as="h2" fontSize={{ base: "19px", md: "23px" }} lineHeight="1.2" color="#075749" fontWeight="800">{expense ? "Despesas" : "Proventos"}</Heading>
        <Text mt={1} fontSize={{ base: "11px", md: "12px" }} color={COLORS.gray} lineHeight="1.5">{expense ? "Acompanhamento dos gastos e pagamentos." : "Acompanhamento das receitas e recebimentos."}</Text>
      </Box>
    </HStack>
    <SimpleGrid columns={{ base: 2, lg: 4 }} gap={3}>
      <FinancialStatCard variant="receipt" icon={FiDollarSign} title={expense ? "Despesas pagas" : "Recebido"} tone={expense ? "danger" : "success"}
        value={cash.loading || cash.error || actual == null ? "—" : money(actual)} caption={cash.loading ? "Consultando valores realizados..." : expense ? "Pela data efetiva do pagamento." : "Pela data efetiva do recebimento."}/>
      <FinancialStatCard variant="receipt" icon={FiCalendar} title={expense ? "Despesas previstas" : "Previsto"} value={value(summary.expected)}
        caption={available ? `${count(summary.expectedCount)} · competência selecionada.` : "Pela competência selecionada."}/>
      <FinancialStatCard variant="receipt" icon={FiClock} title={expense ? "A pagar" : "A receber"} tone="warning" value={value(summary.pending)}
        caption={available ? `${count(summary.pendingCount)} · inclui atrasados.` : "Pendências da competência."}/>
      <FinancialStatCard variant="receipt" icon={FiAlertCircle} title="Em atraso" tone="danger" value={value(summary.overdue)}
        caption={available ? `${count(summary.overdueCount)} · vencidos e pendentes.` : "Vencidos da competência."}/>
    </SimpleGrid>
    {cash.error && <Flex align="center" gap={2} wrap="wrap" px={1}><Text fontSize="11px" color="#bd3030">{cash.error}</Text><Button size="xs" variant="outline" onClick={onRetry}>Tentar novamente</Button></Flex>}
  </VStack>;
}
