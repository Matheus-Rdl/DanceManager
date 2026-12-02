import { useId } from "react";
import { Box, Button, Flex, NativeSelect, Text } from "@chakra-ui/react";
import { FiRefreshCw } from "react-icons/fi";

/* EN: Shared single-account field for actual receipts and payments; the report filter remains multi-select.
   PT: Campo compartilhado de conta única para recebimentos e pagamentos; o filtro de relatórios continua múltiplo. */
export default function FinancialAccountSelect({ selection, onChange, label = "Conta financeira", id,
  disabled = false, required = true, placeholder = "Selecione uma conta", helperText = "" }) {
  const generatedId = useId();
  const fieldId = id || `financial-account-${generatedId}`;
  const { activeAccounts, selectedAccountId, selectedAccount, loading, error, enabled, retry } = selection;
  const unavailable = !!selectedAccountId && !activeAccounts.some(account => account.id === selectedAccountId);
  const invalidMessage = !loading && !error && enabled && (unavailable
    ? "A conta original não está disponível para novos lançamentos. Selecione uma conta ativa."
    : !activeAccounts.length ? "Nenhuma conta financeira ativa cadastrada." : "");
  const message = error || invalidMessage;
  return <Box minW={0}>
    <Text as="label" htmlFor={fieldId} display="block" fontSize="12px" fontWeight="700" color="#315650" mb={1}>
      {label}{required ? " *" : ""}
    </Text>
    <NativeSelect.Root size="sm" disabled={disabled || !enabled || loading || !!error || !activeAccounts.length}>
      <NativeSelect.Field id={fieldId} value={selectedAccountId} onChange={event => onChange(event.target.value)}
        required={required} aria-invalid={!!message} aria-describedby={`${fieldId}-hint`}
        h="38px" fontSize="13px" borderColor="#cfd9d7" borderRadius="8px" bg="white" color="#075749">
        <option value="">{loading ? "Carregando contas..." : placeholder}</option>
        {unavailable && <option value={selectedAccountId} disabled>
          {selectedAccount ? `${selectedAccount.name} (inativa)` : "Conta original indisponível"}
        </option>}
        {activeAccounts.map(account => <option key={account.id} value={account.id}>{account.name}</option>)}
      </NativeSelect.Field>
      <NativeSelect.Indicator/>
    </NativeSelect.Root>
    <Box id={`${fieldId}-hint`}>
      {message && <Flex align="center" gap={2} wrap="wrap" mt={1}>
        <Text role="alert" fontSize="11px" color="#b4232b">{message}</Text>
        {error && <Button type="button" size="xs" variant="outline" disabled={disabled} onClick={retry}><FiRefreshCw/> Tentar novamente</Button>}
      </Flex>}
      {!message && helperText && <Text mt={1} fontSize="11px" color="#607873">{helperText}</Text>}
    </Box>
  </Box>;
}
