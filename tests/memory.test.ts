import { test } from "node:test";
import assert from "node:assert/strict";
import { freshEntry, builtinLists, localDate } from "../lib/model.ts";
import {
  projectNetwork,
  layout,
  memories,
  defaults,
  bucket,
  categories,
} from "../lib/memory.ts";
import { calendarIndex, sortedDay } from "../lib/calendar-index.ts";

const a = {
  ...freshEntry(),
  title: "jogging with Sara @exercise",
  createdAt: "2025-03-03T12:00:00",
};
const b = {
  ...freshEntry("diary"),
  title: "running with Sara @exercise",
  createdAt: "2025-02-28T13:00:00",
  entryDate: "2025-02-21",
};
test("connections distinguish explicit tags, contextual names and related terms", () => {
  const rows = memories([a, b], builtinLists, defaults);
  const { edges } = layout(rows, defaults);
  assert.equal(
    edges.filter((e) => e.inferred && e.b.label === "running").length,
    2,
  );
  assert.ok(edges.some((e) => !e.inferred && e.b.label === "@exercise"));
  assert.equal(
    memories([a, b], builtinLists, {
      ...defaults,
      type: "Person",
      query: "sara",
    }).length,
    2,
  );
  assert.ok(
    memories([a, b], builtinLists, { ...defaults, links: "Explicit" }).every(
      (r) => r.topics.every((t) => !t.inferred),
    ),
  );
  assert.equal(
    memories([a, b], builtinLists, { ...defaults, focus: "Concept:running" })
      .length,
    2,
  );
});
test("visibility, edits, restore and permanent removal recompute suggestions", () => {
  for (const patch of [
    { habitHidden: true },
    { completed: true },
    { deletedAt: "2025-03-07" },
    { completedIn: { inbox: "2025-03-07" } },
  ]) {
    const hidden = { ...a, ...patch };
    assert.equal(memories([hidden, b], builtinLists, defaults).length, 1);
    assert.equal(
      memories([hidden, b], builtinLists, { ...defaults, include: categories })
        .length,
      2,
    );
  }
  assert.equal(memories([a, b], builtinLists, defaults).length, 2);
  assert.equal(
    memories([{ ...a, title: "coffee" }, b], builtinLists, {
      ...defaults,
      links: "Suggested",
    }).length,
    0,
  );
  assert.equal(
    memories([b], builtinLists, {
      ...defaults,
      include: categories,
      query: "jogging",
    }).length,
    0,
  );
  assert.equal(
    memories([a, b], builtinLists, { ...defaults, include: ["Diary"] })[0].n,
    b,
  );
});
test("timeline uses the writing day and keeps unknown dates distinct", () => {
  const o = { ...defaults, timeline: true };
  const list = [
    a,
    { ...a, id: "old", createdAt: null, importedAt: a.createdAt },
    b,
  ];
  const rows = memories(list, builtinLists, o);
  assert.deepEqual(
    rows.map((r) => r.day),
    ["2025-02-28", "2025-03-03", ""],
  );
  assert.deepEqual(
    [...layout(rows, o).periods.keys()],
    ["2025-02", "2025-03", "Undated"],
  );
  assert.equal(
    memories(list, builtinLists, { ...o, from: "2025-02-28", to: "2025-02-28" })
      .length,
    1,
  );
  assert.equal(bucket("2025-01-01", "Week"), "W · 2024-12-30");
});
test("day overview merges actions without duplicating entries", () => {
  const day = localDate(new Date(a.createdAt));
  const habit = {
    ...freshEntry("daily-habits"),
    createdAt: null,
    completionDates: [day],
  };
  const task = {
    ...freshEntry("daily-agenda"),
    createdAt: null,
    agendaDate: "2025-02-28",
  };
  const index = calendarIndex(
    [a, b, habit, task],
    builtinLists,
    "overview",
    [new Date(a.createdAt)],
    day,
  );
  assert.deepEqual(index.get(day)?.get(habit), ["Completed"]);
  assert.deepEqual(index.get(day)?.get(task), ["Carried forward"]);
  assert.deepEqual(index.get(b.entryDate)?.get(b), ["Journal"]);
  assert.equal(sortedDay(index, day).length, 3);
});
test("large notebook keeps layout bounded and searchable", () => {
  const entries = Array.from({ length: 5000 }, (_, i) => ({
    ...a,
    id: String(i),
    title: a.title + " entry " + i,
  }));
  const rows = memories(entries, builtinLists, defaults);
  assert.equal(rows.length, 5000);
  const graph = layout(rows.slice(0, defaults.detail), defaults);
  assert.ok(graph.nodes.length <= defaults.detail * 4);
  assert.ok(graph.nodes.every((p) => Number.isFinite(p.x + p.y)));
  assert.equal(
    memories(entries, builtinLists, { ...defaults, query: "entry 4999" })
      .length,
    1,
  );
});
test("dense clusters keep their circular hit targets separate", () => {
  const group = Array.from({ length: 60 }, (_, i) => ({
    ...b,
    id: String(i),
    title: "Cycling in Berlin @trip " + i,
  }));
  const { nodes } = layout(memories(group, builtinLists, defaults), defaults);
  for (const [i, p] of nodes.entries())
    for (const other of nodes.slice(i + 1)) {
      assert.ok(
        Math.hypot(p.x - other.x, p.y - other.y) >
          Math.max(17, p.r + 5) + Math.max(17, other.r + 5),
      );
    }
});
test("drag and depth keep edges attached without changing the saved layout", () => {
  const graph = layout(memories([a, b], builtinLists, defaults), defaults);
  const { a: entry, b: topic } = graph.edges[0];
  const original = entry.x;
  const offsets = new Map([[entry.id, { x: 20, y: -10 }]]);
  const pan = { x: 100, y: 30 };
  const flat = projectNetwork(graph, offsets, pan, false);
  assert.equal(flat.edges[0].a.x, original + 20);
  assert.equal(flat.edges[0].b.y, topic.y);
  const tilted = projectNetwork(graph, offsets, pan, true);
  assert.notEqual(tilted.edges[0].b.y, topic.y);
  assert.ok(tilted.nodes.includes(tilted.edges[0].a));
  assert.equal(entry.x, original);
});
