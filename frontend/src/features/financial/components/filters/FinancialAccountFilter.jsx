import { useEffect, useState } from "react";
import { Box, Button, Flex, Text } from "@chakra-ui/react";
import Select from "react-select";
import { FiFilter, FiRefreshCw } from "react-icons/fi";
import financialAccountsServices from "../../../../services/financial/financialAccountsServices.js";
import { COLORS } from "../../utils/financialPeriod.js";

/* EN: Fetch account choices from the backend, including inactive ones for historical reporting.
   PT: Carrega contas do backend, incluindo inativas para permitir consultar períodos antigos. */
export function useFinancialAccountOptions(refreshKey = 0, enabled = true) {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    setLoading(true);
    setError("");
    financialAccountsServices.list({}, { signal: controller.signal })
      .then(rows => { if (!controller.signal.aborted) setAccounts(Array.isArray(rows) ? rows : []); })
      .catch(err => { if (!controller.signal.aborted) setError(err?.message || "Não foi possível consultar as contas."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [refreshKey, retry, enabled]);

  return { accounts, loading, error, retry: () => setRetry(current => current + 1) };
}

/* EN: Both filter layouts share a single account query and selection.
   PT: Os dois formatos do filtro compartilham uma única consulta e seleção de contas. */
export default function FinancialAccountFilter({ value = "", onChange, accountOptions, compact = false }) {
  const { accounts, loading, error, retry } = accountOptions;
  const inputId = compact ? "financial-account-filter-compact" : "financial-account-filter";

  const options = accounts.map(account => ({ value: account.id, label: `${account.name}${account.active === false ? " (inativa)" : ""}` }));
  const selected = value ? value.split(",").map(id => options.find(option => option.value === id) || { value: id, label: "Conta selecionada" }) : [];

  return <Flex bg="white" border="1px solid #d7e2df" borderRadius="9px" p={compact ? 1 : 3} h={compact ? "100%" : undefined}
    align={{ base: "stretch", sm: "center" }} gap={compact ? 1 : 3} wrap="wrap">
    <Flex align="center" gap={2} minW={0}>
      <FiFilter color={COLORS.green}/>
      <Text as="label" htmlFor={inputId} fontSize={compact ? "11px" : "12px"} fontWeight="700" color={COLORS.green}>
        {compact ? "Contas" : "Filtrar por conta financeira"}
      </Text>
    </Flex>
    <Box width={compact ? undefined : { base: "100%", sm: "320px" }} flex={compact ? "1 1 150px" : undefined} minW={0}>
      {/* EN: Reuse the user registration multi-select pattern. Empty selection means all accounts.
          PT: Reutiliza o padrão de seleção múltipla do cadastro. Seleção vazia significa todas as contas. */}
      <Select inputId={inputId} aria-label="Filtrar contas financeiras"
        menuPosition={compact ? "fixed" : "absolute"} menuPortalTarget={compact ? document.body : undefined}
        isMulti isClearable closeMenuOnSelect={false} isDisabled={loading} isLoading={loading}
        value={selected} options={options} placeholder="Todas as contas"
        noOptionsMessage={() => "Nenhuma outra conta disponível"}
        onChange={items => onChange((items || []).map(item => item.value).sort().join(","))}
        classNamePrefix="react-select"
        styles={{
          control: (base, state) => ({ ...base, minHeight: compact ? "32px" : "36px", backgroundColor: state.isDisabled ? "#f4f7f6" : "white",
            borderColor: state.isFocused ? "#0b6b5b" : "#cfd9d7", boxShadow: state.isFocused ? "0 0 0 1px #0b6b5b" : "none",
            borderRadius: "6px", fontSize: "13px", ":hover": { borderColor: state.isFocused ? "#0b6b5b" : "#8aa7a2" } }),
          valueContainer: base => ({ ...base, padding: "2px 8px", ...(compact ? { maxHeight: "54px", overflowY: "auto" } : {}) }),
          multiValue: base => ({ ...base, backgroundColor: "#e7f3f0", borderRadius: "4px" }),
          multiValueLabel: base => ({ ...base, color: "#174f4a", fontSize: "12px" }),
          multiValueRemove: base => ({ ...base, color: "#174f4a", ":hover": { backgroundColor: "#d4ebe6", color: "#063f39" } }),
          placeholder: base => ({ ...base, color: "#7b8f8c", fontSize: "12px" }),
          menu: base => ({ ...base, zIndex: 20, fontSize: "13px" }),
          menuPortal: base => ({ ...base, zIndex: 1200 })
        }}/>
    </Box>
    {loading && <Text fontSize="11px" color={COLORS.gray}>Carregando contas...</Text>}
    {error && <Flex gap={2} align="center" wrap="wrap">
      <Text role="alert" fontSize="11px" color={COLORS.red}>{error}</Text>
      <Button size="xs" variant="outline" onClick={retry}>
        <FiRefreshCw/> Tentar novamente
      </Button>
    </Flex>}
    {!compact && <Text fontSize="11px" color={COLORS.gray} flex="1" minW="150px">
      Filtra valores realizados. Saldos bancários e cobranças pendentes continuam consolidados.
    </Text>}
  </Flex>;
}
