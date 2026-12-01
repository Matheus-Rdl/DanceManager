export const DEFAULT_PAGE_SIZE = 25;
export const PAGE_SIZE_OPTIONS = [25, 50, 100, "all"];

/* EN: Keep one pagination calculation for local lists and server-driven controls.
   PT: Centraliza o cálculo da paginação para listas locais e controles via servidor. */
export function normalizePageSize(value) {
  if (value === "all") return "all";
  const size = Number(value);
  return Number.isSafeInteger(size) && size > 0 ? size : DEFAULT_PAGE_SIZE;
}

export function getPagination(total, page = 1, pageSize = DEFAULT_PAGE_SIZE) {
  const count = Number(total);
  const totalItems = Number.isSafeInteger(count) && count >= 0 ? count : 0;
  const size = normalizePageSize(pageSize);
  const totalPages = size === "all" ? 1 : Math.max(1, Math.ceil(totalItems / size));
  const requestedPage = Number(page);
  const currentPage = Math.min(totalPages, Math.max(1, Number.isSafeInteger(requestedPage) ? requestedPage : 1));
  const startIndex = size === "all" ? 0 : (currentPage - 1) * size;
  const endIndex = size === "all" ? totalItems : Math.min(startIndex + size, totalItems);
  return { totalItems, pageSize: size, page: currentPage, totalPages, startIndex, endIndex,
    firstItem: totalItems ? startIndex + 1 : 0, lastItem: endIndex,
    hasPrevious: currentPage > 1, hasNext: currentPage < totalPages };
}
