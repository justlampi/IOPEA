import {useDayIndicators} from "./day-indicators";
import { calendarIndex, sortedDay } from "@/lib/calendar-index";
import { category } from "@/lib/memory";
import { exportCalendar } from "@/lib/calendar-export";
import { useEffect, useMemo } from "react";
import {

  CalendarDays,

  ChevronLeft,
  ChevronRight,
  Download,
} from "lucide-react";
import { localDate, type Entry, type List } from "@/lib/model";
import { writtenDay } from "@/lib/daily";
import { CheckIn, GoogleDay } from "./calendar-extras";
type State = { day: string; mode: string; week: boolean; deleted: boolean };
export function DayCalendar({
  save,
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

  onVisibleEntries,
}: {
  state: State;
  change: (s: State) => void;
  save: (entry: Entry) => Promise<Entry>;
  addNote: (day: string, id: string) => void;
  entries: Entry[];
  lists: List[];
  weekStart: string;
  today: string;
  renderEntry: (n: Entry) => React.ReactNode;
  onOpenNote: (entry: Entry) => void;
  onImport: () => void;

  onVisibleEntries: (ids: string[]) => void;
}) {
  const { day, mode, week, deleted: includeDeleted } = state;
  const indicators=useDayIndicators(entries,today);
  const month = new Date(day + "T12:00:00");
  const setDay = (day: string) => change({ ...state, day });
  const setMode = (mode: string) => change({ ...state, mode });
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
        <button
          className="iconbutton"
          aria-label={week ? "Next week" : "Next month"}
          onClick={() => shift(1)}
        >
          <ChevronRight size={19} />
        </button>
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
            marker=indicators(date),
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
              aria-label={marker.label}
              onClick={() => setDay(date)}
              className={`calendar-cell ${d.getMonth() !== month.getMonth() ? "outside" : ""} ${date === day ? "selected" : ""} ${date === today ? "today" : ""}`}
            >
              <span className="day-number" style={marker.style}>{d.getDate()}</span>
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
      <details className="day-key"><summary>Calendar colors</summary>
       <p>Top left · Happiness　 Top right · Notes written</p>
       <p>Bottom left · Diary　 Bottom right · Daily tasks done</p>
       <p>Red means low or missing. Green means a high rating, your highest daily count, or a diary entry. Purple means no happiness rating. The other corners stay blank on future days.</p>
      </details>
      <div className="sectionheading">
        <h2>
          {new Date(day + "T12:00:00").toLocaleDateString(undefined, {
            dateStyle: "medium",
          })}{" "}
          · {notes.length}
        </h2>
      </div>
      <GoogleDay day={day}/>
      <CheckIn key={day} day={day} entries={entries} save={save}/>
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
      <div className="calendar-write">
        <button className="primary" onClick={() => addNote(day,"inbox")}>Add note</button>
        <button className="secondary" onClick={() => addNote(day,"diary")}>Add diary entry</button>
      </div>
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
      <div className="calendar-files">
        <button className="secondary" onClick={onImport}>
          Import calendar (.ics)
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
          Export tasks (.ics)
        </button>
      </div>
    </section>
  );
}
