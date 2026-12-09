import {useMemo,useState,type CSSProperties} from 'react';
import {ArrowUpRight,BarChart3,ChevronLeft,ChevronRight,Waypoints} from 'lucide-react';
import {activityCounts,activityKinds,calendarActivity,monthDays,type NoteActivity} from '@/lib/calendar-activity';
import type {Entry,List} from '@/lib/model';

const pageSize=37;
const pointSpacing=12;
const points=Array.from({length:7},(_,row)=>row-3).flatMap(row=>
 Array.from({length:7},(_,col)=>col-3).filter(col=>Math.abs(row+col)<=3).map(col=>({
  ring:Math.max(Math.abs(row),Math.abs(col),Math.abs(row+col)),
  x:50+pointSpacing*(col+row/2),
  y:50+pointSpacing*row*Math.sqrt(3)/2,
 }))
).sort((a,b)=>a.ring-b.ring||Math.atan2(a.y-50,a.x-50)-Math.atan2(b.y-50,b.x-50));
const fallbackColor='#8997bb';
const labels={written:'Written',completed:'Completed',deleted:'Deleted',imported:'Imported'};
const fullDate=(day:string)=>new Date(day+'T12:00:00').toLocaleDateString(undefined,{dateStyle:'long'});

function DotMap({notes,page,onPage,listById,onOpen}:{notes:Entry[];page:number;onPage:(page:number)=>void;listById:Map<string,List>;onOpen:(entry:Entry)=>void}){
 const pageCount=Math.ceil(notes.length/pageSize);
 const safePage=Math.min(page,Math.max(0,pageCount-1));
 const dots=notes.slice(safePage*pageSize,(safePage+1)*pageSize).map((entry,index)=>({
  entry,...points[index],color:listById.get(entry.listId)?.color||fallbackColor
 }));
 const connections=dots.flatMap((dot,index)=>{
  let closest:number|undefined;
  let distance=Infinity;
  for(let i=0;i<index;i++){
   if(dots[i].entry.listId!==dot.entry.listId)continue;
   const gap=Math.hypot(dot.x-dots[i].x,dot.y-dots[i].y);
   if(gap<distance){closest=i;distance=gap}
  }
  if(closest===undefined)return [];
  const peer=dots[closest];
  return [{id:dot.entry.id,color:dot.color,x:peer.x,y:peer.y,length:distance,angle:Math.atan2(dot.y-peer.y,dot.x-peer.x)}];
 });
 if(!dots.length)return <p className="activity-empty">No activity to map this month.</p>;
 return <>
  <div className="activity-map" role="group" aria-label="Note map, connected by list">
   {connections.map(line=><span key={line.id} className="activity-edge" aria-hidden="true" style={{
    left:`${line.x}%`,top:`${line.y}%`,width:`${line.length}%`,background:line.color,transform:`rotate(${line.angle}rad)`,
   }}/>)}
   {dots.map(dot=><button type="button" className="activity-dot" key={dot.entry.id}
    title={`${dot.entry.title} · ${listById.get(dot.entry.listId)?.name||'Archived list'}`}
    aria-label={`Open ${dot.entry.title} from ${listById.get(dot.entry.listId)?.name||'Archived list'}`}
    data-deleted={dot.entry.deletedAt?'true':undefined}
    style={{left:`${dot.x}%`,top:`${dot.y}%`,'--dot-color':dot.color} as CSSProperties}
    onClick={()=>onOpen(dot.entry)} />)}
  </div>
  {pageCount>1&&<div className="activity-pagination">
   <button type="button" className="iconbutton" aria-label="Previous notes on map" disabled={safePage===0} onClick={()=>onPage(safePage-1)}><ChevronLeft size={17}/></button>
   <span>{safePage*pageSize+1}–{Math.min((safePage+1)*pageSize,notes.length)} of {notes.length} notes</span>
   <button type="button" className="iconbutton" aria-label="Next notes on map" disabled={safePage===pageCount-1} onClick={()=>onPage(safePage+1)}><ChevronRight size={17}/></button>
  </div>}
 </>;
}

function Timeline({days,eventsByDay,initialDay,listById,onOpen}:{days:string[];eventsByDay:Map<string,NoteActivity[]>;initialDay:string;listById:Map<string,List>;onOpen:(entry:Entry)=>void}){
 const [selected,setSelected]=useState(initialDay);
 const selectedDay=days.includes(selected)?selected:days.at(-1)!;
 const maximum=Math.max(1,...Array.from(eventsByDay.values(),events=>events.length));
 const dayEvents=eventsByDay.get(selectedDay)||[];
 const byNote=new Map<string,{entry:Entry;kinds:NoteActivity['kind'][]}>();
 for(const event of dayEvents){
  const row=byNote.get(event.entry.id)||{entry:event.entry,kinds:[]};
  row.kinds.push(event.kind);
  byNote.set(event.entry.id,row);
 }
 return <>
  <div className="activity-plot">
   <div className="activity-axis" aria-hidden="true"><span>{maximum}</span><span>0</span></div>
   <div className="activity-bars" style={{'--day-count':days.length} as CSSProperties}>
    {days.map((day,index)=>{
     const events=eventsByDay.get(day)||[], counts=activityCounts(events);
     const description=activityKinds.map(kind=>`${counts[kind]} ${labels[kind].toLowerCase()}`).join(', ');
     return <button type="button" key={day} aria-pressed={day===selectedDay} aria-label={`${fullDate(day)}, ${description}`} title={`${fullDate(day)} · ${description}`} onClick={()=>setSelected(day)}>
      <span className="activity-bar-stack" style={{height:`${events.length/maximum*100}%`}} aria-hidden="true">
       {activityKinds.map(kind=>counts[kind]>0&&<i key={kind} data-event={kind} style={{flex:counts[kind]}}/>)}
      </span>
      {(index===0||index%7===0||index===days.length-1)&&<small aria-hidden="true">{index+1}</small>}
     </button>;
    })}
   </div>
  </div>
  <label className="activity-day-picker"><span>Activity on</span><select className="compact-control" value={selectedDay} onChange={event=>setSelected(event.target.value)}>
   {days.map(day=><option key={day} value={day}>{fullDate(day)} · {eventsByDay.get(day)?.length||0}</option>)}
  </select></label>
  {byNote.size>0?<ul className="activity-items">
   {[...byNote.values()].map(({entry,kinds})=>{
    const list=listById.get(entry.listId);
    return <li key={entry.id}><button type="button" onClick={()=>onOpen(entry)}>
     <i style={{background:list?.color||fallbackColor}} aria-hidden="true"/>
     <span><strong>{entry.title}</strong><small>{list?.name||'Archived list'} · {kinds.map(kind=>labels[kind]).join(', ')}</small></span>
     <ArrowUpRight size={16} aria-hidden="true"/>
    </button></li>;
   })}
  </ul>:<p className="activity-empty">No recorded activity on this day.</p>}
 </>;
}

export function CalendarActivity({month,selectedDay,entries,lists,onOpen,onMonthChange}:{month:Date;selectedDay:string;entries:Entry[];lists:List[];onOpen:(entry:Entry)=>void;onMonthChange:(offset:number)=>void}){
 const [view,setView]=useState<'map'|'timeline'>('map');
 const [listFilter,setListFilter]=useState('');
 const [page,setPage]=useState(0);
 const days=useMemo(()=>monthDays(month),[month]);
 const allEvents=useMemo(()=>calendarActivity(entries,days),[entries,days]);
 const listById=useMemo(()=>new Map(lists.map(list=>[list.id,list])),[lists]);
 const monthEvents=[...allEvents.values()].flat();
 const listIds=[...new Set(monthEvents.map(event=>event.entry.listId))];
 const activeFilter=listIds.includes(listFilter)?listFilter:'';
 const eventsByDay=activeFilter?new Map([...allEvents].map(([day,events])=>[day,events.filter(event=>event.entry.listId===activeFilter)])):allEvents;
 const events=[...eventsByDay.values()].flat();
 const counts=activityCounts(events);
 const notesById=new Map<string,Entry>();
 for(const {entry} of [...events].reverse())notesById.set(entry.id,entry);
 const notes=[...notesById.values()].sort((a,b)=>a.listId.localeCompare(b.listId));
 const lastActiveDay=[...days].reverse().find(day=>eventsByDay.get(day)?.length);
 const initialDay=eventsByDay.get(selectedDay)?.length?selectedDay:lastActiveDay||days.at(-1)!;
 return <section className="calendar-activity" aria-label="Calendar activity">
  <header className="activity-heading">
   <div className="activity-month">
    <button type="button" className="iconbutton" aria-label="Previous activity month" onClick={()=>{onMonthChange(-1);setPage(0)}}><ChevronLeft size={17}/></button>
    <h2>{month.toLocaleDateString(undefined,{month:'long',year:'numeric'})}</h2>
    <button type="button" className="iconbutton" aria-label="Next activity month" onClick={()=>{onMonthChange(1);setPage(0)}}><ChevronRight size={17}/></button>
   </div>
   {listIds.length>1&&<select className="compact-control" aria-label="Filter activity by list" value={activeFilter} onChange={event=>{setListFilter(event.target.value);setPage(0)}}>
    <option value="">All lists</option>
    {listIds.map(id=><option key={id} value={id}>{listById.get(id)?.name||'Archived list'}</option>)}
   </select>}
  </header>
  <div className="activity-totals" aria-label="Monthly activity counts">
   {activityKinds.map(kind=><div key={kind} data-event={kind}><small>{labels[kind]}</small><strong>{counts[kind]}</strong></div>)}
  </div>
  <div className="segmented activity-modes" role="group" aria-label="Activity view">
   <button type="button" aria-pressed={view==='map'} onClick={()=>setView('map')}><Waypoints size={16}/>Dot map</button>
   <button type="button" aria-pressed={view==='timeline'} onClick={()=>setView('timeline')}><BarChart3 size={16}/>Timeline</button>
  </div>
  {view==='map'?<>
   {notes.length>0&&<p className="activity-hint">Dots are linked by list. Tap a dot to open its note.</p>}
   <DotMap notes={notes} page={page} onPage={setPage} listById={listById} onOpen={onOpen}/>
   {notes.length>0&&<div className="activity-legend">{(activeFilter?[activeFilter]:listIds).map(id=><span key={id}><i style={{background:listById.get(id)?.color||fallbackColor}}/>{listById.get(id)?.name||'Archived list'}</span>)}</div>}
  </>:<Timeline key={days[0]+activeFilter} days={days} eventsByDay={eventsByDay} initialDay={initialDay} listById={listById} onOpen={onOpen}/>}
  <p className="activity-hint">Counts use recorded activity dates. Older entries without a date for an action are left out.</p>
 </section>;
}
