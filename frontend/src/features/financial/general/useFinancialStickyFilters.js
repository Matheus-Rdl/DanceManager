import { useLayoutEffect, useRef, useState } from "react";

/* EN: The application scrolls its content panel, not the browser window.
   PT: A aplicação rola o painel de conteúdo, não a janela do navegador. */
function findScrollContainer(element) {
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    if (/auto|scroll|overlay/.test(window.getComputedStyle(parent).overflowY)) return parent;
  }
  return window;
}

/* EN: Keep the compact controls outside normal layout so their appearance cannot move the scroll threshold.
   PT: Mantém os controles compactos fora do fluxo para que sua aparição não desloque o limite de rolagem. */
export default function useFinancialStickyFilters(tab) {
  const layoutRef = useRef(null);
  const menuRef = useRef(null);
  const filtersRef = useRef(null);
  const [compact, setCompact] = useState(false);

  useLayoutEffect(() => {
    const layout = layoutRef.current, menu = menuRef.current, filters = filtersRef.current;
    if (!layout || !menu || !filters) { setCompact(false); return; }
    const scroller = findScrollContainer(layout);
    let frame = null;
    const update = () => {
      frame = null;
      setCompact(filters.getBoundingClientRect().bottom <= menu.getBoundingClientRect().bottom + 1);
    };
    const schedule = () => { if (frame === null) frame = window.requestAnimationFrame(update); };
    update();
    scroller.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule);
    [layout, menu, filters].forEach(element => observer?.observe(element));
    if (scroller !== window) observer?.observe(scroller);
    return () => {
      scroller.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      observer?.disconnect();
      if (frame !== null) window.cancelAnimationFrame(frame);
    };
  }, [tab]);

  return { layoutRef, menuRef, filtersRef, compact: tab !== "accounts" && compact };
}
