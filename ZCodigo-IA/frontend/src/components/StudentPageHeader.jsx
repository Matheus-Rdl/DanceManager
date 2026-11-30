import { Box, Button, Flex, Heading, Text } from "@chakra-ui/react";
import { FiArrowLeft } from "react-icons/fi";

/* Ação principal no padrão da tela Contratos. */
export function StudentPageAction({ children, ...props }) {
  return (
    <Button size="sm" h="36px" px={4} bg="#064e43" color="white" borderRadius="8px" fontSize="12px" fontWeight="700" _hover={{ bg: "#043f37" }} {...props}>
      {children}
    </Button>
  );
}

/* Cabeçalho das páginas do perfil, exibido antes do card do aluno. */
export default function StudentPageHeader({ title, subtitle, icon: Icon, onBack, actions }) {
  return (
    <Flex justify="space-between" align={{ base: "flex-start", md: "center" }} gap={3} wrap="wrap" w="100%" minW={0}>
      <Flex align="flex-start" minW={0} gap={{ base: 3, md: 12 }}>
        <Button onClick={onBack} alignSelf="flex-start" flexShrink={0} variant="ghost" h="34px" px="4px" color="#174f4a" fontSize="12px" fontWeight="600" borderRadius="6px">
          <FiArrowLeft /> Voltar
        </Button>
        <Flex align="center" gap={3} minW={0}>
          <Flex w="36px" h="36px" borderRadius="full" bg="#0b6b5b" color="white" align="center" justify="center" flexShrink={0}>
            <Icon size={18} />
          </Flex>
          <Box minW={0}>
            <Heading as="h1" fontSize={{ base: "16px", md: "20px" }} fontWeight="700" lineHeight="1.1" color="#062f2b">{title}</Heading>
            {subtitle && <Text fontSize="11px" color="#60777c">{subtitle}</Text>}
          </Box>
        </Flex>
      </Flex>
      {actions && <Flex gap={2} align="center" justify="flex-end" wrap="wrap" ml="auto" minW={0}>{actions}</Flex>}
    </Flex>
  );
}
