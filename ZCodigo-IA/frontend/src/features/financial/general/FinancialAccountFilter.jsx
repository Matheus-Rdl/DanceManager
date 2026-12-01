import { useEffect, useState } from "react";
import { Box, Button, Flex, Text } from "@chakra-ui/react";
import Select from "react-select";
import { FiFilter, FiRefreshCw } from "react-icons/fi";
import financialAccountsServices from "../../../services/financialAccountsServices";
import { COLORS } from "./financialPeriod";

/* EN: Fetch account choices from the backend, including inactive ones for historical reporting.
   PT: Carrega contas do backend, incluindo inativas para permitir consultar períodos antigos. */
export default function FinancialAccountFilter({ value = "", onChange, refreshKey = 0 }) {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    financialAccountsServices.list({}, { signal: controller.signal })
      .then(rows => { if (!controller.signal.aborted) setAccounts(Array.isArray(rows) ? rows : []); })
      .catch(err => { if (!controller.signal.aborted) setError(err?.message || "Não foi possível consultar as contas."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [refreshKey, retry]);

  const options = accounts.map(account => ({ value: account.id, label: `${account.name}${account.active === false ? " (inativa)" : ""}` }));
  const selected = value ? value.split(",").map(id => options.find(option => option.value === id) || { value: id, label: "Conta selecionada" }) : [];

  return <Flex bg="white" border="1px solid #d7e2df" borderRadius="9px" p={3}
    align={{ base: "stretch", sm: "center" }} gap={3} wrap="wrap">
    <Flex align="center" gap={2} minW={0}>
      <FiFilter color={COLORS.green}/>
      <Text as="label" htmlFor="financial-account-filter" fontSize="12px" fontWeight="700" color={COLORS.green}>
        Filtrar por conta financeira
      </Text>
    </Flex>
    <Box width={{ base: "100%", sm: "320px" }} minW={0}>
      {/* EN: Reuse the user registration multi-select pattern. Empty selection means all accounts.
          PT: Reutiliza o padrão de seleção múltipla do cadastro. Seleção vazia significa todas as contas. */}
      <Select inputId="financial-account-filter" aria-label="Filtrar contas financeiras"
        isMulti isClearable closeMenuOnSelect={false} isDisabled={loading} isLoading={loading}
        value={selected} options={options} placeholder="Todas as contas"
        noOptionsMessage={() => "Nenhuma outra conta disponível"}
        onChange={items => onChange((items || []).map(item => item.value).sort().join(","))}
        classNamePrefix="react-select"
        styles={{
          control: (base, state) => ({ ...base, minHeight: "36px", backgroundColor: state.isDisabled ? "#f4f7f6" : "white",
            borderColor: state.isFocused ? "#0b6b5b" : "#cfd9d7", boxShadow: state.isFocused ? "0 0 0 1px #0b6b5b" : "none",
            borderRadius: "6px", fontSize: "13px", ":hover": { borderColor: state.isFocused ? "#0b6b5b" : "#8aa7a2" } }),
          valueContainer: base => ({ ...base, padding: "2px 8px" }),
          multiValue: base => ({ ...base, backgroundColor: "#e7f3f0", borderRadius: "4px" }),
          multiValueLabel: base => ({ ...base, color: "#174f4a", fontSize: "12px" }),
          multiValueRemove: base => ({ ...base, color: "#174f4a", ":hover": { backgroundColor: "#d4ebe6", color: "#063f39" } }),
          placeholder: base => ({ ...base, color: "#7b8f8c", fontSize: "12px" }),
          menu: base => ({ ...base, zIndex: 20, fontSize: "13px" })
        }}/>
    </Box>
    {loading && <Text fontSize="11px" color={COLORS.gray}>Carregando contas...</Text>}
    {error && <Flex gap={2} align="center" wrap="wrap">
      <Text role="alert" fontSize="11px" color={COLORS.red}>{error}</Text>
      <Button size="xs" variant="outline" onClick={() => setRetry(current => current + 1)}>
        <FiRefreshCw/> Tentar novamente
      </Button>
    </Flex>}
    <Text fontSize="11px" color={COLORS.gray} flex="1" minW="150px">
      Filtra valores realizados. Saldos bancários e cobranças pendentes continuam consolidados.
    </Text>
  </Flex>;
}
