import { concepts, conceptColor } from "./concepts.ts";
import { memberships, finishedIn } from "./memberships.ts";
import { writtenDay } from "./daily.ts";
import { noteText } from "./note-features.ts";
import type { Entry, List } from "./model.ts";

export const categories = [
  "Notes",
  "Diary",
  "Habits",
  "Tasks",
  "Books",
  "Albums",
  "Archived",
  "Deleted",
];
export const defaults = {
  from: "",
  to: "",
  query: "",
  include: categories.slice(0, 6),
  links: "All",
  type: "All",
  focus: "",
  timeline: false,
  period: "Month",
  detail: 4,
};
export type Options = typeof defaults;
const stop = new Set(
  "about after again always before being could every first going great having really should still their there these think those today tomorrow very where which while would yesterday something through because other never meine heute gestern haben einen einer nicht wieder immer hatte waren werde schon etwas".split(
    " ",
  ),
);
const families = [
  "running jogging jog laufen joggen marathon",
  "cycling biking bicycle fahrrad radfahren",
  "reading books novels lesen bücher",
  "music songs concert gig musik konzert",
  "travel holiday vacation trip reise urlaub",
  "workout exercise gym training fitness",
  "hiking trekking wandern wanderung",
  "meditation meditate mindfulness meditieren",
  "painting drawing sketching zeichnen",
];
const aliases = new Map(
  families.flatMap((group) =>
    group.split(" ").map((word) => [word, group.split(" ")[0]] as const),
  ),
);
type Topic = {
  id: string;
  label: string;
  type: string;
  inferred: boolean;
  weight: number;
};
function topic(
  type: string,
  label: string,
  inferred = false,
  weight = 1,
): Topic {
  return {
    id: type + ":" + label.toLowerCase(),
    label,
    type,
    inferred,
    weight,
  };
}
const cache = new WeakMap<Entry, { text: string; tags: Topic[] }>();
function analyse(n: Entry) {
  const previous = cache.get(n);
  if (previous) return previous;
  const raw = noteText(n) + " " + n.creator,
    text = raw.toLowerCase();
  const tags = concepts(raw).map((tag) => topic("Tag", tag));
  const words = new Map<string, number>();
  for (const match of raw.matchAll(
    /\b(with|met|mit|in|near|nach|at|project|projekt) ([\p{Lu}][\p{L}-]{2,})/gu,
  )) {
    const [, prefix, name] = match;
    tags.push(
      topic(
        ["with", "met", "mit"].includes(prefix)
          ? "Person"
          : prefix.startsWith("pro")
            ? "Project"
            : "Place",
        name,
        true,
      ),
    );
  }
  const names = new Set(tags.map((t) => t.label.toLowerCase()));
  for (const word of text.match(/(?<![@\p{L}])\p{L}{3,}/gu) || []) {
    if (
      names.has(word) ||
      stop.has(word) ||
      (!aliases.has(word) && word.length < 5)
    )
      continue;
    const key = aliases.get(word) || word;
    words.set(key, (words.get(key) || 0) + 1);
  }
  for (const [key, count] of [...words]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 32))
    tags.push(topic("Concept", key, true, count));
  const value = { text, tags };
  cache.set(n, value);
  return value;
}
export function category(n: Entry, list?: List) {
  if (n.listId === "daily-habits") return "Habits";
  if (
    ["diary", "dream-journal"].includes(n.listId) ||
    ["dream", "diary"].includes(list?.layout || "")
  )
    return "Diary";
  return list?.kind === "task"
    ? "Tasks"
    : list?.kind === "book"
      ? "Books"
      : list?.kind === "album"
        ? "Albums"
        : "Notes";
}
// Entries are immutable. The notebook keeps object identity for unchanged versions.
// Warm the weak cache in short, cancellable batches on large notebooks.
export function prepareMemories(
  entries: Entry[],
  progress: (processed: number) => void,
) {
  if (!entries.length) return;
  let cursor = 0;
  function step() {
    const end = performance.now() + 8;
    do {
      const entry = entries[cursor++];
      if (
        !entry.deletedAt &&
        !entry.habitHidden &&
        !finishedIn(entry, entry.listId)
      )
        analyse(entry);
    } while (cursor < entries.length && performance.now() < end);
    progress(cursor);
    if (cursor < entries.length) timer = setTimeout(step, 0);
  }
  let timer = setTimeout(step, 0);
  return () => clearTimeout(timer);
}
export function memories(entries: Entry[], lists: List[], o: Options) {
  const lookup = new Map(
    lists.filter((l) => !l.deletedAt).map((l) => [l.id, l]),
  );
  const counts = new Map<string, number>();
  const rows = [];
  for (const n of entries) {
    const type = category(n, lookup.get(n.listId));
    if (
      !o.include.includes(type) ||
      (n.deletedAt && !o.include.includes("Deleted")) ||
      ((n.habitHidden || finishedIn(n, n.listId)) &&
        !o.include.includes("Archived"))
    )
      continue;
    const day = writtenDay(n);
    if ((o.from || o.to) && (!day || day < o.from || (o.to && day > o.to)))
      continue;
    const { tags, text } = analyse(n);
    const all = [...tags];
    for (const id of memberships(n)) {
      const l = lookup.get(id);
      if (l && id !== "inbox")
        all.push({ ...topic("List", l.name), id: "List:" + id });
    }
    const topics = [
      ...new Map(
        all
          .filter(
            (t) =>
              (o.links === "All" || t.inferred === (o.links === "Suggested")) &&
              (o.type === "All" || o.type === t.type),
          )
          .map((t) => [t.id, t]),
      ).values(),
    ];
    for (const t of topics) counts.set(t.id, 1 + (counts.get(t.id) || 0));
    rows.push({ n, type, day, text, topics });
  }
  const q = o.query.trim().toLowerCase();
  const results = rows.filter((r) => {
    r.topics = r.topics
      .filter((t) => !t.inferred || counts.get(t.id)! > 1)
      .sort(
        (a, b) =>
          Number(a.inferred) - Number(b.inferred) ||
          b.weight - a.weight ||
          counts.get(b.id)! - counts.get(a.id)!,
      );
    return (
      ((o.links === "All" && o.type === "All") || r.topics.length) &&
      (!o.focus || r.topics.some((t) => t.id === o.focus)) &&
      (!q ||
        r.text.includes(q) ||
        r.topics.some((t) => t.label.toLowerCase().includes(q)))
    );
  });
  results.sort((a, b) =>
    !a.day || !b.day
      ? Number(!a.day) - Number(!b.day)
      : (o.timeline ? 1 : -1) *
        (Date.parse(a.n.createdAt!) - Date.parse(b.n.createdAt!)),
  );
  return results;
}
export function bucket(day: string, period: string) {
  if (!day) return "Undated";
  if (period === "Week") {
    const d = new Date(day + "T12:00:00");
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return "W · " + localDay(d);
  }
  return day.slice(0, period === "Year" ? 4 : period === "Month" ? 7 : 10);
}
import { localDate as localDay } from "./model.ts";
export type Point = {
  id: string;
  label: string;
  type: string;
  x: number;
  y: number;
  z?: number;
  r: number;
  color: string;
  n?: Entry;
  day?: string;
};
export function layout(rows: ReturnType<typeof memories>, o: Options) {
  const nodes: Point[] = [],
    edges: { a: Point; b: Point; inferred: boolean; weight: number }[] = [],
    hubs = new Map<string, Point>();
  const periods = new Map<string, number>();
  let column = -1,
    line = 0;
  for (const { n, topics, type, day } of rows) {
    const key = bucket(day, o.period);
    if (!periods.has(key)) {
      periods.set(key, ++column);
      line = 0;
    }
    const preferred = topics.find((t) => t.type !== "List") || topics[0];
    const chosen = preferred
      ? [preferred, ...topics.filter((t) => t !== preferred)].slice(0, o.detail)
      : [];
    const focus = topics.find(
      (t) =>
        t.id === o.focus ||
        t.label.toLowerCase() === o.query.trim().toLowerCase(),
    );
    if (focus && !chosen.includes(focus)) chosen.unshift(focus);
    const a = {
      id: "entry:" + n.id,
      label: n.title || n.content || type,
      type,
      n,
      day,
      x: column * 150,
      y: line++ * 56,
      r: type === "Diary" ? 10 : 8,
      color: conceptColor((focus || chosen[0])?.id || type),
    };
    nodes.push(a);
    for (const t of chosen) {
      let b = hubs.get(t.id);
      if (!b) {
        b = {
          id: t.id,
          label: t.label,
          type: t.type,
          x: 0,
          y: 0,
          r: 12,
          color: conceptColor(t.id),
        };
        hubs.set(t.id, b);
        nodes.push(b);
      }
      b.r = Math.min(28, b.r + 1);
      edges.push({ a, b, inferred: t.inferred, weight: Math.min(3, t.weight) });
    }
  }
  if (o.timeline) {
    let i = 0;
    for (const b of hubs.values()) {
      b.x = (i % Math.max(3, periods.size)) * 150;
      b.y = -108 - Math.floor(i++ / Math.max(3, periods.size)) * 62;
    }
  } else if (nodes.length > 120) {
    // Pack clusters around primary topics in linear time. Secondary links pull
    // hubs towards shared members without computing pairwise node repulsion.
    const groups = new Map<string, Point[]>();
    const primary = new Map<Point, Point>();
    for (const { a, b } of edges) {
      const prev = primary.get(a);
      if (!prev || a.color === b.color) primary.set(a, b);
    }
    for (const p of nodes)
      if (p.n) {
        const hub = primary.get(p);

        const key = hub?.id || "unlinked";
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key)!.push(p);
      }
    const ordered = [...groups].sort((a, b) => b[1].length - a[1].length);
    const area = ordered.reduce((v, [, g]) => v + g.length + 4, 0);
    const width = Math.sqrt(area) * 96;
    // Place large groups first. Use a golden-angle spiral and resolve
    // collisions only among the largest clusters, independent of note count.
    let occupied = 0;
    const centers = ordered.map(([, group], i) => {
      const r = 38 * Math.sqrt(group.length + 2),
        d = Math.sqrt(occupied) * 1.25;
      occupied += r * r;
      return { x: d * Math.cos(i * 2.4), y: d * Math.sin(i * 2.4), r };
    });
    for (let k = 0; k < 12; k++)
      for (let i = 1; i < Math.min(centers.length, 120); i++)
        for (let j = 0; j < i; j++) {
          const a = centers[i],
            b = centers[j],
            dx = a.x - b.x,
            dy = a.y - b.y,
            d = Math.hypot(dx, dy) || 1;
          const f = Math.max(0, ((a.r + b.r - d) * 0.46) / d);
          a.x += dx * f;
          a.y += dy * f;
          b.x -= dx * f;
          b.y -= dy * f;
        }
    ordered.forEach(([key, group], i) => {
      const { x: cx, y: cy, r } = centers[i];
      const cz = Math.sin(i * 2.4) * width * 0.22;
      const hub = hubs.get(key);
      if (hub) Object.assign(hub, { x: cx, y: cy, z: cz });
      group.forEach((p, j) => {
        const distance = (28 + 9 * Math.sin(j * 1.7 + i)) * Math.sqrt(j + 1);
        p.x = cx + distance * Math.cos(j * 2.4);
        p.y = cy + distance * Math.sin(j * 2.4);
        p.z = cz + r * 0.6 * Math.sin(j * 3.73);
      });
    });
    const count = new Map<Point, number>();
    for (const { a, b } of edges)
      if (!groups.has(b.id)) {
        const n = (count.get(b) || 0) + 1;
        count.set(b, n);
        b.x += (a.x - b.x) / n;
        b.y += (a.y - b.y) / n;
        b.z = (b.z || 0) + ((a.z || 0) - (b.z || 0)) / n;
      }
    let i = 0;
    for (const b of count.keys()) {
      b.x += Math.cos(++i * 2.4) * Math.max(64, width * 0.075);
      b.y += Math.sin(i * 2.4) * Math.max(64, width * 0.075);
      b.z = (b.z || 0) + Math.cos(i) * 66;
    }
  } else {
    nodes.forEach((p, i) => {
      p.z = Math.sin(i * 3.73) * Math.sqrt(nodes.length) * 20;
      p.x = Math.cos(i * 2.4) * 40 * Math.sqrt(i);
      p.y = Math.sin(i * 2.4) * 40 * Math.sqrt(i);
    });
    // Reduce attraction as the layout settles. Final passes only separate nodes.
    for (let k = 0; k < 82; k++) {
      const cooling = Math.max(0, 1 - k / 60);
      for (const p of nodes) {
        p.x *= 1 - 0.022 * cooling;
        p.y *= 1 - 0.022 * cooling;
      }
      for (const { a, b } of edges) {
        const pull = (0.065 * cooling) / Math.max(1, (b.r - 12) / 4);
        const dx = (a.x - b.x) * pull,
          dy = (a.y - b.y) * pull;
        a.x -= dx;
        a.y -= dy;
        b.x += dx;
        b.y += dy;
      }
      for (let i = 0; i < nodes.length; i++)
        for (let j = 0; j < i; j++) {
          const a = nodes[i],
            b = nodes[j],
            x = a.x - b.x,
            y = a.y - b.y,
            d = Math.sqrt(x * x + y * y) || 0.01;
          const f = (Math.max(0, 43 + a.r + b.r - d) * 0.37) / d;
          a.x += x * f;
          a.y += y * f;
          b.x -= x * f;
          b.y -= y * f;
        }
    }
  }
  return { nodes, edges, periods };
}

export function rotate3D(
  x: number,
  y: number,
  z: number,
  yaw: number,
  pitch: number,
) {
  const a = x * Math.cos(yaw) - z * Math.sin(yaw),
    b = x * Math.sin(yaw) + z * Math.cos(yaw);
  return {
    x: a,
    y: y * Math.cos(pitch) - b * Math.sin(pitch),
    z: y * Math.sin(pitch) + b * Math.cos(pitch),
  };
}
