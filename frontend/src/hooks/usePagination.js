import { useEffect, useMemo, useState } from "react";
import { DEFAULT_PAGE_SIZE, getPagination, normalizePageSize } from "../utils/pagination.js";

const EMPTY_ITEMS = [];

/* EN: Paginate an already filtered list without changing its order or totals.
   Use a stable primitive resetKey derived from filters to return to page one.
   PT: Pagina uma lista já filtrada sem alterar sua ordem ou seus totais.
   Use uma resetKey primitiva e estável derivada dos filtros para voltar à primeira página. */
export default function usePagination(items, { initialPageSize = DEFAULT_PAGE_SIZE, resetKey = "" } = {}) {
  const list = Array.isArray(items) ? items : EMPTY_ITEMS;
  const [selection, setSelection] = useState(() => ({ page: 1, pageSize: normalizePageSize(initialPageSize), resetKey }));
  const pagination = getPagination(list.length, Object.is(selection.resetKey, resetKey) ? selection.page : 1, selection.pageSize);
  const { page, pageSize, startIndex, endIndex } = pagination;

  /* EN: Clamp immediately for rendering and keep state synchronized when a filter or list changes.
     PT: Limita a página já na renderização e sincroniza o estado quando filtros ou a lista mudam. */
  useEffect(() => {
    if (!Object.is(selection.resetKey, resetKey) || selection.page !== page) {
      setSelection(current => {
        if (current !== selection) return current;
        return { ...current, page, resetKey };
      });
    }
  }, [selection, resetKey, page]);

  const pageItems = useMemo(() => list.slice(startIndex, endIndex), [list, startIndex, endIndex]);
  const setPage = nextPage => setSelection(current => ({ ...current, resetKey,
    page: getPagination(list.length, nextPage, current.pageSize).page }));
  const setPageSize = nextSize => setSelection({ page: 1, pageSize: normalizePageSize(nextSize), resetKey });
  const resetPage = () => setSelection(current => ({ ...current, page: 1, resetKey }));

  return { ...pagination, pageItems, setPage, setPageSize, resetPage };
}
