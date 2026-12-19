import { useLayoutEffect, useRef, useState } from "react";
import { Minus, Plus, Scan, Move, Orbit } from "lucide-react";
import { rotate3D, type Point, type layout } from "@/lib/memory";

type Graph = ReturnType<typeof layout>;
type Hit = { x: number; y: number; r: number; k: number; z: number; p: Point };
export function MemorySpace({
  graph,
  selected,
  pick,
  timeline,
  lists,
}: {
  graph: Graph;
  selected?: Point;
  pick: (id: string) => void;
  timeline: boolean;
  lists: { id: string; color: string }[];
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [orbit, setOrbit] = useState(false);
  const commands = useRef<{
    zoom: (factor: number) => void;
    reset: () => void;
    refresh: () => void;
  }>({
    zoom: () => {},
    reset: () => {},
    refresh: () => {},
  });
  const state = useRef({ selected, pick, orbit });
  useLayoutEffect(() => {
    state.current = { selected, pick, orbit };
    commands.current.refresh();
  }, [selected, pick, orbit]);
  useLayoutEffect(() => {
    const el = canvas.current!,
      ctx = el.getContext("2d")!;
    const { nodes, edges, periods } = graph;
    const colorByList = new Map(lists.map((l) => [l.id, l.color]));
    const palette = [...new Set(lists.map((l) => l.color))];
    const colors = new Map(
      nodes.map((p) => {
        const group =
          nodes.length && p.id.startsWith("List:")
            ? colorByList.get(p.id.slice(5))
            : undefined;
        const index = [...p.color].reduce(
          (h, c) => (h * 31 + c.charCodeAt(0)) >>> 0,
          0,
        );
        return [p, group || palette[index % palette.length] || p.color];
      }),
    );
    for (const { a, b } of edges)
      if (a.color === b.color) colors.set(a, colors.get(b)!);
    let animation = 0;
    function stopZoom() {
      cancelAnimationFrame(animation);
    }
    function smoothZoom(factor: number) {
      const focus = state.current.selected
        ? hits.get(state.current.selected)
        : undefined;
      const x = focus?.x ?? w / 2,
        y = focus?.y ?? h / 2;
      stopZoom();
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
        magnify(factor, x, y);
        return;
      }
      const start = performance.now(),
        initial = zoom;
      const target = Math.min(160, Math.max(0.16, initial * factor));
      function step(now: number) {
        const t = Math.min(1, (now - start) / 210);
        magnify(
          (initial + (target - initial) * (1 - (1 - t) ** 3)) / zoom,
          x,
          y,
        );
        if (t < 1) animation = requestAnimationFrame(step);
      }
      animation = requestAnimationFrame(step);
    }
    const offsets = new Map<Point, { x: number; y: number }>();
    let w = 0,
      h = 0,
      frame = 0,
      panX = 0,
      panY = 0,
      yaw = 0,
      pitch = 0,
      zoom = 1,
      scale = 1;
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity,
      depth = 0;
    for (const p of nodes) {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
      depth = Math.max(depth, Math.abs(p.z || 0));
    }
    const cx = (minX + maxX) / 2,
      cy = (minY + maxY) / 2;
    const distance = Math.hypot(maxX - minX, maxY - minY, depth * 2) * 2 + 180;
    const hits = new Map<Point, Hit>();
    let visible: Hit[] = [];
    let last: Point | undefined;
    function draw() {
      frame = 0;
      const { selected } = state.current;
      const nearby = new Set<Point>();
      if (selected)
        for (const { a, b } of edges) {
          if (a === selected) nearby.add(b);
          if (b === selected) nearby.add(a);
        }
      if (selected?.n)
        for (const { a, b } of edges) if (nearby.has(b)) nearby.add(a);
      ctx.clearRect(0, 0, w, h);
      scale =
        zoom *
        (timeline
          ? Math.min(1, w / 390)
          : Math.min(
              2,
              (w - 54) / (maxX - minX + 100),
              (h - 85) / (maxY - minY + 100),
            ));
      visible = [];
      for (const p of nodes) {
        const v = timeline
          ? { x: p.x, y: p.y, z: 0 }
          : rotate3D(p.x - cx, p.y - cy, p.z || 0, yaw, pitch);
        const k = (scale * distance) / (distance - v.z),
          off = offsets.get(p);
        const x =
          (timeline ? 75 : w / 2) + panX + v.x * k + (off?.x || 0) * zoom;
        const y =
          (timeline ? 160 : h / 2 - 12) + panY + v.y * k + (off?.y || 0) * zoom;
        const r = Math.max(
          p.n ? 1.35 : 3.2,
          Math.min(p.n ? 10 : 21, p.r * Math.sqrt(k) * 0.76),
        );
        const hit = { p, x, y, k, r, z: v.z };
        hits.set(p, hit);
        if (x >= -25 && x <= w + 25 && y >= -25 && y <= h + 25)
          visible.push(hit);
      }
      if (selected && selected !== last) {
        last = selected;
        const item = hits.get(selected)!;
        if (item.x < 30 || item.y < 30 || item.x > w - 30 || item.y > h - 50) {
          panX += w / 2 - item.x;
          panY += h / 2 - item.y;
          draw();
          return;
        }
      }
      last = selected;
      const style = getComputedStyle(el);
      ctx.font = "500 12px system-ui";
      ctx.textAlign = "center";
      if (timeline) {
        ctx.fillStyle = style.color;
        for (const [key, i] of periods) {
          const x = 75 + panX + i * 150 * scale;
          if (
            x > -60 &&
            x < w + 60 &&
            i % Math.max(1, Math.ceil(110 / (150 * scale))) === 0
          )
            ctx.fillText(key, x, Math.max(20, panY + 160 - 40 * scale));
        }
      }
      ctx.setLineDash([]);
      let linkIndex = 0;
      for (const e of edges) {
        // Keep a representative set of long links until the user zooms or selects.
        if (
          !selected &&
          scale < 0.35 &&
          (++linkIndex * 0.61803398875) % 1 > 1700 / edges.length
        )
          continue;
        const a = hits.get(e.a)!,
          b = hits.get(e.b)!;
        if (
          Math.max(a.x, b.x) < 0 ||
          Math.min(a.x, b.x) > w ||
          Math.max(a.y, b.y) < 0 ||
          Math.min(a.y, b.y) > h
        )
          continue;
        const lit = selected === a.p || selected === b.p;
        if (!lit && selected && !nearby.has(e.b)) continue;
        if (
          !selected &&
          edges.length > 2200 &&
          scale < 0.35 &&
          a.p.color !== b.p.color &&
          linkIndex % 6 !== 0
        )
          continue;
        ctx.globalAlpha = lit
          ? 0.95
          : selected
            ? 0.18
            : Math.max(0.055, Math.min(0.4, 14 / Math.sqrt(edges.length)));
        ctx.strokeStyle = colors.get(e.b)!;
        ctx.lineWidth = lit ? 2 : Math.min(1.3, 0.44 + e.weight * 0.25);
        ctx.setLineDash(e.inferred ? [3, 5] : []);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      visible.sort((a, b) => a.z - b.z);
      for (const { x, y, p, r, z } of visible) {
        const active = p === selected;
        ctx.globalAlpha =
          selected && !active && !nearby.has(p)
            ? 0.13
            : Math.min(
                1,
                (visible.length > 1000 && p.n ? 0.57 : 0.83) + z / distance,
              );
        ctx.fillStyle = colors.get(p)!;
        if (!p.n || active) {
          ctx.beginPath();
          ctx.arc(x, y, r + 4, 0, Math.PI * 2);
          ctx.strokeStyle = active ? style.color : ctx.fillStyle;
          ctx.lineWidth = active ? 2 : 1;
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      const labels: { x: number; y: number; w: number }[] = [];
      ctx.lineWidth = 4;
      ctx.lineJoin = "round";
      ctx.strokeStyle = style.getPropertyValue("--card").trim() || "#222";
      ctx.fillStyle = style.color;
      const candidates = visible.filter(
        (v) =>
          v.p === selected ||
          nearby.has(v.p) ||
          !v.p.n ||
          scale > 0.48 ||
          nodes.length < 15,
      );
      candidates.sort(
        (a, b) =>
          Number(b.p === selected) - Number(a.p === selected) || b.r - a.r,
      );
      for (const { x, y, p, r } of candidates) {
        if (selected && selected !== p && !nearby.has(p)) continue;
        if (labels.length > Math.min(65, (w * h) / 5400)) break;
        const text = p.label.length > 21 ? p.label.slice(0, 20) + "…" : p.label;
        const half = ctx.measureText(text).width / 2 + 5,
          ty = y + r + 19,
          tx = Math.max(half, Math.min(w - half, x));
        if (
          ty < 14 ||
          ty > h - 4 ||
          labels.some(
            (l) => Math.abs(l.x - tx) < l.w + half && Math.abs(l.y - ty) < 20,
          )
        )
          continue;
        labels.push({ x: tx, y: ty, w: half });
        ctx.strokeText(text, tx, ty);
        ctx.fillText(text, tx, ty);
      }
    }
    function render() {
      if (!frame) frame = requestAnimationFrame(draw);
    }
    function resize() {
      const ratio = Math.min(2, devicePixelRatio);
      w = el.clientWidth;
      h = el.clientHeight;
      el.width = w * ratio;
      el.height = h * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      render();
    }
    function magnify(factor: number, x = w / 2, y = h / 2) {
      const next = Math.max(0.16, Math.min(160, zoom * factor));
      panX += (x - (timeline ? 75 : w / 2) - panX) * (1 - next / zoom);
      panY += (y - (timeline ? 160 : h / 2 - 12) - panY) * (1 - next / zoom);
      zoom = next;
      render();
    }
    function wheel(e: WheelEvent) {
      if (!e.ctrlKey && !e.metaKey && !e.shiftKey) return;
      e.preventDefault();
      stopZoom();
      magnify(Math.exp(-e.deltaY * 0.008), e.offsetX, e.offsetY);
    }
    const fingers = new Map<number, { x: number; y: number }>();
    let active: Point | undefined,
      moved = false;
    function down(e: PointerEvent) {
      stopZoom();
      el.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
      moved = fingers.size > 1;
      active = undefined;
      if (moved) return;
      let best = Infinity;
      for (const v of visible) {
        const d = Math.hypot(v.x - e.offsetX, v.y - e.offsetY);
        if (
          d < Math.max(e.pointerType === "touch" ? 16 : 7, v.r + 3) &&
          d < best
        ) {
          active = v.p;
          best = d;
        }
      }
    }
    function move(e: PointerEvent) {
      const prev = fingers.get(e.pointerId);
      if (!prev) return;
      const dx = e.offsetX - prev.x,
        dy = e.offsetY - prev.y;
      if (!moved && Math.hypot(dx, dy) < 4) return;
      moved = true;
      const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
      if (other) {
        magnify(
          Math.hypot(e.offsetX - other.x, e.offsetY - other.y) /
            (Math.hypot(prev.x - other.x, prev.y - other.y) || 1),
          other.x,
          other.y,
        );
      } else if (active && !timeline) {
        const shift = (p: Point, k: number) => {
          const d = offsets.get(p) || { x: 0, y: 0 };
          offsets.set(p, {
            x: d.x + (dx * k) / zoom,
            y: d.y + (dy * k) / zoom,
          });
        };
        shift(active, 1);
        if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
          for (const { a, b } of edges) {
            if (a === active) shift(b, 0.12);
            if (b === active) shift(a, 0.23);
          }
      } else if (!timeline && (state.current.orbit || e.shiftKey)) {
        yaw += dx * 0.009;
        pitch -= dy * 0.009;
      } else {
        panX += dx;
        panY += dy;
      }
      fingers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
      render();
    }
    function up(e: PointerEvent) {
      if (!moved && active && e.type === "pointerup")
        state.current.pick(active.id);
      fingers.delete(e.pointerId);
      active = undefined;
    }
    function key(e: KeyboardEvent) {
      const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft"),
        dy = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
      if (dx || dy) {
        e.preventDefault();
        if (!timeline && (state.current.orbit || e.shiftKey)) {
          yaw += dx * 0.16;
          pitch += dy * 0.16;
        } else {
          panX -= dx * 60;
          panY -= dy * 60;
        }
        render();
      }
      if (e.key === "+" || e.key === "=") magnify(1.4);
      if (e.key === "-") magnify(1 / 1.4);
      if (e.key === "Escape") commands.current.reset();
    }
    commands.current = {
      zoom: smoothZoom,
      refresh: render,
      reset: () => {
        stopZoom();
        panX = panY = yaw = pitch = 0;
        zoom = 1;
        offsets.clear();
        state.current.pick("");
        render();
      },
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();
    el.addEventListener("wheel", wheel, { passive: false });
    el.onpointerdown = down;
    el.onpointermove = move;
    el.onpointerup = el.onpointercancel = up;
    el.onkeydown = key;
    return () => {
      stopZoom();
      observer.disconnect();
      cancelAnimationFrame(frame);
      el.removeEventListener("wheel", wheel);
      el.onpointerdown =
        el.onpointermove =
        el.onpointerup =
        el.onpointercancel =
        el.onkeydown =
          null;
    };
  }, [graph, timeline, lists]);
  return (
    <div className="memory-map" data-horizontal-interaction>
      <canvas
        ref={canvas}
        tabIndex={0}
        aria-label="Memory map. Arrow keys pan, Shift and arrows rotate, plus and minus zoom. Use the node list below to inspect."
      />
      <div className="map-tools">
        {!timeline && (
          <button
            aria-label={orbit ? "Pan" : "Rotate"}
            title={orbit ? "Pan" : "Rotate"}
            aria-pressed={orbit}
            onClick={() => setOrbit(!orbit)}
          >
            {orbit ? <Move size={18} /> : <Orbit size={18} />}{" "}
            {orbit ? "Pan" : "Rotate"}
          </button>
        )}
        <button
          aria-label="Zoom out"
          onClick={() => commands.current.zoom(1 / 1.5)}
        >
          <Minus size={17} />
        </button>
        <button aria-label="Zoom in" onClick={() => commands.current.zoom(1.5)}>
          <Plus size={17} />
        </button>
        <button
          aria-label="Reset view"
          onClick={() => commands.current.reset()}
        >
          <Scan size={17} />
        </button>
      </div>
    </div>
  );
}
