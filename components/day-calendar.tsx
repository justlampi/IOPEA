import {exportCalendar} from '@/lib/calendar-export';
import {useEffect,useId,useMemo,useState} from 'react';
import {Activity,CalendarDays,ChevronDown,ChevronLeft,ChevronRight,Download} from 'lucide-react';
import {localDate,type Entry,type List} from '@/lib/model';
import {writtenDay,importedDay,agendaDay} from '@/lib/daily';
import {CalendarActivity} from '@/components/calendar-activity';
export function DayCalendar({entries,lists,weekStart,today,renderEntry,onOpenNote,onImport,onAdd,onVisibleEntries}:{entries:Entry[];lists:List[];weekStart:string;today:string;renderEntry:(n:Entry)=>React.ReactNode;onOpenNote:(entry:Entry)=>void;onImport:()=>void;onAdd:(day:string)=>void;onVisibleEntries:(ids:string[])=>void}){
 const [day,setDay]=useState(today),[month,setMonth]=useState(()=>new Date(today+'T12:00:00')),[mode,setMode]=useState('written'),[includeDeleted,setIncludeDeleted]=useState(true);
 const [activityOpen,setActivityOpen]=useState(false),activityId=useId();
 const calendarFile=useMemo(()=>exportCalendar(entries),[entries]);
 function shiftMonth(offset:number){
  setMonth(current=>new Date(current.getFullYear(),current.getMonth()+offset,1));
 }
 function downloadCalendar(){
  if(!calendarFile)return;
  const url=URL.createObjectURL(new Blob([calendarFile],{type:'text/calendar;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=url;
  link.download='iopea-calendar.ics';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
 }
 const dateFor=(n:Entry)=>mode==='started'?n.startedDate||'':mode==='finished'&&lists.find(l=>l.id===n.listId)?.kind!=='album'?n.finishedDate||'':mode==='finished'?'':mode==='written'?writtenDay(n):mode==='journal'?n.entryDate||'':mode==='imported'?importedDay(n):mode==='deleted'?(n.deletedAt?localDate(new Date(n.deletedAt)):''):n.listId==='daily-agenda'?agendaDay(n,today):n.dueDate;
 const byDay=useMemo(()=>{const result=new Map<string,Entry[]>();for(const n of entries){if(mode!=='deleted'&&n.deletedAt&&!includeDeleted)continue;const d=dateFor(n);if(d)result.set(d,[...(result.get(d)||[]),n])}return result},[entries,lists,mode,includeDeleted,today]);
 const days=Array.from({length:42},(_,i)=>new Date(month.getFullYear(),month.getMonth(),1-((new Date(month.getFullYear(),month.getMonth(),1).getDay()+(weekStart==='sunday'?0:6))%7)+i));
 const notes=useMemo(()=>byDay.get(day)||[],[byDay,day]),unknown=entries.filter(n=>!writtenDay(n)).length;
 useEffect(()=>onVisibleEntries(notes.map(n=>n.id)),[notes,onVisibleEntries]);
 return <section className="calendar-section"><div className="calendar-toolbar"><div className="month-control"><button className="iconbutton" aria-label="Previous month" onClick={()=>shiftMonth(-1)}><ChevronLeft size={19}/></button><h2>{month.toLocaleDateString(undefined,{month:'long',year:'numeric'})}</h2><button className="iconbutton" aria-label="Next month" onClick={()=>shiftMonth(1)}><ChevronRight size={19}/></button></div><button className="textbutton" onClick={()=>{setMonth(new Date(today+'T12:00:00'));setDay(today)}}>Today</button></div><div className="calendar-modes">{[['written','Written that day'],['journal','Entry / journal date'],['started','Started reading'],['finished','Finished reading'],['scheduled','Tasks'],['deleted','Deleted that day'],['imported','Imported that day']].map(([id,name])=><button className="secondary" aria-pressed={mode===id} key={id} onClick={()=>setMode(id)}>{name}</button>)}</div>{mode!=='deleted'&&<label className="calendar-deleted-toggle"><input type="checkbox" checked={includeDeleted} onChange={e=>setIncludeDeleted(e.target.checked)}/>Include deleted notes</label>}<div className="calendar-grid">{(weekStart==='sunday'?['Sun','Mon','Tue','Wed','Thu','Fri','Sat']:['Mon','Tue','Wed','Thu','Fri','Sat','Sun']).map(d=><div className="weekday" key={d}>{d}</div>)}{days.map(d=>{const date=localDate(d),items=byDay.get(date)||[];return <button key={date} aria-label={`${date}, ${items.length} notes`} onClick={()=>setDay(date)} className={`calendar-cell ${d.getMonth()!==month.getMonth()?'outside':''} ${date===day?'selected':''} ${date===today?'today':''}`}><span>{d.getDate()}</span><div className="calendar-dots">{items.slice(0,3).map(n=><i key={n.id} style={{background:n.deletedAt?'#b5a4a8':lists.find(l=>l.id===n.listId)?.color}}/>)}</div>{items.length>0&&<small>{items.length}</small>}</button>})}</div><div className="sectionheading"><h2>{new Date(day+'T12:00:00').toLocaleDateString(undefined,{dateStyle:'medium'})} · {notes.length}</h2><button className="textbutton" onClick={()=>onAdd(day)}>Add task</button></div>{notes.length?notes.map(renderEntry):<p className="calendar-empty"><CalendarDays size={22}/>No notes in this view for this day.</p>}{mode==='written'&&unknown>0&&<p className="footnote">{unknown} older notes have no known creation date. Check Journal date or Imported that day for their available dates.</p>}<div className="data-buttons"><button className="secondary" onClick={onImport}>Import Apple Calendar (.ics)</button><button className="secondary" disabled={!calendarFile} onClick={downloadCalendar}><Download size={15}/>Export scheduled tasks (.ics)</button></div><div className="calendar-activity-disclosure"><button type="button" className="activity-toggle" aria-expanded={activityOpen} aria-controls={activityId} onClick={()=>setActivityOpen(open=>!open)}><Activity size={20}/><span>Note activity<small>Dot map and daily timeline</small></span><ChevronDown size={18}/></button><div id={activityId} hidden={!activityOpen}>{activityOpen&&<CalendarActivity month={month} selectedDay={day} entries={entries} lists={lists} onOpen={onOpenNote} onMonthChange={shiftMonth}/>}</div></div></section>
}
