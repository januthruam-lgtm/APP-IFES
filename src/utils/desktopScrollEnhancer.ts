/**
 * Melhora a rolagem horizontal no desktop com roda do mouse (Mouse Wheel)
 * Quando o cursor está sobre uma barra/menu horizontal rolável (ex.: sub-abas,
 * seletores de matéria, carrosséis de cartas ou filtros), o scroll vertical da
 * roda do mouse move o conteúdo para os lados sem exigir Shift+Scroll.
 */

const INTERACTIVE_SCROLL_IGNORE_SELECTOR = [
  "canvas",
  "[data-no-wheel-horizontal]",
  "[data-pet-3d]",
].join(",");

function normalizeWheelDeltaY(e: WheelEvent, clientWidth: number): number {
  if (e.deltaMode === 1) return e.deltaY * 24; // DOM_DELTA_LINE
  if (e.deltaMode === 2) return e.deltaY * Math.max(200, clientWidth * 0.8); // DOM_DELTA_PAGE
  return e.deltaY;
}

function isHorizontallyScrollableStrip(el: HTMLElement, shiftPressed: boolean): boolean {
  const style = window.getComputedStyle(el);
  const overflowX = style.overflowX;
  if (overflowX !== "auto" && overflowX !== "scroll" && overflowX !== "overlay") {
    return false;
  }

  // Precisa realmente ter conteúdo transbordando horizontalmente
  if (el.scrollWidth <= el.clientWidth + 2) {
    return false;
  }

  // Se o próprio container também tiver barra de rolagem vertical independente,
  // só converte para horizontal quando Shift estiver pressionado.
  const overflowY = style.overflowY;
  const isVerticallyScrollable =
    (overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay") &&
    el.scrollHeight > el.clientHeight + 4;

  if (isVerticallyScrollable && !shiftPressed) {
    return false;
  }

  return true;
}

export function installDesktopScrollEnhancer(): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => {};
  }

  const handleWheel = (e: WheelEvent) => {
    // Respeita handlers específicos já acionados ou zoom do navegador (Ctrl/Meta + Scroll)
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.deltaY === 0) return;

    // Quando o movimento horizontal nativo (trackpad) já é dominante, não interfere
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;

    const target = e.target as HTMLElement | null;
    if (!target || typeof target.closest !== "function") return;
    if (target.closest(INTERACTIVE_SCROLL_IGNORE_SELECTOR)) return;

    let current: HTMLElement | null = target;
    while (current && current !== document.body && current !== document.documentElement) {
      if (isHorizontallyScrollableStrip(current, e.shiftKey)) {
        const delta = normalizeWheelDeltaY(e, current.clientWidth);
        const maxScrollLeft = current.scrollWidth - current.clientWidth;

        const canScrollRight = delta > 0 && current.scrollLeft < maxScrollLeft - 1;
        const canScrollLeft = delta < 0 && current.scrollLeft > 1;

        if (canScrollRight || canScrollLeft) {
          e.preventDefault();
          current.scrollLeft = Math.max(0, Math.min(maxScrollLeft, current.scrollLeft + delta));
          return;
        }
        // Já atingiu a borda esquerda/direita: permite que o scroll vertical continue na página
        return;
      }
      current = current.parentElement;
    }
  };

  window.addEventListener("wheel", handleWheel, { passive: false });
  return () => {
    window.removeEventListener("wheel", handleWheel);
  };
}
