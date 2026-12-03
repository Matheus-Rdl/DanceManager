import { Box, Button, Dialog, Field, Flex, Portal, Text, VStack } from "@chakra-ui/react";
import { FiAlertCircle, FiX } from "react-icons/fi";
import { COLORS } from "../utils/financialPeriod.js";

export const launchInputStyle = { h: "38px", fontSize: "12px", borderColor: "#cedbd8", borderRadius: "7px" };
export function LaunchField({ label, children }) {
  return <Field.Root minW={0} gap={1}><Field.Label fontSize="11px" fontWeight="600" color="#315650">{label}</Field.Label>{children}</Field.Root>;
}
export function LaunchSummary({ title, children }) {
  return <Box bg="#f4f8f7" borderRadius="8px" p={3} minW={0}><Text fontWeight="700" fontSize="12px" color={COLORS.green} overflowWrap="anywhere">{title}</Text>{children && <Text fontSize="11px" color={COLORS.gray}>{children}</Text>}</Box>;
}

/* EN: Shared presentation only; each screen owns its business rules and API calls.
   PT: Apresentação compartilhada; cada tela mantém suas regras de negócio e chamadas da API. */
export default function FinancialLaunchDialog({ open, onClose, title, saving = false, error = "", primaryAction, children }) {
  const close = () => { if (!saving) onClose(); };
  return <Dialog.Root open={open} onOpenChange={event => { if (!event.open) close(); }} size="lg"
    scrollBehavior="inside" closeOnEscape={!saving} closeOnInteractOutside={!saving}>
    <Portal><Dialog.Backdrop/><Dialog.Positioner>
      <Dialog.Content mx={3} maxW="540px" borderRadius="12px" bg="white" minW={0}>
        <Dialog.Header px={{ base: 4, sm: 5 }} py={4} pr="54px" borderBottom="1px solid #e1e9e7">
          <Dialog.Title color={COLORS.green} fontSize="17px" fontWeight="700" overflowWrap="anywhere">{title}</Dialog.Title>
        </Dialog.Header>
        <Dialog.Body px={{ base: 4, sm: 5 }} py={4} aria-busy={saving}>
          <VStack align="stretch" gap={3}>{children}
            {error && <Flex role="alert" align="start" gap={2} bg="#fff1f1" p={3} borderRadius="8px" color="#bd3030"><Box flexShrink={0} mt="2px"><FiAlertCircle/></Box><Text fontSize="12px" overflowWrap="anywhere">{error}</Text></Flex>}
          </VStack>
        </Dialog.Body>
        <Dialog.Footer px={{ base: 4, sm: 5 }} py={3} borderTop="1px solid #e1e9e7" flexWrap="wrap" gap={2}>
          <Button type="button" size="sm" fontSize="12px" variant="outline" borderColor="#cedbd8" color={COLORS.green} onClick={close} disabled={saving}>{primaryAction ? "Voltar" : "Fechar"}</Button>
          {primaryAction && <Button type="button" size="sm" fontSize="12px" whiteSpace="normal" h="auto" minH="36px" py={2} bg={primaryAction.destructive ? "#b32f32" : COLORS.green} color="white" loading={saving} disabled={saving || primaryAction.disabled} onClick={primaryAction.onClick}>{primaryAction.label}</Button>}
        </Dialog.Footer>
        <Dialog.CloseTrigger asChild><Button type="button" aria-label="Fechar janela" size="sm" variant="ghost" position="absolute" right="9px" top="9px" disabled={saving}><FiX/></Button></Dialog.CloseTrigger>
      </Dialog.Content>
    </Dialog.Positioner></Portal>
  </Dialog.Root>;
}
