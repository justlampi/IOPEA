import {completeAgenda} from "./daily.ts";
import {finishedIn,memberships,setFinished} from "./memberships.ts";
import {toggleHabit} from "./note-features.ts";
import type {Entry,List} from "./model.ts";

export type NextTask = {note:Entry;list:List;date:string;important:boolean};

export function dayPlan(entries:Entry[],lists:List[],day:string){
 const byId=new Map(lists.filter(l=>!l.deletedAt).map(l=>[l.id,l]));
 const tasks:NextTask[]=[], habits:Entry[]=[], prompts:Entry[]=[];
 for(const note of entries){
  if(note.deletedAt)continue;
  const ids=memberships(note);
  if(ids.includes("daily-habits")){
   if(!note.habitHidden&&byId.has("daily-habits"))habits.push(note);
   continue;
  }
  if(ids.includes("philosophy")&&!note.reflectionCheckedAt&&!finishedIn(note,"philosophy"))prompts.push(note);
  // A dated agenda membership takes precedence, even on a note filed elsewhere.
  const scheduled=ids.includes("daily-agenda") && !finishedIn(note,"daily-agenda") && byId.has("daily-agenda");
  const list=scheduled?byId.get("daily-agenda"):ids.map(id=>byId.get(id)).find(l=>l?.kind==="task"&&!finishedIn(note,l.id));
  if(!list)continue;
  const date=(scheduled&&note.agendaDate)||note.dueDate;
  if(date>day)continue;
  const important=note.pinned||(scheduled?note.agendaPriority:note.taskPriority)==="high";
  if(!date&&!important&&list.id!=="short-term"&&!scheduled)continue;
  tasks.push({note,list,date,important});
 }
 const rank=({date,important}:NextTask)=>date&&date<day?0:date===day?1:important?2:3;
 tasks.sort((a,b)=>rank(a)-rank(b)||Number(b.important)-Number(a.important)||
  a.date.localeCompare(b.date)||(a.note.createdAt||"").localeCompare(b.note.createdAt||"")||a.note.id.localeCompare(b.note.id));
 habits.sort((a,b)=>a.title.localeCompare(b.title));
 prompts.sort((a,b)=>a.id.localeCompare(b.id));
 const offset=prompts.length?Math.floor(Date.parse(day)/86400000)%prompts.length:0;
 return {tasks,habits,prompts:prompts.slice(offset).concat(prompts.slice(0,offset))};
}

export function finishTask({note,list}:NextTask,day:string){
 return list.id==="daily-agenda"?completeAgenda(note,true,day):setFinished(note,list.id,true);
}

export function toggleToday(note:Entry,day:string){
 return toggleHabit(note,day,!note.completionDates?.includes(day));
}
