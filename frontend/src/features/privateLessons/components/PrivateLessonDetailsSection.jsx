import { useEffect, useId, useState } from "react";
import { Box, Flex, Text } from "@chakra-ui/react";
import { FiChevronRight } from "react-icons/fi";

/* Acesso a uma tela do diálogo, sem expandir conteúdo no resumo. */
export default function PrivateLessonDetailsSection({title,icon:Icon,description,attention=false,disabled=false,onOpen}) {
  return <Flex as="button" type="button" disabled={disabled} onClick={onOpen} w="100%" textAlign="left" align="center" gap={3} px={3} py={2} border="1px solid #dbe6e2" borderRadius="8px" cursor={disabled?"not-allowed":"pointer"} _hover={{bg:"#f3f8f6"}} _disabled={{opacity:0.6}} _focusVisible={{outline:"2px solid #09695b",outlineOffset:"2px"}}>
    <Flex w="32px" h="32px" flexShrink={0} bg="#e9f6f1" color="#075749" borderRadius="8px" align="center" justify="center"><Icon size={17}/></Flex>
    <Box flex="1" minW={0}><Text fontSize="13px" fontWeight="700" color="#173c37">{title}</Text><Text fontSize="11px" color={attention?"#795318":"#607873"} overflowWrap="anywhere">{description}</Text></Box>
    <Box color="#075749" flexShrink={0}><FiChevronRight size={17}/></Box>
  </Flex>;
}
