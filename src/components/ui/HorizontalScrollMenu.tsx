import React, { useRef, useState, useEffect, useCallback } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export interface HorizontalScrollMenuProps {
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
  buttonClassName?: string;
  role?: string;
  ariaLabel?: string;
  stepPx?: number;
}

/**
 * Wrapper universal para menus e barras horizontais (sub-abas, filtros, seletores).
 * Garante rolagem fluida no desktop via:
 * 1) Botões laterais (< e >) visíveis automaticamente sempre que houver overflow
 * 2) Roda do mouse vertical convertida para rolagem horizontal sem exigir Shift
 * 3) Barra de rolagem fina no desktop + arraste tátil no mobile
 */
export const HorizontalScrollMenu: React.FC<HorizontalScrollMenuProps> = ({
  children,
  className = "",
  innerClassName = "flex items-center gap-1.5",
  buttonClassName,
  role,
  ariaLabel,
  stepPx = 220,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(maxScroll > 2 && el.scrollLeft < maxScroll - 2);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    updateScrollState();
    const rafId = requestAnimationFrame(updateScrollState);
    const timeoutId = window.setTimeout(updateScrollState, 120);

    let resizeObs: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObs = new ResizeObserver(() => updateScrollState());
      resizeObs.observe(el);
      if (el.firstElementChild) {
        resizeObs.observe(el.firstElementChild);
      }
    }

    let mutationObs: MutationObserver | null = null;
    if (typeof MutationObserver !== "undefined") {
      mutationObs = new MutationObserver(() => updateScrollState());
      mutationObs.observe(el, { childList: true, subtree: true });
    }

    window.addEventListener("resize", updateScrollState);

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(timeoutId);
      resizeObs?.disconnect();
      mutationObs?.disconnect();
      window.removeEventListener("resize", updateScrollState);
    };
  }, [updateScrollState]);

  const handleScrollBy = (delta: number) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: delta, behavior: "smooth" });
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = scrollRef.current;
    if (!el || e.ctrlKey || e.metaKey || e.altKey) return;
    if (el.scrollWidth <= el.clientWidth + 2) return;
    if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || e.deltaY === 0) return;

    const delta =
      e.deltaMode === 1
        ? e.deltaY * 24
        : e.deltaMode === 2
        ? e.deltaY * Math.max(200, el.clientWidth * 0.8)
        : e.deltaY;

    const maxScroll = el.scrollWidth - el.clientWidth;
    const canMoveRight = delta > 0 && el.scrollLeft < maxScroll - 1;
    const canMoveLeft = delta < 0 && el.scrollLeft > 1;

    if (canMoveRight || canMoveLeft) {
      e.preventDefault();
      el.scrollLeft = Math.max(0, Math.min(maxScroll, el.scrollLeft + delta));
      updateScrollState();
    }
  };

  const hasOverflow = canScrollLeft || canScrollRight;
  const defaultBtnStyle =
    buttonClassName ||
    "w-7 h-7 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center shrink-0 bg-[var(--app-card)] text-[var(--app-text-muted)] hover:text-[var(--app-text)] hover:bg-[var(--app-card-secondary)] border border-[var(--app-border)] shadow-2xs transition cursor-pointer disabled:opacity-25 disabled:pointer-events-none";

  return (
    <div className={`relative flex items-center gap-1.5 min-w-0 ${className}`}>
      {hasOverflow && (
        <button
          type="button"
          onClick={() => handleScrollBy(-stepPx)}
          disabled={!canScrollLeft}
          aria-label="Rolar menu para a esquerda"
          title="Rolar para a esquerda"
          className={defaultBtnStyle}
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      )}

      <div
        ref={scrollRef}
        role={role}
        aria-label={ariaLabel}
        onScroll={updateScrollState}
        onWheel={handleWheel}
        data-horizontal-scroll-menu="true"
        className={`flex-1 min-w-0 overflow-x-auto scrollbar-none touch-pan-x ${innerClassName}`}
      >
        {children}
      </div>

      {hasOverflow && (
        <button
          type="button"
          onClick={() => handleScrollBy(stepPx)}
          disabled={!canScrollRight}
          aria-label="Rolar menu para a direita"
          title="Rolar para a direita"
          className={defaultBtnStyle}
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};
