import {SkyClock} from "./sky-clock";
import {useEffect,useMemo,useState} from "react";
import {CloudSun,CloudRain,Sun,Snowflake,Wind} from "lucide-react";
import {type Entry,type List,localDate} from "@/lib/model";
import {finishedIn,memberships,setFinished} from "@/lib/memberships";
import {noteText,toggleHabit} from "@/lib/note-features";
import {toast} from "sonner";

type Forecast = {
 current:{temperature_2m:number;weather_code:number;wind_speed_10m:number};
 hourly:{temperature_2m:number[];time:string[]};
 daily:{temperature_2m_max:number[];temperature_2m_min:number[]};
};
const cities={
 Munich:"latitude=48.137&longitude=11.576",
 Jestetten:"latitude=47.65&longitude=8.567"
};
function Weather(){
 const [forecast,setForecast]=useState<Forecast>();
 const [status,setStatus]=useState("Updating…");
 const [city,setCity]=useState<keyof typeof cities>(()=>{
  try{return localStorage.getItem("iopea-weather-city")==="Jestetten"?"Jestetten":"Munich"}catch{return "Munich"}
 });
 const location=cities[city];
 useEffect(()=>{

  const controller=new AbortController();
  async function refresh(){
   setStatus("Updating…");
   try{
    const response=await fetch("https://api.open-meteo.com/v1/forecast?"+location+"&current=temperature_2m,weather_code,wind_speed_10m&hourly=temperature_2m&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=2",{signal:controller.signal});
    if(!response.ok)throw Error();
    const data=await response.json() as Forecast;
    if(controller.signal.aborted)return;
    setForecast(data);
    setStatus("");
   }catch{if(!controller.signal.aborted)setStatus("Weather unavailable")}
  }
  void refresh();
  const interval=setInterval(refresh,1800000);
  return ()=>{clearInterval(interval);controller.abort()};
 },[location]);
 const code=forecast?.current.weather_code??3;
 const snow=code>=71&&code<=77||code===85||code===86;
 const rain=code>=51&&!snow;
 const windy=(forecast?.current.wind_speed_10m??0)>35;
 const Icon=snow?Snowflake:rain?CloudRain:windy?Wind:code===0?Sun:CloudSun;
 const degree=(n:number)=>Math.round(n)+"°";
 return <section className="weather" data-sky={snow?"snow":rain?"rain":windy?"wind":code===0?"sun":"cloud"}>
  <label className="weather-city"><Icon size={20}/><select aria-label="Weather location" value={city} onChange={event=>{
   const next=event.target.value as keyof typeof cities;
   setCity(next);
   setForecast(undefined);
   try{localStorage.setItem("iopea-weather-city",next)}catch{toast.error("Location saved for this visit only")}
  }}><option>Munich</option><option value="Jestetten">Jestetten</option></select></label>
  {forecast?<><strong>{degree(forecast.current.temperature_2m)}C</strong>
  <small>{[8,13,21].map((hour,i)=>["AM","Noon","Night"][i]+" "+degree(forecast.hourly.temperature_2m[hour])).join(" · ")}</small>
  <small>Tomorrow {degree(forecast.daily.temperature_2m_min[1])} / {degree(forecast.daily.temperature_2m_max[1])}</small></>:null}
  {status&&<small role="status">{status}</small>}
  <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>
 </section>
}

type BoardProps={lists:List[];entries:Entry[];open:(entry:Entry)=>void;calendar:()=>void;save:(entry:Entry)=>Promise<Entry>;focus?:boolean};
export function DayBoard({lists,entries,open,calendar,save,focus}:BoardProps){
 const [clock,setClock]=useState(()=>new Date());
 const [seed,setSeed]=useState(Math.random);
 const [busy,setBusy]=useState(false);
 useEffect(()=>{
  const timer=setInterval(()=>setClock(new Date()),10000);
  return ()=>clearInterval(timer);
 },[]);
 const day=localDate(clock);
 const groups=useMemo(()=>{
  const pending=(id:string)=>entries.filter(n=>memberships(n).includes(id)&&!finishedIn(n,id));
  const prompts=pending("philosophy").filter(n=>!n.reflectionCheckedAt);
  const urgent=entries.filter(n=>n.taskPriority==="high"&&!finishedIn(n,memberships(n).includes("short-term")?"short-term":n.listId)).sort((a,b)=>(a.dueDate||"9999").localeCompare(b.dueDate||"9999"));
  const habits=pending("daily-habits").filter(n=>!n.habitHidden&&!n.completionDates?.includes(day));
  const pick=(items:Entry[])=>items[Math.floor(seed*items.length)];
  return [
   {listId:"philosophy",label:"Reflect",note:pick(prompts),action:"Written about",empty:"No open prompts"},
   {listId:urgent[0]&&!memberships(urgent[0]).includes("short-term")?urgent[0].listId:"short-term",label:"Urgent",note:urgent[0],action:"Complete",empty:"Nothing urgent"},
   {listId:"daily-habits",label:"Daily",note:pick(habits),action:"Done today",empty:"No habits left"}
  ];
 },[day,entries,seed]);
 async function complete(note:Entry,i:number){
  setBusy(true);
  try{
   await save(i===0?{...note,reflectionCheckedAt:new Date().toISOString()}:i===1?setFinished(note,memberships(note).includes("short-term")?"short-term":note.listId,true):{...toggleHabit(note,day,true)});
  }catch{toast.error("Couldn’t save. Try again.")}finally{setBusy(false)}
 }
 return <div className={focus?"focus-board":"day-board"}>
  {!focus&&<><SkyClock calendar={calendar}/><Weather/>
  <button className="mini-month" onClick={calendar}>
   <b>{clock.toLocaleDateString(undefined,{month:"long"})}</b>
   <span>{["M","T","W","T","F","S","S"].map((d,i)=><b key={i}>{d}</b>)}
   {Array.from({length:new Date(clock.getFullYear(),clock.getMonth()+1,0).getDate()},(_,i)=>
    <i key={i} aria-current={i+1===clock.getDate()?"date":undefined} style={i===0?{gridColumnStart:(new Date(clock.getFullYear(),clock.getMonth(),1).getDay()+6)%7+1}:undefined}>{i+1}</i>)}</span>
  </button></>}
  <div className="day-picks">{groups.map(({label,note,action,empty,listId},i)=><section key={label} style={{"--pick":lists.find(l=>l.id===listId)?.color??"var(--primary)"} as React.CSSProperties}>
   <button disabled={!note} onClick={()=>note&&open(note)}><small>{label}</small><span>{note?noteText(note):empty}</span></button>
   {focus&&note&&<button className="secondary" disabled={busy} onClick={()=>complete(note,i)}>{action}</button>}
  </section>)}</div>
  {focus&&<button className="secondary" onClick={()=>setSeed(Math.random())}>Shuffle prompts and habits</button>}
 </div>
}
