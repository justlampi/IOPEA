import { useEffect, useDeferredValue, useMemo, useRef, useState } from "react";
import {
  prepareMemories,
  categories,
  defaults,
  memories,
  layout,
  type Options,
} from "@/lib/memory";
import type { Entry, List } from "@/lib/model";
import { noteText } from "@/lib/note-features";
import { MemorySpace } from "./memory-space";
import { WordStats } from "./word-stats";
import { SlidersHorizontal, X } from "lucide-react";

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
  const [browse, setBrowse] = useState(false);
  const [stats, setStats] = useState(false);
  const graph = useMemo(() => layout(results, o), [results, o]);
  const { nodes, edges } = graph;
  const sample = useMemo(() => results.map((r) => r.n), [results]);
  const [selection, select] = useState("");
  const current = nodes.find((p) => p.id === selection);
  const adjacent = edges
    .filter((e) => e.a === current || e.b === current)
    .map((e) => (e.a === current ? e.b : e.a));
  const neighbors = new Set(adjacent);
  const related = new Set(
    edges.filter((e) => neighbors.has(e.b)).map((e) => e.a),
  );
  if (current) related.delete(current);
  const inspector = useRef<HTMLElement>(null);

  function update(patch: Partial<Options>) {
    select("");
    setOptions({ ...options, ...patch });
  }
  function choose(id: string) {
    select(id === selection ? "" : id);
    if (id && id !== selection)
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
  return (
    <section className="memories" aria-label="Memory network">
      <div className="memory-bar">
        {["Network", "Timeline"].map((name, i) => (
          <button
            className="secondary"
            key={name}
            aria-pressed={!stats && options.timeline === !!i}
            onClick={() => {
              setStats(false);
              update({ timeline: !!i });
            }}
          >
            {name}
          </button>
        ))}
        <button
          className="secondary"
          aria-pressed={stats}
          onClick={() => setStats(true)}
        >
          Words
        </button>
        {!stats &&
          options.timeline &&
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
              Connections per entry
              <select
                value={options.detail}
                onChange={(e) => update({ detail: +e.target.value })}
              >
                <option value="1">Overview</option>
                <option value="4">Balanced</option>
                <option value="10">Detailed</option>
              </select>
            </label>{" "}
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
      </div>
      {stats ? (
        <WordStats
          entries={sample}
          find={(query) => {
            setStats(false);
            update({ query });
          }}
        />
      ) : !nodes.length ? (
        <p className="calendar-empty">
          {o.from && o.to && o.from > o.to
            ? "Choose an end date on or after the start."
            : entries.length
              ? "No matches. Reset filters or try a different word."
              : "Write your first note in Inbox. Use @tags to connect ideas here."}
        </p>
      ) : (
        <>
          <MemorySpace
            graph={graph}
            timeline={o.timeline}
            lists={lists}
            selected={current}
            pick={choose}
          />
          <details
            className="node-picker"
            onToggle={(e) => setBrowse(e.currentTarget.open)}
          >
            <summary>Browse all nodes · {nodes.length}</summary>
            <label>
              Inspect a node
              <select
                value={current?.id || ""}
                onChange={(e) => choose(e.target.value)}
              >
                <option value="">Choose a note or topic</option>
                {browse &&
                  nodes.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.type} · {p.label.slice(0, 80)}
                    </option>
                  ))}
              </select>
            </label>
          </details>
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
                {current.type} · {adjacent.length} links{" "}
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
                {[...adjacent, ...related].slice(0, 60).map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      choose(p.id);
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
              Rings are topics. Solid lines show lists and @tags. Dashed lines
              suggest possible connections.{" "}
              {o.timeline
                ? "Drag to explore dates and topics above."
                : "Drag nodes to move them. Switch Pan to Rotate or hold Shift while dragging. Pinch or Ctrl-scroll to zoom."}
            </p>
          )}
        </>
      )}
    </section>
  );
}
