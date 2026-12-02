import { Button, Flex, NativeSelect, Text } from "@chakra-ui/react";
import { FiChevronLeft, FiChevronRight, FiChevronsLeft, FiChevronsRight } from "react-icons/fi";
import { DEFAULT_PAGE_SIZE, getPagination, normalizePageSize, PAGE_SIZE_OPTIONS } from "../../../utils/pagination.js";

const GREEN = "#075749";
const MUTED = "#607873";
const numberLabel = value => value.toLocaleString("pt-BR");
const buttonStyles = { size: "xs", variant: "outline", color: GREEN, borderColor: "#d7e2df",
  borderRadius: "6px", minW: "30px", h: "32px", px: 2, _hover: { bg: "#e9f6f1" } };

/* EN: The size selector can be placed beside search filters or inside the footer.
   PT: O seletor de quantidade pode ficar junto à pesquisa ou no rodapé. */
export function PaginationPageSize({ pageSize = DEFAULT_PAGE_SIZE, onPageSizeChange, pageSizeOptions = PAGE_SIZE_OPTIONS, disabled = false }) {
  const size = normalizePageSize(pageSize);
  const options = [...new Set([...pageSizeOptions.map(normalizePageSize), size])];
  return <Flex align="center" gap={2} flexShrink={0}>
    <Text fontSize="11px" color={MUTED}>Exibir</Text>
    <NativeSelect.Root size="sm" w="145px" disabled={disabled || !onPageSizeChange}>
      <NativeSelect.Field aria-label="Registros por página" value={String(size)}
        onChange={event => onPageSizeChange?.(normalizePageSize(event.target.value))}
        borderColor="#d7e2df" borderRadius="6px" bg="white" color={GREEN} fontSize="12px" h="32px">
        {options.map(option => <option key={option} value={String(option)}>{option === "all" ? "Todos" : `${numberLabel(option)} por página`}</option>)}
      </NativeSelect.Field>
      <NativeSelect.Indicator/>
    </NativeSelect.Root>
  </Flex>;
}

/* EN: Controlled, presentation-only pagination for any list; no fetching or slicing here.
   PT: Paginação visual controlada para qualquer lista; sem consultas ou recortes neste componente. */
export default function Pagination({ total = 0, page = 1, pageSize = DEFAULT_PAGE_SIZE, onPageChange,
  onPageSizeChange, pageSizeOptions = PAGE_SIZE_OPTIONS, showPageSize = true, disabled = false, label = "Paginação" }) {
  const info = getPagination(total, page, pageSize);
  const navigationDisabled = disabled || !onPageChange;
  return <Flex as="nav" aria-label={label} align="center" justify="space-between" gap={3} wrap="wrap"
    bg="white" borderTop="1px solid #e1e9e7" px={3} py={3}>
    <Text role="status" aria-live="polite" fontSize="11px" color={MUTED} fontVariantNumeric="tabular-nums">
      Exibindo {numberLabel(info.firstItem)}–{numberLabel(info.lastItem)} de {numberLabel(info.totalItems)}
    </Text>
    <Flex align="center" gap={2} wrap="wrap" maxW="100%">
      {showPageSize && <PaginationPageSize pageSize={info.pageSize} onPageSizeChange={onPageSizeChange}
        pageSizeOptions={pageSizeOptions} disabled={disabled}/>}
      <Flex align="center" gap={1}>
        <Button {...buttonStyles} type="button" aria-label="Primeira página" title="Primeira página"
          disabled={navigationDisabled || !info.hasPrevious} onClick={() => onPageChange?.(1)}><FiChevronsLeft size={15}/></Button>
        <Button {...buttonStyles} type="button" aria-label="Página anterior" title="Página anterior"
          disabled={navigationDisabled || !info.hasPrevious} onClick={() => onPageChange?.(info.page - 1)}><FiChevronLeft size={15}/></Button>
        <Text fontSize="11px" color={GREEN} fontWeight="600" px={1} whiteSpace="nowrap" fontVariantNumeric="tabular-nums">
          {numberLabel(info.page)} de {numberLabel(info.totalPages)}
        </Text>
        <Button {...buttonStyles} type="button" aria-label="Próxima página" title="Próxima página"
          disabled={navigationDisabled || !info.hasNext} onClick={() => onPageChange?.(info.page + 1)}><FiChevronRight size={15}/></Button>
        <Button {...buttonStyles} type="button" aria-label="Última página" title="Última página"
          disabled={navigationDisabled || !info.hasNext} onClick={() => onPageChange?.(info.totalPages)}><FiChevronsRight size={15}/></Button>
      </Flex>
    </Flex>
  </Flex>;
}
