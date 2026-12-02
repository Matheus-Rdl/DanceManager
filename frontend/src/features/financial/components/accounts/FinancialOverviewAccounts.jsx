import { useEffect, useState } from "react";
import { Box, Button, Flex, Grid, Spinner, Text, VStack } from "@chakra-ui/react";
import { FiRefreshCw } from "react-icons/fi";
import { IoWalletOutline } from "react-icons/io5";
import financialAccountsServices from "../../../../services/financial/financialAccountsServices.js";
import FinancialAccountCard from "./FinancialAccountCard";
import FinancialAccountsSummary from "./FinancialAccountsSummary";
import { buildFinancialAccountsView } from "../../utils/financialAccountsView.js";
import { COLORS, formatDate } from "../../utils/financialPeriod.js";

/* EN: Account balances have their own reference date and are not filtered by
       the selected competence or cash-flow period of the financial overview.
   PT: Os saldos têm data de referência própria e não usam o filtro de
       competência ou período de caixa selecionado na Visão Geral. */
export default function FinancialOverviewAccounts({ refreshKey = 0 }) {
  const [view, setView] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setView(null);

    /* EN: Fetch account registrations and server-calculated balances together;
           never calculate a second balance from the overview's revenue totals.
       PT: Consulta os cadastros e saldos calculados no servidor em conjunto;
           não recalcula saldo a partir das receitas exibidas na Visão Geral. */
    Promise.all([
      financialAccountsServices.list({}, { signal: controller.signal }),
      financialAccountsServices.getBalances({}, { signal: controller.signal })
    ]).then(([accounts, balances]) => {
      if (!controller.signal.aborted) {
        setView(buildFinancialAccountsView(accounts, balances));
      }
    }).catch(err => {
      if (!controller.signal.aborted) {
        setError(err?.message || "Não foi possível consultar os saldos das contas.");
      }
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });

    /* EN: Ignore obsolete requests after refreshing or leaving the overview.
       PT: Ignora requisições antigas após atualizar ou sair da Visão Geral. */
    return () => controller.abort();
  }, [refreshKey, retryKey]);

  return <VStack align="stretch" gap={2} bg="white" border="1px solid #d7e2df"
    borderRadius="12px" p={{ base: 3, md: 3 }} minW={0}>
    <Flex gap={2} align="center" justify="space-between" wrap="wrap">
      <Flex gap={2} align="center" minW={0}>
      <Flex w="32px" h="32px" align="center" justify="center" flexShrink={0}
        bg="#e9f6f1" borderRadius="12px" color="#075749"><IoWalletOutline size={18}/></Flex>
      <Box minW={0}>
        <Text as="h2" fontSize={{ base: "14px", md: "16px" }} lineHeight="1.2"
          color="#075749" fontWeight="800">Saldo atual das contas</Text>
      </Box>
      </Flex>
      <Text fontSize="11px" color={COLORS.gray}>Independente do período e da conta selecionada.</Text>
    </Flex>

    {loading && <Flex bg="white" borderRadius="12px" p={4} gap={2} align="center" role="status">
      <Spinner size="sm" color={COLORS.green}/>
      <Text fontSize="12px" color={COLORS.gray}>Carregando saldos das contas...</Text>
    </Flex>}

    {!loading && error && <VStack bg="white" p={4} borderRadius="12px" align="start" gap={2}>
      <Text role="alert" fontSize="12px" color="#c4363c">{error}</Text>
      <Button size="xs" variant="outline" onClick={() => setRetryKey(current => current + 1)}>
        <FiRefreshCw/> Tentar novamente
      </Button>
    </VStack>}

    {!loading && !error && view?.accounts?.length === 0 && <Box bg="white" borderRadius="12px" p={4}>
      <Text fontSize="12px" color={COLORS.gray}>Nenhuma conta financeira cadastrada para esta escola.</Text>
    </Box>}

    {!loading && !error && view?.accounts?.length > 0 && <>
      {/* EN: The consolidated card and all registered accounts share a responsive grid.
          PT: O saldo consolidado e todas as contas cadastradas compartilham uma grade responsiva. */}
      <Grid templateColumns={{ base: "1fr", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(auto-fit, minmax(210px, 1fr))" }} gap={2}>
        <FinancialAccountsSummary totalBalance={view.totalBalance} complete={view.complete} asOf={view.asOf} compact/>
        {view.accounts.map(account => <FinancialAccountCard key={account.id} account={account} compact/>)}
      </Grid>
      <Text fontSize="11px" color={COLORS.gray}>
        Saldos calculados até {formatDate(view.asOf)}. O saldo total considera todas as contas, inclusive
        as inativas; não representa o resultado do período. Confira os saldos iniciais provisórios.
      </Text>
    </>}
  </VStack>;
}
