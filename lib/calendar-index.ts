import { calendarActivity } from "./calendar-activity.ts";
import { writtenDay, importedDay, agendaDay } from "./daily.ts";
import { localDate, type Entry, type List } from "./model.ts";
export function calendarIndex(
  available: Entry[],
  lists: List[],
  mode: string,
  days: Date[],
  today: string,
) {
  const dateFor = (n: Entry) =>
    mode === "started"
      ? n.startedDate || ""
      : mode === "finished" &&
          lists.find((l) => l.id === n.listId)?.kind !== "album"
        ? n.finishedDate || ""
        : mode === "finished"
          ? ""
          : mode === "written"
            ? writtenDay(n)
            : mode === "journal"
              ? n.entryDate || ""
              : mode === "imported"
                ? importedDay(n)
                : mode === "deleted"
                  ? n.deletedAt
                    ? localDate(new Date(n.deletedAt))
                    : ""
                  : n.listId === "daily-agenda"
                    ? agendaDay(n, today)
                    : n.dueDate;
  const result = new Map<string, Map<Entry, string[]>>();
  function add(date: string | undefined, n: Entry, reason: string) {
    if (!date) return;
    if (!result.has(date)) result.set(date, new Map());
    const group = result.get(date)!;
    group.set(n, [...(group.get(n) || []), reason]);
  }
  for (const n of available) {
    if (mode !== "overview") {
      add(dateFor(n), n, "");
      continue;
    }
    add(writtenDay(n), n, "Written");
    add(n.entryDate, n, "Journal");
    add(n.agendaDate || n.dueDate, n, "Scheduled");
    if (
      agendaDay(n, today) === today &&
      (n.agendaDate || n.dueDate) < today &&
      !n.agendaCompletedDate
    )
      add(today, n, "Carried forward");
  }
  if (mode === "overview" || mode === "completed")
    for (const [date, events] of calendarActivity(
      available,
      days.map((d) => localDate(d)),
    )) {
      for (const e of events)
        if (e.kind === "completed") add(date, e.entry, "Completed");
    }
  return result;
}
export function sortedDay(
  index: ReturnType<typeof calendarIndex>,
  day: string,
) {
  return Array.from(index.get(day)?.keys() || []).sort((a, b) =>
    (a.createdAt || "").localeCompare(b.createdAt || ""),
  );
}
