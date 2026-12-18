import { useEffect, useDeferredValue, useMemo, useRef, useState } from "react";
import {
  projectNetwork,
  type Shift,
  prepareMemories,
  categories,
  defaults,
  memories,
  layout,
  type Options,
} from "@/lib/memory";
import type { Entry, List } from "@/lib/model";
import { noteText } from "@/lib/note-features";
import { Minus, Plus, Scan, SlidersHorizontal, X } from "lucide-react";

export function MemoryNetwork(props: Parameters<typeof Explorer>[0]) {
  const { entries } = props;
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(entries.length < 500);
  useEffect(() => {
    if (ready) return;
    return prepareMemories(entries, (count) => {
      setProgress(count);
      if (count === entries.length) setReady(true);
    });
  }, [ready, entries]);
  if (!ready && entries.length >= 500)
    return (
      <label role="status">
        Reading memories on this device · {progress} / {entries.length}
        <progress value={progress} max={entries.length} />
      </label>
    );
  return <Explorer {...props} />;
}
function Explorer({
  entries,
  lists,
  options,
  setOptions,
  open,
  calendar,
}: {
  entries: Entry[];
  lists: List[];
  options: Options;
  setOptions: (o: Options) => void;
  open: (n: Entry) => void;
  calendar: (day: string, mode: string) => void;
}) {
  const o = useDeferredValue(options);
  const results = useMemo(
    () => memories(entries, lists, o),
    [entries, lists, o],
  );
  const page = Math.min(
    o.page,
    Math.max(0, Math.ceil(results.length / o.detail) - 1),
  );
  const graph = useMemo(
    () => layout(results.slice(page * o.detail, (page + 1) * o.detail), o),
    [results, page, o],
  );
  const { periods } = graph;
  const [camera, move] = useState({ x: 0, y: 0, z: 1 });
  const [offsets, setOffsets] = useState(new Map<string, Shift>());
  const [reduced, setReduced] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => setReduced(media.matches);
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  const { nodes, edges } = o.timeline
    ? graph
    : projectNetwork(graph, offsets, camera, !reduced);
  const [selection, select] = useState("");
  const current = nodes.find((p) => p.id === selection);
  const adjacent = edges
    .filter((e) => e.a === current || e.b === current)
    .map((e) => (e.a === current ? e.b : e.a));
  const related = new Set(
    edges.filter((e) => adjacent.includes(e.b)).map((e) => e.a),
  );
  if (current) related.delete(current);
  const inspector = useRef<HTMLElement>(null);

  const drag = useRef(new Map<number, Shift & { id?: string }>());
  const moved = useRef(false);
  const mapRef = useRef<SVGSVGElement>(null);
  const hasNodes = nodes.length > 0;
  useEffect(() => {
    const svg = mapRef.current;
    if (!svg) return;
    function wheel(event: WheelEvent) {
      if (!event.ctrlKey) return;
      event.preventDefault();
      zoom(Math.exp(-event.deltaY * 0.01));
    }
    svg.addEventListener("wheel", wheel, { passive: false });
    return () => svg.removeEventListener("wheel", wheel);
  }, [hasNodes]);
  function reset() {
    setOffsets(new Map());
    move({ x: 0, y: 0, z: 1 });
    select("");
  }
  function update(patch: Partial<Options>) {
    reset();
    setOptions({ ...options, page: 0, ...patch });
  }
  function zoom(factor: number) {
    move((c) => ({ ...c, z: Math.min(8, Math.max(0.4, c.z * factor)) }));
  }
  const xs = graph.nodes.map((p) => p.x),
    ys = graph.nodes.map((p) => p.y);
  const left = Math.min(...xs),
    top = Math.min(...ys),
    width = Math.max(...xs) - left + 135,
    height = Math.max(...ys) - top + 110;
  const w = Math.max(360, o.timeline ? Math.min(width, 620) : width),
    h = Math.max(330, o.timeline ? Math.min(height, 520) : height);
  const x =
    (o.timeline ? left - 68 : left + (width - w) / 2 - 68) +
    camera.x +
    (w * (1 - 1 / camera.z)) / 2;
  const y =
    (o.timeline ? -Math.min(155, -top + 50) : top + (height - h) / 2 - 55) +
    camera.y +
    (h * (1 - 1 / camera.z)) / 2;
  function choose(id: string) {
    select(id === selection ? "" : id);
    if (id !== selection)
      requestAnimationFrame(() =>
        inspector.current?.scrollIntoView({
          block: "nearest",
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "instant"
            : "smooth",
        }),
      );
  }
  function dropdown(
    label: string,
    key: "links" | "type" | "period",
    items: string[],
  ) {
    return (
      <label>
        {label}
        <select
          value={options[key]}
          onChange={(e) => update({ [key]: e.target.value })}
        >
          {items.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
    );
  }
  const n = current?.n;
  const labels: { x: number; y: number }[] = [];
  const ordered = [...nodes].sort(
    (a, b) => Number(b === current) - Number(a === current) || b.r - a.r,
  );
  return (
    <section className="memories" aria-label="Memory network">
      <div className="memory-bar">
        {["Network", "Timeline"].map((name, i) => (
          <button
            className="secondary"
            key={name}
            aria-pressed={options.timeline === !!i}
            onClick={() => update({ timeline: !!i })}
          >
            {name}
          </button>
        ))}
        {options.timeline &&
          dropdown("Group by", "period", ["Day", "Week", "Month", "Year"])}
        <button className="textbutton" onClick={() => update(defaults)}>
          Reset
        </button>
      </div>
      <div className="memory-bar">
        <label style={{ flex: 1 }}>
          Find a memory
          <input
            type="search"
            value={options.query}
            placeholder="Writing or topic"
            onChange={(e) => update({ query: e.target.value })}
          />
        </label>
        <details className="memory-filters">
          <summary className="secondary">
            <SlidersHorizontal size={15} /> Filters
          </summary>
          <div className="memory-bar">
            {["from", "to"].map((k) => (
              <label key={k}>
                {k === "from" ? "Written from" : "Through"}
                <input
                  type="date"
                  value={k === "from" ? options.from : options.to}
                  onChange={(e) => update({ [k]: e.target.value })}
                />
              </label>
            ))}
            {dropdown("Connections", "links", ["All", "Explicit", "Suggested"])}
            {dropdown("Topic type", "type", [
              "All",
              "List",
              "Tag",
              "Concept",
              "Person",
              "Place",
              "Project",
            ])}
            <label>
              Entries per page
              <select
                value={options.detail}
                onChange={(e) => update({ detail: +e.target.value })}
              >
                {[12, 24, 36, 60].map((i) => (
                  <option key={i}>{i}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="memory-bar">
            {categories.map((s) => (
              <label key={s}>
                <input
                  type="checkbox"
                  checked={options.include.includes(s)}
                  onChange={(e) =>
                    update({
                      include: e.target.checked
                        ? [...options.include, s]
                        : options.include.filter((v) => v !== s),
                    })
                  }
                />
                {s}
              </label>
            ))}
          </div>
          <small>
            Archived includes completed items and hidden habits. Keep their
            content type checked too.
          </small>
        </details>
      </div>
      <div className="memory-bar" role="status">
        {o !== options
          ? "Updating…"
          : results.length === 1
            ? "1 memory"
            : results.length + " memories"}{" "}
        {(o.from || o.to) && (
          <button onClick={() => update({ from: "", to: "" })}>
            {o.from || "Start"} – {o.to || "Now"} ×
          </button>
        )}
        {o.focus && (
          <button onClick={() => update({ focus: "" })}>Clear focus ×</button>
        )}
        {results.length > o.detail && (
          <>
            <button
              aria-label="Previous memories"
              disabled={!page}
              onClick={() => update({ page: page - 1 })}
            >
              ‹
            </button>
            {page + 1} / {Math.ceil(results.length / o.detail)}
            <button
              aria-label="Next memories"
              disabled={(page + 1) * o.detail >= results.length}
              onClick={() => update({ page: page + 1 })}
            >
              ›
            </button>
          </>
        )}
      </div>
      {!nodes.length ? (
        <p className="calendar-empty">
          {o.from && o.to && o.from > o.to
            ? "Choose an end date on or after the start."
            : entries.length
              ? "No matches. Reset filters or try a different word."
              : "Write your first note in Inbox. Use @tags to connect ideas here."}
        </p>
      ) : (
        <>
          <div className="memory-map" data-horizontal-interaction>
            <svg
              ref={mapRef}
              role="group"
              tabIndex={0}
              onKeyDown={(e) => {
                const direction: Record<string, number[]> = {
                  ArrowLeft: [-1, 0],
                  ArrowRight: [1, 0],
                  ArrowUp: [0, -1],
                  ArrowDown: [0, 1],
                };
                if (direction[e.key]) {
                  e.preventDefault();
                  const [dx, dy] = direction[e.key];
                  move((c) => ({
                    ...c,
                    x: c.x + (dx * 90) / c.z,
                    y: c.y + (dy * 90) / c.z,
                  }));
                }
                if (e.key === "Escape") reset();
              }}
              aria-label="Memories. Drag to pan, pinch or use plus and minus to zoom."
              viewBox={[x, y, w / camera.z, h / camera.z].join(" ")}
              onPointerDown={(e) => {
                moved.current = drag.current.size > 0;
                const target = (e.target as Element).closest<SVGGElement>(
                  "[data-point]",
                );
                drag.current.set(e.pointerId, {
                  x: e.clientX,
                  y: e.clientY,
                  id: o.timeline ? undefined : target?.dataset.point,
                });
                (target || e.currentTarget).setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                const prev = drag.current.get(e.pointerId);
                if (!prev || !e.buttons) return;
                if (
                  !moved.current &&
                  Math.hypot(prev.x - e.clientX, prev.y - e.clientY) < 4
                )
                  return;
                moved.current = true;
                const other = [...drag.current].find(
                  ([id]) => id !== e.pointerId,
                )?.[1];
                const scale = e.currentTarget.getScreenCTM()?.a || 1;
                if (other)
                  zoom(
                    Math.hypot(e.clientX - other.x, e.clientY - other.y) /
                      (Math.hypot(prev.x - other.x, prev.y - other.y) || 1),
                  );
                else if (prev.id) {
                  const dx = (e.clientX - prev.x) / scale,
                    dy = (e.clientY - prev.y) / scale;
                  setOffsets((old) => {
                    const next = new Map(old);
                    function shift(id: string, amount: number) {
                      const d = old.get(id);
                      next.set(id, {
                        x: (d?.x || 0) + dx * amount,
                        y: (d?.y || 0) + dy * amount,
                      });
                    }
                    shift(prev.id!, 1);
                    if (!reduced)
                      for (const { a, b } of graph.edges) {
                        if (a.id === prev.id) shift(b.id, 0.12);
                        if (b.id === prev.id) shift(a.id, 0.23);
                      }
                    return next;
                  });
                } else
                  move((c) => ({
                    ...c,
                    x: c.x + (prev.x - e.clientX) / scale,
                    y: c.y + (prev.y - e.clientY) / scale,
                  }));
                drag.current.set(e.pointerId, {
                  id: other ? undefined : prev.id,
                  x: e.clientX,
                  y: e.clientY,
                });
              }}
              onPointerUp={(e) => drag.current.delete(e.pointerId)}
              onPointerCancel={(e) => drag.current.delete(e.pointerId)}
              onPointerLeave={(e) => drag.current.delete(e.pointerId)}
            >
              {o.timeline &&
                [...periods].map(([key, i]) => (
                  <g key={key}>
                    <text x={i * 150} y={-31}>
                      {key}
                    </text>
                    <line
                      x1={i * 150}
                      x2={i * 150}
                      y1={-22}
                      y2={Math.max(...ys) + 24}
                      stroke="currentColor"
                      opacity=".16"
                    />
                  </g>
                ))}
              {edges.map(({ a, b, inferred, weight }) => (
                <line
                  key={a.id + "-" + b.id}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={b.color}
                  strokeWidth={weight + 0.5}
                  strokeDasharray={inferred ? "4 5" : undefined}
                  opacity={
                    !current
                      ? edges.length > 45
                        ? 0.18
                        : 0.38
                      : a === current || b === current
                        ? 1
                        : adjacent.includes(b)
                          ? 0.65
                          : 0.06
                  }
                />
              ))}
              {ordered.map((p) => {
                const selected = p === current,
                  dim =
                    current &&
                    !selected &&
                    !adjacent.includes(p) &&
                    !related.has(p);
                const labelY = p.y + p.r + 16;
                const show =
                  !dim &&
                  (selected ||
                    !p.n ||
                    camera.z > 1.3 ||
                    nodes.length < 14 ||
                    o.timeline ||
                    adjacent.includes(p) ||
                    related.has(p)) &&
                  (selected ||
                    !p.n ||
                    !nodes.some(
                      (other) =>
                        other !== p &&
                        Math.abs(other.x - p.x) < 60 + other.r &&
                        Math.abs(other.y - labelY) < other.r + 9,
                    )) &&
                  !labels.some(
                    (l) =>
                      Math.abs(p.x - l.x) < 110 && Math.abs(labelY - l.y) < 19,
                  );
                if (show) labels.push({ x: p.x, y: labelY });
                return (
                  <g
                    role="button"
                    data-point={p.id}
                    aria-pressed={selected}
                    aria-label={p.type + " · " + p.label}
                    tabIndex={0}
                    key={p.id}
                    transform={"translate(" + p.x + " " + p.y + ")"}
                    opacity={dim ? 0.18 : 1}
                    onClick={(e) => {
                      if (!moved.current || !e.detail) choose(p.id);
                    }}
                    onKeyDown={(e) => {
                      if (["Enter", " "].includes(e.key)) {
                        e.preventDefault();
                        choose(p.id);
                      }
                    }}
                  >
                    <title>
                      {p.type} · {p.label}
                    </title>
                    <circle
                      r={Math.max(17, p.r + 5)}
                      fill="transparent"
                      stroke={selected ? "currentColor" : "none"}
                    />
                    <circle
                      r={p.r}
                      fill={p.color}
                      fillOpacity={p.n ? 1 : 0.22}
                      stroke={p.color}
                      strokeWidth={2}
                    />
                    {p.type === "Diary" && <circle r={4} fill="var(--card)" />}
                    {show && (
                      <text y={p.r + 16}>
                        {p.label.length > 13
                          ? p.label.slice(0, 12) + "…"
                          : p.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
            <div className="map-tools">
              <button aria-label="Zoom out" onClick={() => zoom(0.8)}>
                <Minus size={17} />
              </button>
              <button aria-label="Zoom in" onClick={() => zoom(1.25)}>
                <Plus size={17} />
              </button>
              <button aria-label="Reset view" onClick={reset}>
                <Scan size={17} />
              </button>
            </div>
          </div>
          {current ? (
            <aside ref={inspector} className="memory-info">
              <button
                className="iconbutton"
                style={{ float: "right" }}
                aria-label="Close memory"
                onClick={() => select("")}
              >
                <X size={16} />
              </button>
              <small>
                {["Concept", "Person", "Place", "Project"].includes(
                  current.type,
                )
                  ? "Suggested "
                  : ""}
                {current.type} · {adjacent.length} links on this page{" "}
                {n?.deletedAt ? "· Deleted" : ""}
              </small>
              <h3>{n ? current.label.split("\n")[0] : current.label}</h3>
              {n && noteText(n) !== n.title && (
                <p>{noteText(n).slice(0, 280)}</p>
              )}
              <div className="memory-bar">
                {n ? (
                  <>
                    <button className="secondary" onClick={() => open(n)}>
                      Open original
                    </button>
                    {current.day ? (
                      <button onClick={() => calendar(current.day!, "written")}>
                        Written {current.day}
                      </button>
                    ) : (
                      "Writing date unknown"
                    )}
                    {n.entryDate && (
                      <button onClick={() => calendar(n.entryDate!, "journal")}>
                        Journal {n.entryDate}
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    className="secondary"
                    onClick={() => update({ focus: current.id, query: "" })}
                  >
                    Focus on topic
                  </button>
                )}
              </div>
              <div className="memory-bar">
                {[...adjacent, ...related].map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      choose(p.id);
                      move({
                        x: p.x - x - w / (2 * camera.z) + camera.x,
                        y: p.y - y - h / (2 * camera.z) + camera.y,
                        z: camera.z,
                      });
                    }}
                  >
                    {p.n ? p.day + " · " : p.type + " · "}
                    {p.label.slice(0, 36)}
                  </button>
                ))}
              </div>
            </aside>
          ) : (
            <p className="footnote">
              Large rings are topics. Solid lines show lists and @tags. Dashed
              lines suggest possible connections.{" "}
              {o.timeline
                ? "Drag to explore dates and topics above."
                : "Drag circles to rearrange them, drag the background to pan, or select a circle to explore."}
            </p>
          )}
        </>
      )}
    </section>
  );
}
