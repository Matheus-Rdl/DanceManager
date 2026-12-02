import { Box, Flex, Heading, HStack, Text } from "@chakra-ui/react";
import { FiArrowDownRight, FiArrowUpRight, FiMinus } from "react-icons/fi";
import { COLORS } from "../../utils/financialPeriod.js";

/* EN: Keep the existing Overview and Receipts appearances while sharing the card layout.
   PT: Preserva a aparência da Visão Geral e dos Recebimentos, compartilhando a estrutura do card. */
const COMPACT_TONES = {
  green: { accent: "#075749", background: "#eff9f3", icon: "#0a7650" },
  neutral: { accent: "#075749", background: "#f1f6f4", icon: "#075749" },
  success: { accent: "#168559", background: "#eaf8f0", icon: "#168559" },
  warning: { accent: "#a86c00", background: "#fff7e7", icon: "#b47800" },
  danger: { accent: "#b82c32", background: "#fff0f0", icon: "#c4363c" }
};
const RECEIPT_TONES = {
  ...COMPACT_TONES,
  neutral: { accent: "#075749", background: "#eff6f3", icon: "#075749" },
  danger: { accent: "#ed4a55", background: "#fff0f0", icon: "#ed4a55" }
};

/* EN: The parent owns formatting and comparison calculations; lowerIsBetter controls only the trend color.
   PT: A tela controla formatação e cálculo da comparação; lowerIsBetter define apenas a cor da tendência. */
export default function FinancialStatCard({ icon: Icon, title, value, caption, comparison,
  variant = "compact", tone, lowerIsBetter }) {
  const receipt = variant === "receipt";
  const tones = receipt ? RECEIPT_TONES : COMPACT_TONES;
  const selectedTone = tone || (receipt ? "neutral" : "green");
  const style = tones[selectedTone] || tones[receipt ? "neutral" : "green"];
  const direction = comparison?.direction || 0;
  const neutral = comparison?.neutral ?? direction === 0;
  const favorable = (lowerIsBetter ?? selectedTone === "danger") ? direction < 0 : direction > 0;
  const DetailIcon = direction > 0 ? FiArrowUpRight : direction < 0 ? FiArrowDownRight : FiMinus;
  const comparisonColor = neutral ? COLORS.gray : favorable ? "#128153" : "#c42c32";
  const IconContainer = receipt ? Flex : Box;
  const iconLayout = receipt ? { align: "center", justify: "center" } :
    { display: "flex", alignItems: "center", justifyContent: "center" };
  return <Box bg={`linear-gradient(145deg, #ffffff 65%, ${style.background} 125%)`}
    border="1px solid #e1e9e7" borderRadius="12px" p={{ base: 3, md: 4 }} minW={0}
    boxShadow="0 3px 12px rgba(7,63,51,0.04)">
    <HStack gap={2} mb={3} align="center">
      <IconContainer flexShrink={0} w={receipt ? "30px" : "29px"} h={receipt ? "30px" : "29px"}
        {...iconLayout} borderRadius="full" color={style.icon} bg={style.background}><Icon size={17} /></IconContainer>
      <Text fontSize={{ base: "11px", md: "12px" }} fontWeight="600" lineHeight="1.35" color="#213b33">{title}</Text>
    </HStack>
    <Heading {...(receipt ? { as: "p", fontVariantNumeric: "tabular-nums" } : {})}
      fontSize={{ base: "18px", md: "21px" }} color={style.accent} fontWeight="800" lineHeight={receipt ? "1.2" : "1.15"}>{value}</Heading>
    {comparison && <HStack mt={2} gap={1} align="center" color={comparisonColor}>
      {!neutral && <Box flexShrink={0}><DetailIcon size={14} /></Box>}
      <Text fontSize={{ base: "10px", md: "11px" }} fontWeight={neutral ? "500" : "600"} lineHeight="1.4">{comparison.label}</Text>
    </HStack>}
    {caption && <Text mt={2} fontSize="10px" color={COLORS.gray} lineHeight={receipt ? "1.5" : "1.45"}>{caption}</Text>}
  </Box>;
}
