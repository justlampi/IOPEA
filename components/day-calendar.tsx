import {useDayIndicators} from "./day-indicators";
import { calendarDays, calendarIndex, sortedDay } from "@/lib/calendar-index";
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
  const days = useMemo(() => calendarDays(day,weekStart,week),[day,week,weekStart]);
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
      <div className="calendar-sheet">
       <header className="calendar-head">
        <h2 aria-live="polite">
          {month.toLocaleDateString(undefined,{month:"long"})} <span>{month.getFullYear()}</span>
        </h2>
        <div>
         <button aria-label={week ? "Previous week" : "Previous month"} onClick={() => shift(-1)}>
           <ChevronLeft size={19} />
         </button>
         <button onClick={()=>setDay(today)}>Today</button>
         <button aria-label={week ? "Next week" : "Next month"} onClick={() => shift(1)}>
           <ChevronRight size={19} />
         </button>
        </div>
       </header>
       <div className="calendar-controls">
        <div role="group" aria-label="Calendar range">
         <button aria-pressed={!week} onClick={()=>change({...state,week:false})}>Month</button>
         <button aria-pressed={week} onClick={()=>change({...state,week:true})}>Week</button>
        </div>
        <label>
          <span className="sr-only">Show</span>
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
            count=byDay.get(date)?.size??0;
          return (
            <button
              key={date}
              aria-pressed={day === date}
              aria-current={date===today?"date":undefined}
              aria-label={marker.label+", "+count+" matching entries"}
              title={marker.label}
              onClick={() => setDay(date)}
              className={`calendar-cell ${!week && d.getMonth() !== month.getMonth() ? "outside" : ""} ${date === day ? "selected" : ""} ${date === today ? "today" : ""}`}
            >
              <span className="day-number">{d.getDate()}</span>
              {marker.active&&<span className="day-marks" aria-hidden="true" style={marker.style}/>}
              {count>0&&<small aria-hidden="true">{count}</small>}
            </button>
          );
        })}
       </div>
       <details className="day-key"><summary>Calendar colors</summary>
        <p>On active days, the four dots show happiness, notes written, diary and daily tasks completed, from left to right.</p>
        <p>Purple means unrated. Gray means no activity. Teal marks a diary entry. The remaining colors run from red to green as ratings or counts rise. The small number counts entries matching your filter.</p>
       </details>
      </div>
      <div className="selected-day" aria-live="polite">
        <h2>{month.toLocaleDateString(undefined,{weekday:"long",month:"short",day:"numeric"})}</h2>
        <span>{notes.length} {notes.length===1?"entry":"entries"}</span>
      </div>
      <div className="calendar-write">
        <button className="primary" onClick={() => addNote(day,"inbox")}>Add note</button>
        <button className="secondary" onClick={() => addNote(day,"diary")}>Add diary entry</button>
      </div>
      <GoogleDay day={day}/>
      <CheckIn key={day} day={day} entries={entries} save={save}/>
      {mode === "overview" && habits.length > 0 && (
        <details className="day-habits day-check">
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
