import { useEffect, useId, useState } from "react";
import { Box, Flex, Text } from "@chakra-ui/react";
import { FiChevronDown, FiChevronUp } from "react-icons/fi";

/* Mantém o conteúdo montado para preservar formulários, conflitos e operações pendentes. */
export default function PrivateLessonDetailsSection({title,icon:Icon,description,attention=false,children}) {
  const [expanded,setExpanded]=useState(false);
  const id=useId(), open=expanded||attention;
  useEffect(()=>{if(attention)setExpanded(true);},[attention]);
  return <Box border="1px solid #dbe6e2" borderRadius="8px" minW={0}>
    <Flex as="button" type="button" id={`${id}-trigger`} aria-expanded={open} aria-controls={`${id}-panel`} disabled={attention} onClick={()=>setExpanded(v=>!v)} w="100%" textAlign="left" align="center" gap={3} px={3} py={2} borderRadius="8px" cursor={attention?"default":"pointer"} _hover={{bg:"#f3f8f6"}} _focusVisible={{outline:"2px solid #09695b",outlineOffset:"2px"}}>
      <Flex w="32px" h="32px" flexShrink={0} bg="#e9f6f1" color="#075749" borderRadius="8px" align="center" justify="center"><Icon size={17}/></Flex>
      <Box flex="1" minW={0}><Text fontSize="13px" fontWeight="700" color="#173c37">{title}</Text><Text fontSize="11px" color="#607873" overflowWrap="anywhere">{description}</Text></Box>
      <Box color="#075749" flexShrink={0}>{open?<FiChevronUp size={17}/>:<FiChevronDown size={17}/>}</Box>
    </Flex>
    <Box id={`${id}-panel`} role="region" aria-labelledby={`${id}-trigger`} hidden={!open} display={open?"block":"none"} borderTop="1px solid #e5ece9" p={3}>{children}</Box>
  </Box>;
}
