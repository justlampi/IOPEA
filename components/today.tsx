import {useMemo,useState} from "react";
import {ArrowRight,Check,ChevronRight,Plus,RefreshCw,Sunrise} from "lucide-react";
import {toast} from "sonner";
import {freshEntry,type Entry,type List} from "@/lib/model";
import {noteText} from "@/lib/note-features";
import {dayPlan,finishTask,toggleToday} from "@/lib/today";
import {WordStats} from "./word-stats";

type Props={
 entries:Entry[];lists:List[];day:string;
 open:(entry:Entry)=>void;save:(entry:Entry)=>Promise<Entry>;
 navigate:(id:string,fromDailyTab?:boolean)=>void;find:(text:string)=>void;
};

export function Today({entries,lists,day,open,save,navigate,find}:Props){
 const {tasks,habits,prompts}=useMemo(()=>dayPlan(entries,lists,day),[entries,lists,day]);
 const [selected,setSelected]=useState("");
 const [promptId,setPromptId]=useState("");
 const [stats,setStats]=useState(false);
 const [busy,setBusy]=useState(false);
 const current=tasks.find(task=>task.note.id===selected)??tasks[0];
 const prompt=prompts.find(n=>n.id===promptId)??prompts[0];
 const done=habits.filter(n=>n.completionDates?.includes(day)).length;
 async function commit(original:Entry,next:Entry,message?:string){
  setBusy(true);
  try{
   const saved=await save(next);
   if(message)toast.success(message,{duration:5000,action:{label:"Undo",onClick:async()=>{
    try{await save({...original,version:saved.version})}
    catch(e){toast.error((e as Error).message)}
   }}});
  }catch(e){toast.error((e as Error).message)}
  finally{setBusy(false)}
 }
 const add=()=>open({...freshEntry("daily-agenda"),agendaDate:day,dueDate:day,agendaPriority:"normal"});
 return <div className="today-board">
  <section className="next-task" aria-labelledby="next-heading">
   <header><h2 id="next-heading"><Sunrise size={18}/> Next up</h2>
    <time dateTime={day}>{new Date(day+"T12:00:00").toLocaleDateString(undefined,{weekday:"short",day:"numeric",month:"short"})}</time>
   </header>
   {current?<div aria-live="polite">
    <button className="today-text" onClick={()=>open(current.note)}>
     <strong>{current.note.title}</strong>
     <small><i style={{background:current.list.color}}/>{current.list.name}
      {current.date&&<b>{current.date<day?"Overdue · "+new Date(current.date+"T12:00:00").toLocaleDateString(undefined,{month:"short",day:"numeric"}):"Due today"}</b>}
      {current.important&&<b>Priority</b>}
     </small>
    </button>
    <div className="today-actions">
     <button className="primary" disabled={busy} onClick={()=>commit(current.note,finishTask(current,day),"Task completed")}><Check size={17}/>Complete</button>
     {tasks.length>1&&<button onClick={()=>setSelected(tasks[(tasks.indexOf(current)+1)%tasks.length].note.id)}>Next task <ArrowRight size={16}/></button>}
    </div>
   </div>:<><p>Nothing due. What would you like to get done today?</p>
    <button className="primary" onClick={add}><Plus size={17}/>Add a task</button></>}
  </section>
  {current&&<div className="today-queue">
   <details>
    <summary>Open tasks · {tasks.length}</summary>
    {tasks.map(({note,date,list})=><button key={note.id} aria-pressed={current.note.id===note.id}
      onClick={event=>{
       setSelected(note.id);
       event.currentTarget.closest("details")!.open=false;
       document.querySelector<HTMLButtonElement>(".next-task .today-text")?.focus();
      }}>
     <span>{note.title}</span><small>{date||list.name}</small>{current.note===note&&<Check size={16}/>}
    </button>)}
   </details>
   <button onClick={add}><Plus size={17}/>Add task</button>
  </div>}
  <section>
   <header><h2>Habits</h2><button onClick={()=>navigate("daily-habits",true)}>{habits.length?done+" of "+habits.length:"Set up habits"}<ChevronRight size={16}/></button></header>
   {habits.length>0&&<>
    <progress aria-label="Habits completed today" value={done} max={habits.length}/>
    <div className="today-habits">
     {habits.map(n=><button key={n.id} aria-pressed={!!n.completionDates?.includes(day)} disabled={busy}
       onClick={()=>commit(n,toggleToday(n,day))}>
      <span>{n.completionDates?.includes(day)&&<Check size={14}/>}</span>{n.title}
     </button>)}
    </div>
   </>}
  </section>
  <section className="today-reflect">
   <header><h2>Reflect</h2>{prompts.length>1&&<button onClick={()=>setPromptId(prompts[(prompts.indexOf(prompt)+1)%prompts.length].id)}><RefreshCw size={15}/>Another</button>}</header>
   {prompt?<><button className="today-text" onClick={()=>open(prompt)}>{noteText(prompt)}</button>
    <button disabled={busy} onClick={()=>commit(prompt,{...prompt,reflectionCheckedAt:new Date().toISOString()},"Marked as written about")}><Check size={16}/> Written about</button></>:
    <p>What would you like to remember about today?</p>}
   <button onClick={()=>open({...freshEntry("diary"),entryDate:day})}>Write in diary <ArrowRight size={16}/></button>
  </section>
  <details className="today-stats" onToggle={event=>setStats(event.currentTarget.open)}>
   <summary>Word statistics</summary>
   {stats&&<WordStats entries={entries} find={find}/>}
  </details>
 </div>
}
