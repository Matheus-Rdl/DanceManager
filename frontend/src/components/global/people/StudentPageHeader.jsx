import { Box, Button, Flex, Heading, Text } from "@chakra-ui/react";
import { FiArrowLeft } from "react-icons/fi";

/* Ação principal no padrão da tela Contratos. */
export function StudentPageAction({ children, ...props }) {
  return (
    <Button type="button" size="sm" minH="36px" h="auto" py={2} px={4} whiteSpace="normal" maxW="100%" bg="#064e43" color="white" borderRadius="8px" fontSize="12px" fontWeight="700" _hover={{ bg: "#043f37" }} {...props}>
      {children}
    </Button>
  );
}

/* Ação secundária com as mesmas dimensões da ação principal. */
export function StudentPageSecondaryAction({ children, ...props }) {
  return <Button type="button" size="sm" minH="36px" h="auto" py={2} px={4} whiteSpace="normal" maxW="100%" variant="outline" bg="white" color="#174f4a" borderColor="#cfd9d7" borderRadius="8px" fontSize="12px" fontWeight="600" _hover={{ bg: "#f3f7f6" }} {...props}>{children}</Button>;
}

/* Cabeçalho das páginas do perfil, exibido antes do card do aluno. */
export default function StudentPageHeader({ title, subtitle, icon: Icon, onBack, actions }) {
  return (
    <Flex justify="space-between" align={{ base: "flex-start", md: "center" }} gap={3} wrap="wrap" w="100%" minW={0}>
      <Flex align="flex-start" minW={0} maxW="100%" flex="1 1 260px" gap={{ base: 3, md: 12 }}>
        <Button onClick={onBack} alignSelf="flex-start" flexShrink={0} variant="ghost" h="34px" px="4px" color="#174f4a" fontSize="12px" fontWeight="600" borderRadius="6px">
          <FiArrowLeft /> Voltar
        </Button>
        <Flex align="center" gap={3} minW={0}>
          <Flex w="36px" h="36px" borderRadius="full" bg="#0b6b5b" color="white" align="center" justify="center" flexShrink={0}>
            <Icon size={18} />
          </Flex>
          <Box minW={0}>
            <Heading as="h1" fontSize={{ base: "16px", md: "20px" }} fontWeight="700" lineHeight="1.1" overflowWrap="anywhere" color="#062f2b">{title}</Heading>
            {subtitle && <Text fontSize="11px" color="#60777c" overflowWrap="anywhere">{subtitle}</Text>}
          </Box>
        </Flex>
      </Flex>
      {actions && <Flex gap={2} align="center" justify="flex-end" wrap="wrap" ml="auto" minW={0} maxW="100%">{actions}</Flex>}
    </Flex>
  );
}
