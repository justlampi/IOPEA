import { useLayoutEffect, useRef, type ComponentProps } from "react";
import { ChevronDown } from "lucide-react";

import { QuickCapture } from "./quick-capture";
export function HomeWriting({widgets,...props}: ComponentProps<typeof QuickCapture> & {widgets:React.ReactNode}) {
  const stage = useRef<HTMLDivElement>(null);
  const jump = useRef<(expand: boolean) => void>(() => {});
  useLayoutEffect(() => {
    const node = stage.current!;

    const input = node.querySelector("textarea")!;
    const root = document.documentElement;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let limit = 1,
      last = window.scrollY,
      timer = 0,
      frame = 0,
      touching = false,
      direction = 0;
    function paint() {
      const y = Math.max(0, window.scrollY);

      const progress = Math.min(1, y / limit);
      node.style.setProperty("--remaining", (limit - 192) * (1 - progress) + "px");
      node.style.setProperty("--open", String(1 - progress));
      root.style.setProperty("--chrome", String(Math.min(1, progress * 3)));
      root.toggleAttribute("data-writing", progress < 0.04);
      node.toggleAttribute("data-page", progress < 0.5);
      node.style.setProperty("--progress",String(progress));
      node.toggleAttribute("data-compact", progress >= 0.998);
    }
    function measure() {
      const box = node.getBoundingClientRect();
      {
        const widgets=node.querySelector<HTMLElement>(".widget-slot")!;
        limit = Math.max(1,widgets.offsetTop);
        node.style.setProperty("--board-height",widgets.offsetHeight+"px");
        node.style.setProperty("--travel", limit + "px");
      }
      node.style.setProperty(
        "--center-shift",
        innerWidth / 2 - box.left - box.width / 2 + "px",
      );
      node.style.setProperty(
        "--keyboard",
        Math.max(
          0,
          innerHeight -
            (visualViewport?.height ?? innerHeight) -
            (visualViewport?.offsetTop ?? 0),
        ) + "px",
      );
      paint();
    }
    function cancel() {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      frame = 0;
    }
    function settle(expand: boolean) {
      cancel();
      const start = window.scrollY,
        target = expand ? 0 : limit;
      if (motion.matches || Math.abs(start - target) < 2) {
        window.scrollTo({ top: target, behavior: "instant" });
        return;
      }
      const begin = performance.now();
      function tick(now: number) {
        const t = Math.min(1, (now - begin) / 330);
        window.scrollTo({
          top: start + (target - start) * (1 - (1 - t) ** 3),
          behavior: "instant",
        });
        if (t < 1) frame = requestAnimationFrame(tick);
        else frame = 0;
      }
      frame = requestAnimationFrame(tick);
    }
    jump.current = settle;
    function scroll() {
      const y = window.scrollY;
      direction = Math.sign(y - last) || direction;
      last = y;
      paint();
      clearTimeout(timer);
      if (frame || touching || motion.matches || y <= 2 || y >= limit - 2)
        return;
      timer = window.setTimeout(() => {
        if (
          node.matches(":has(.capture-options)") ||
          document.querySelector("[role=dialog]") ||
          (input.matches(":focus") && input.scrollHeight > input.clientHeight)
        )
          return;
        if(y<60&&direction<0)settle(true);
        else if(y>limit-90&&direction>0)settle(false);
      }, 200);
    }
    function start() {
      touching = true;
      cancel();
    }
    function end() {
      touching = false;
      scroll();
    }
    function keyboard(e: KeyboardEvent) {
      cancel();
      if (e.key === "Escape" && node.contains(document.activeElement)) {
        input.blur();
        settle(false);
      }
    }
    function focus(e: FocusEvent) {
      if (
        (e.target as Element).closest(
          ".topbar,.phone-navigation,[data-slot=sidebar-container]",
        ) &&
        window.scrollY < limit
      )
        settle(false);
    }
    const resize = new ResizeObserver(measure);
    resize.observe(node);
    resize.observe(node.querySelector(".widget-slot")!);
    measure();
    window.addEventListener("scroll", scroll);
    window.addEventListener("wheel", cancel, { passive: true });
    window.addEventListener("touchstart", start, { passive: true });
    window.addEventListener("touchend", end);
    window.addEventListener("touchcancel", end);
    window.addEventListener("pointerdown", cancel);
    window.addEventListener("keydown", keyboard);
    window.addEventListener("focusin", focus);
    visualViewport?.addEventListener("resize", measure);
    return () => {
      cancel();
      resize.disconnect();
      root.removeAttribute("data-writing");
      root.style.removeProperty("--chrome");
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("wheel", cancel);
      window.removeEventListener("touchstart", start);
      window.removeEventListener("touchend", end);
      window.removeEventListener("touchcancel", end);
      window.removeEventListener("pointerdown", cancel);
      window.removeEventListener("keydown", keyboard);
      window.removeEventListener("focusin", focus);
      visualViewport?.removeEventListener("resize", measure);
    };
  }, []);
  return (
    <div ref={stage} className="writing-stage">
      <div className="widget-slot">{widgets}</div>
      <QuickCapture {...props} onExpand={() => jump.current(true)} />
      <button
        className="reveal-notes"
        aria-label="Show notes"
        onClick={() => jump.current(false)}
      >
        <ChevronDown size={22} />
      </button>
    </div>
  );
}
