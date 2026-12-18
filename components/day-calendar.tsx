import { calendarIndex, sortedDay } from "@/lib/calendar-index";
import { category } from "@/lib/memory";
import { exportCalendar } from "@/lib/calendar-export";
import { useEffect, useId, useMemo, useState } from "react";
import {
  Activity,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
} from "lucide-react";
import { localDate, type Entry, type List } from "@/lib/model";
import { writtenDay } from "@/lib/daily";
import { CalendarActivity } from "@/components/calendar-activity";
type State = { day: string; mode: string; week: boolean; deleted: boolean };
export function DayCalendar({
  network,
  state,
  change,
  addNote,
  entries,
  lists,
  weekStart,
  today,
  renderEntry,
  onOpenNote,
  onImport,
  onAdd,
  onVisibleEntries,
}: {
  state: State;
  change: (s: State) => void;
  network: (from: string, to: string) => void;
  addNote: (day: string, id: string) => void;
  entries: Entry[];
  lists: List[];
  weekStart: string;
  today: string;
  renderEntry: (n: Entry) => React.ReactNode;
  onOpenNote: (entry: Entry) => void;
  onImport: () => void;
  onAdd: (day: string) => void;
  onVisibleEntries: (ids: string[]) => void;
}) {
  const { day, mode, week, deleted: includeDeleted } = state;
  const month = new Date(day + "T12:00:00");
  const setDay = (day: string) => change({ ...state, day });
  const setMode = (mode: string) => change({ ...state, mode });
  const [activityOpen, setActivityOpen] = useState(false),
    activityId = useId();
  const calendarFile = useMemo(() => exportCalendar(entries), [entries]);
  function shiftMonth(offset: number) {
    const d = new Date(month);
    d.setDate(1);
    d.setMonth(d.getMonth() + offset);
    d.setDate(
      Math.min(
        month.getDate(),
        new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(),
      ),
    );
    setDay(localDate(d));
  }
  function downloadCalendar() {
    if (!calendarFile) return;
    const url = URL.createObjectURL(
      new Blob([calendarFile], { type: "text/calendar;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "iopea-calendar.ics";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  const available = useMemo(
    () =>
      includeDeleted || mode === "deleted"
        ? entries
        : entries.filter((n) => !n.deletedAt),
    [entries, includeDeleted, mode],
  );
  const days = useMemo(
    () =>
      Array.from({ length: week ? 7 : 42 }, (_, i) => {
        const d = new Date(day + "T12:00:00");
        if (!week) d.setDate(1);
        d.setDate(
          d.getDate() -
            ((d.getDay() + (weekStart === "sunday" ? 0 : 6)) % 7) +
            i,
        );
        return d;
      }),
    [day, week, weekStart],
  );
  const byDay = useMemo(() => {
    return calendarIndex(available, lists, mode, days, today);
  }, [available, lists, mode, days, today]);
  const notes = useMemo(() => sortedDay(byDay, day), [byDay, day]);
  const unknown = available.filter((n) => !writtenDay(n)).length;
  const habits = available.filter(
    (n) =>
      n.listId === "daily-habits" &&
      ((!n.deletedAt && !n.habitHidden && writtenDay(n) <= day) ||
        n.completionDates?.includes(day)),
  );
  const done = habits.filter((n) => n.completionDates?.includes(day));
  const start = new Date(month.getFullYear(), month.getMonth(), 1),
    end = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  function shift(offset: number) {
    if (!week) return shiftMonth(offset);
    const d = new Date(month);
    d.setDate(d.getDate() + offset * 7);
    setDay(localDate(d));
  }
  useEffect(
    () => onVisibleEntries(notes.map((n) => n.id)),
    [notes, onVisibleEntries],
  );
  return (
    <section className="calendar-section">
      <div className="memory-bar">
        <button
          className="iconbutton"
          aria-label={week ? "Previous week" : "Previous month"}
          onClick={() => shift(-1)}
        >
          <ChevronLeft size={19} />
        </button>
        <label>
          Selected day
          <input
            type="date"
            value={day}
            onChange={(e) => {
              if (e.target.value) setDay(e.target.value);
            }}
          />
        </label>
        <button
          className="iconbutton"
          aria-label={week ? "Next week" : "Next month"}
          onClick={() => shift(1)}
        >
          <ChevronRight size={19} />
        </button>
        <button className="textbutton" onClick={() => setDay(today)}>
          Today
        </button>
        {["Month", "Week"].map((v, i) => (
          <button
            className="secondary"
            key={v}
            aria-pressed={week === !!i}
            onClick={() => change({ ...state, week: !!i })}
          >
            {v}
          </button>
        ))}
        <label>
          Show
          <select value={mode} onChange={(e) => setMode(e.target.value)}>
            {[
              ["overview", "Daily overview"],
              ["completed", "Completed"],
              ["written", "Written that day"],
              ["journal", "Entry / journal date"],
              ["started", "Started reading"],
              ["finished", "Finished reading"],
              ["scheduled", "Tasks"],
              ["deleted", "Deleted that day"],
              ["imported", "Imported that day"],
            ].map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        {mode !== "deleted" && (
          <label>
            <input
              type="checkbox"
              checked={includeDeleted}
              onChange={(e) => change({ ...state, deleted: e.target.checked })}
            />
            Include deleted notes
          </label>
        )}
      </div>
      <h2>
        {month.toLocaleDateString(undefined, {
          month: "long",
          year: "numeric",
        })}
      </h2>
      <div className="calendar-grid">
        {(weekStart === "sunday"
          ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
          : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
        ).map((d) => (
          <div className="weekday" key={d}>
            {d}
          </div>
        ))}
        {days.map((d) => {
          const date = localDate(d),
            items = Array.from(byDay.get(date)?.keys() || []),
            types = [
              ...new Set(
                items.map((n) =>
                  category(
                    n,
                    lists.find((l) => l.id === n.listId),
                  ),
                ),
              ),
            ];
          return (
            <button
              key={date}
              aria-pressed={day === date}
              aria-label={`${date}, ${items.length} notes`}
              onClick={() => setDay(date)}
              className={`calendar-cell ${d.getMonth() !== month.getMonth() ? "outside" : ""} ${date === day ? "selected" : ""} ${date === today ? "today" : ""}`}
            >
              <span>{d.getDate()}</span>
              <div className="calendar-dots">
                {types.slice(0, 4).map((t) => (
                  <i
                    title={t}
                    key={t}
                    style={{
                      background:
                        t === "Diary"
                          ? "#299c96"
                          : t === "Habits"
                            ? "#75ba58"
                            : t === "Tasks"
                              ? "#db9042"
                              : "#648ce4",
                    }}
                  />
                ))}
              </div>
              {items.length > 0 && <small>{items.length}</small>}
            </button>
          );
        })}
      </div>
      <div className="sectionheading">
        <h2>
          {new Date(day + "T12:00:00").toLocaleDateString(undefined, {
            dateStyle: "medium",
          })}{" "}
          · {notes.length}
        </h2>
        <button className="textbutton" onClick={() => onAdd(day)}>
          Add task
        </button>
      </div>
      <div className="memory-bar">
        <button className="secondary" onClick={() => addNote(day, "inbox")}>
          Add note
        </button>
        <button className="secondary" onClick={() => addNote(day, "diary")}>
          Add diary entry
        </button>
        <button className="textbutton" onClick={() => network(day, day)}>
          Memories written this day ↗
        </button>
        <button
          className="textbutton"
          onClick={() =>
            network(
              localDate(week ? days[0] : start),
              localDate(week ? days[6] : end),
            )
          }
        >
          Memories this {week ? "week" : "month"} ↗
        </button>
      </div>
      {mode === "overview" && habits.length > 0 && (
        <details className="day-habits">
          <summary>
            Habits · {done.length} of {habits.length} completed
          </summary>
          <div className="memory-bar">
            {habits.map((n) => (
              <button key={n.id} onClick={() => onOpenNote(n)}>
                {done.includes(n) ? "✓" : "○"} {n.title}
              </button>
            ))}
          </div>
        </details>
      )}
      {notes.length ? (
        notes.map((n) => (
          <div key={n.id}>
            {mode === "overview" && (
              <small>
                {category(
                  n,
                  lists.find((l) => l.id === n.listId),
                )}{" "}
                · {byDay.get(day)?.get(n)?.join(" · ")}
              </small>
            )}
            {renderEntry(n)}
          </div>
        ))
      ) : (
        <p className="calendar-empty">
          <CalendarDays size={22} />
          No matching entries. Add a note or choose another date.
        </p>
      )}
      {mode === "written" && unknown > 0 && (
        <p className="footnote">
          {unknown} older notes have no known creation date. Check Journal date
          or Imported that day for their available dates.
        </p>
      )}
      <div className="data-buttons">
        <button className="secondary" onClick={onImport}>
          Import Apple Calendar (.ics)
        </button>
        <button
          className="secondary"
          title={
            calendarFile ? "Download calendar" : "Add a dated task to export"
          }
          disabled={!calendarFile}
          onClick={downloadCalendar}
        >
          <Download size={15} />
          Export scheduled tasks (.ics)
        </button>
      </div>
      <div className="calendar-activity-disclosure">
        <button
          type="button"
          className="activity-toggle"
          aria-expanded={activityOpen}
          aria-controls={activityId}
          onClick={() => setActivityOpen((open) => !open)}
        >
          <Activity size={20} />
          <span>
            Note activity<small>Dot map and daily timeline</small>
          </span>
          <ChevronDown size={18} />
        </button>
        <div id={activityId} hidden={!activityOpen}>
          {activityOpen && (
            <CalendarActivity
              month={month}
              selectedDay={day}
              entries={available}
              lists={lists}
              onOpen={onOpenNote}
              onMonthChange={shiftMonth}
            />
          )}
        </div>
      </div>
    </section>
  );
}
