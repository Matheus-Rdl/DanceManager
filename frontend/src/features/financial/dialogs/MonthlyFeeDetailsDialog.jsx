import { Badge, Box, Button, Dialog, Flex, Heading, Portal, Text, VStack } from "@chakra-ui/react";
import { FiLock, FiPlus, FiX } from "react-icons/fi";

const money = value => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(value) || 0);
const dateBR = value => !value ? "—" : String(value).slice(0, 10).split("-").reverse().join("/");
const referenceBR = value => {
  const [year, month] = String(value || "").split("-").map(Number);
  return year && month >= 1 && month <= 12 ? new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(new Date(year, month - 1, 1)) : "—";
};
const statuses = {
  paid: ["Pago", "#14833b", "#dff5e6"], pending: ["Pendente", "#d98900", "#fff2d8"],
  overdue: ["Em atraso", "#d9343a", "#ffe2e3"], upcoming: ["A vencer", "#64748b", "#edf1f2"],
  partial: ["Parcial", "#8a5a00", "#fff3cf"], cancelled: ["Cancelada", "#718096", "#edf1f2"]
};

/* EN: Share the original fee details dialog. Registration is opt-in and never available in read-only mode.
   PT: Compartilha o dialog original de detalhes. O registro é opcional e nunca aparece no modo de consulta. */
export default function MonthlyFeeDetailsDialog({ open, onClose, fee, payments = [], loading = false,
  paymentsLoading = false, error = "", onRetry, readOnly = true, onRegisterPayment, student, plan,
  accountNames, accountWarning = "", renderPaymentActions }) {
  const balance = Math.max((Math.round(Number(fee?.amount || 0) * 100) - Math.round(Number(fee?.paidAmount || 0) * 100)) / 100, 0);
  const [statusLabel, statusColor, statusBg] = statuses[fee?.status] || ["Não informado", "#64748b", "#edf1f2"];
  return <Dialog.Root open={open} onOpenChange={event => { if (!event.open) onClose(); }} size="md" scrollBehavior="inside">
    <Portal><Dialog.Backdrop/><Dialog.Positioner>
      <Dialog.Content mx={3} maxW={readOnly ? "520px" : "430px"} borderRadius="12px">
        <Dialog.Header><Dialog.Title color="#075749">Detalhes da mensalidade</Dialog.Title></Dialog.Header>
        <Dialog.Body><VStack align="stretch" gap={3}>
          {loading && <Text role="status" fontSize="12px" color="#607873">Carregando detalhes da mensalidade...</Text>}
          {error && <Box><Text role="alert" fontSize="12px" color="#ed4a55">{error}</Text>
            {onRetry && <Button size="xs" variant="outline" mt={2} onClick={onRetry}>Tentar novamente</Button>}
          </Box>}
          {!loading && !error && fee && <>
            {student && <Box bg="#f3f6f5" borderRadius="8px" p={3}>
              <Text fontSize="13px" fontWeight="700" color="#075749">{student.name || "Aluno não identificado"}</Text>
              <Text fontSize="11px" color="#607873">{[student.mat ? `MAT: ${student.mat}` : null, plan?.name].filter(Boolean).join(" • ") || "—"}</Text>
            </Box>}
            <Flex justify="space-between" align="center" gap={2}>
              <Text fontWeight="700" color="#174f4a">{referenceBR(fee.reference)}</Text>
              <Badge bg={statusBg} color={statusColor} px={3} py={1} borderRadius="full" fontSize="10px">{statusLabel}</Badge>
            </Flex>
            <Box bg="#f3f6f5" p={3} borderRadius="8px">
              <Text fontSize="10px" color="#607873">Período da mensalidade</Text>
              <Text fontSize="11px">{dateBR(fee.periodStart)} até {dateBR(fee.periodEnd)}</Text>
            </Box>
            {[["Vencimento", dateBR(fee.dueDate)], ["Valor da mensalidade", money(fee.amount)], ["Valor pago", money(fee.paidAmount)], ["Saldo em aberto", money(balance)]].map(([label, value]) => (
              <Flex key={label} justify="space-between" borderBottom="1px solid #edf1f0" py={2} gap={2}>
                <Text fontSize="11px" color="#607873">{label}</Text><Text fontSize="11px" fontWeight="700">{value}</Text>
              </Flex>
            ))}
            <Heading fontSize="13px" color="#174f4a">Pagamentos registrados</Heading>
            {readOnly && <Text fontSize="10px" color="#607873">Histórico completo da cobrança, independentemente do período filtrado.</Text>}
            {accountWarning && <Text fontSize="10px" color="#607873">{accountWarning}</Text>}
            {paymentsLoading && <Text fontSize="11px">Carregando pagamentos...</Text>}
            {!paymentsLoading && payments.length === 0 && <Text fontSize="11px" color="#607873">Nenhum pagamento registrado.</Text>}
            {!paymentsLoading && payments.map(payment => <Box key={payment.id} p={2} border="1px solid #e2e8e7" borderRadius="8px">
              <Flex justify="space-between" align="center" gap={2}>
                <Text fontSize="12px" fontWeight="700">{money(payment.amount)}</Text>
                <Badge colorPalette={payment.status === "reversed" ? "gray" : "green"} size="sm">{payment.status === "reversed" ? "Estornado" : "Recebido"}</Badge>
              </Flex>
              <Text fontSize="10px" color="#607873">{payment.method || "—"} • {dateBR(payment.paidAt)}{accountNames ? ` • ${accountNames.get(payment.accountId) || "Conta não identificada"}` : ""}</Text>
              {payment.status === "reversed" && <Text mt={1} fontSize="10px" color="#607873">{payment.reversedAt ? `Estornado em ${dateBR(payment.reversedAt)}. ` : ""}{payment.reversalReason || "Estorno administrativo."}</Text>}
              {!readOnly && renderPaymentActions?.(payment)}
            </Box>)}
          </>}
          {readOnly && <Flex align="center" gap={2} color="#607873"><FiLock size={13}/><Text fontSize="10px">Somente consulta. Alterações disponíveis na gestão de mensalidades.</Text></Flex>}
        </VStack></Dialog.Body>
        <Dialog.Footer>
          <Button variant="outline" onClick={onClose}>Fechar</Button>
          {!readOnly && onRegisterPayment && <Button bg="#003f36" color="white" disabled={!fee || balance <= 0 || fee.status === "cancelled"} onClick={onRegisterPayment}><FiPlus/> Registrar pagamento</Button>}
        </Dialog.Footer>
        <Dialog.CloseTrigger asChild><Button aria-label="Fechar detalhes" position="absolute" top="10px" right="10px" variant="ghost" size="sm"><FiX/></Button></Dialog.CloseTrigger>
      </Dialog.Content>
    </Dialog.Positioner></Portal>
  </Dialog.Root>;
}
