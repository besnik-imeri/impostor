import { useLayoutEffect, useRef, useState } from "react";

type PageBounds = Pick<HTMLElement, "offsetTop" | "offsetHeight">;

export function readingPosition<T extends PageBounds>(pages: T[], top: number) {
  // Rounded offsets of two adjacent panels can differ by a CSS pixel.
  const page = pages.findLast((node) => node.offsetTop <= top + 1);
  if (!page) return;
  const delta = top - page.offsetTop;
  return { page, fraction: delta <= 1 ? 0 : delta / Math.max(1, page.offsetHeight) };
}

export function wheelPixels(delta: number, mode: number, height: number) {
  return delta * (mode === 1 ? 16 : mode === 2 ? height : 1);
}

// Keep native touch, wheel, focus and fragment navigation inside the glass.
// The fixed surround also accepts wheel input and page navigation keys.
export function useScreenScroll() {
  const screen = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState("top");
  useLayoutEffect(() => {
    const pane = screen.current;
    const landing = pane?.closest<HTMLElement>(".arcade-landing");
    const glass = pane?.parentElement;
    if (!pane || !landing || !glass) return;
    const controller = new AbortController();
    const { signal } = controller;
    const pages = Array.from(pane.children).filter(
      (child): child is HTMLElement => child instanceof HTMLElement
    );
    const track = glass.querySelector<HTMLElement>(".screen-track");
    const backup = landing.querySelector<HTMLElement>(".static-players");
    let position: ReturnType<typeof readingPosition<HTMLElement>>;
    let height = 0,
      total = 0;
    const update = () => {
      const { scrollHeight, clientHeight } = pane;
      if (position && (clientHeight !== height || total !== scrollHeight)) {
        const { page, fraction } = position;
        pane.scrollTo({ top: page.offsetTop + page.offsetHeight * fraction, behavior: "instant" });
      }
      height = clientHeight;
      total = scrollHeight;
      const scrollTop = pane.scrollTop;
      position = readingPosition(pages, scrollTop);
      const center = scrollTop + clientHeight * 0.46;
      const active = pages.findLast((page) => page.offsetTop <= center);
      setCurrent(active?.id ?? "top");
      track?.style.setProperty(
        "--read",
        String(scrollTop / Math.max(1, scrollHeight - clientHeight))
      );
      track?.style.setProperty("--visible", String(clientHeight / Math.max(1, scrollHeight)));
      backup?.style.setProperty("--screen-offset", -scrollTop + "px");
    };
    const inside = (event: Event) => event.target instanceof Node && pane.contains(event.target);
    landing.addEventListener(
      "wheel",
      (event) => {
        if (inside(event) || event.ctrlKey || event.shiftKey || !event.deltaY) return;
        event.preventDefault();
        pane.scrollBy({
          top: wheelPixels(event.deltaY, event.deltaMode, pane.clientHeight),
          behavior: "instant"
        });
      },
      { signal, passive: false }
    );

    // Swipes over the bezel work too. A horizontal drag still turns the model.
    let swipe: { x: number; y: number; top: number } | undefined;
    landing.addEventListener(
      "touchstart",
      (event) => {
        const point = event.touches[0];
        swipe =
          point &&
          event.touches.length === 1 &&
          !inside(event) &&
          !track?.contains(event.target as Node)
            ? { x: point.clientX, y: point.clientY, top: pane.scrollTop }
            : undefined;
      },
      { signal, passive: true }
    );
    landing.addEventListener(
      "touchmove",
      (event) => {
        const point = event.touches[0];
        if (!swipe || !point || event.touches.length !== 1) return;
        const dy = swipe.y - point.clientY;
        if (Math.abs(dy) < Math.abs(swipe.x - point.clientX)) return;
        if (event.cancelable) event.preventDefault();
        pane.scrollTo({ top: swipe.top + dy, behavior: "instant" });
      },
      { signal, passive: false }
    );

    if (track) {
      let grab = 0;
      const seek = (event: PointerEvent) => {
        const bounds = track.getBoundingClientRect();
        const at = (event.clientY - bounds.top) / bounds.height;
        pane.scrollTo({ top: at * pane.scrollHeight - grab, behavior: "instant" });
      };
      track.addEventListener(
        "pointerdown",
        (event) => {
          if (!event.isPrimary || event.button !== 0) return;
          const bounds = track.getBoundingClientRect();
          const offset =
            ((event.clientY - bounds.top) / bounds.height) * pane.scrollHeight - pane.scrollTop;
          grab = offset >= 0 && offset <= pane.clientHeight ? offset : pane.clientHeight / 2;
          track.setPointerCapture(event.pointerId);
          seek(event);
        },
        { signal }
      );
      track.addEventListener(
        "pointermove",
        (event) => {
          if (track.hasPointerCapture(event.pointerId)) seek(event);
        },
        { signal }
      );
    }
    document.addEventListener(
      "keydown",
      (event) => {
        if (
          inside(event) ||
          event.defaultPrevented ||
          event.altKey ||
          event.ctrlKey ||
          event.metaKey
        )
          return;
        if (event.key === " " && event.target instanceof Element && event.target.closest("button"))
          return;
        const page = pane.clientHeight;
        let step;
        switch (event.key) {
          case "ArrowUp":
            step = -40;
            break;
          case "ArrowDown":
            step = 40;
            break;
          case "PageUp":
            step = -page;
            break;
          case "PageDown":
            step = page;
            break;
          case " ":
            step = event.shiftKey ? -page : page;
            break;
          case "End":
            step = pane.scrollHeight;
            break;
          case "Home":
            step = -pane.scrollHeight;
            break;
          default:
            return;
        }
        event.preventDefault();
        pane.scrollBy({ top: step });
      },
      { signal }
    );
    const observer = new ResizeObserver(update);
    observer.observe(pane);
    for (const page of pages) observer.observe(page);
    pane.addEventListener("scroll", update, { signal, passive: true });
    // A cold load can reach the fragment before React mounts the sections.
    const target = pages.find((page) => page.id === window.location.hash.slice(1));
    if (target) pane.scrollTo({ top: target.offsetTop, behavior: "instant" });
    update();
    return () => {
      controller.abort();
      observer.disconnect();
    };
  }, []);
  return { screen, current };
}
