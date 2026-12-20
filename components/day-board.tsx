import {useEffect,useMemo,useState} from "react";
import {CloudSun,CloudRain,Sun,Snowflake,Wind} from "lucide-react";
import {type Entry,localDate} from "@/lib/model";
import {finishedIn,memberships,setFinished} from "@/lib/memberships";
import {noteText,toggleHabit} from "@/lib/note-features";
import {toast} from "sonner";

type Forecast = {
 current:{temperature_2m:number;weather_code:number;wind_speed_10m:number};
 hourly:{temperature_2m:number[];time:string[]};
 daily:{temperature_2m_max:number[];temperature_2m_min:number[]};
};
function Weather(){
 const [forecast,setForecast]=useState<Forecast>();
 const [status,setStatus]=useState("Local weather");
 const [location,setLocation]=useState("");
 function locate(){
  if(!navigator.geolocation){setStatus("Location unavailable");return}
  setForecast(undefined);
  setStatus("Locating…");
  navigator.geolocation.getCurrentPosition(({coords})=>{
   setLocation(new URLSearchParams({latitude:coords.latitude.toFixed(2),longitude:coords.longitude.toFixed(2)}).toString());
  },()=>setStatus("Allow location to retry"),{timeout:10000});
 }
 useEffect(()=>{
  if(!location)return;
  const controller=new AbortController();
  async function refresh(){
   setStatus("Updating…");
   try{
    const response=await fetch("https://api.open-meteo.com/v1/forecast?"+location+"&current=temperature_2m,weather_code,wind_speed_10m&hourly=temperature_2m&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=2",{signal:controller.signal});
    if(!response.ok)throw Error();
    setForecast(await response.json());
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
  <Icon size={28}/>
  {forecast?<><strong>{degree(forecast.current.temperature_2m)}C</strong>
  <small>{[8,13,21].map((hour,i)=>["AM","Noon","Night"][i]+" "+degree(forecast.hourly.temperature_2m[hour])).join(" · ")}</small>
  <small>Tomorrow {degree(forecast.daily.temperature_2m_min[1])} / {degree(forecast.daily.temperature_2m_max[1])}</small></>:null}
  {status&&<button onClick={()=>{setLocation("");locate()}}>{status}</button>}
  <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">{forecast?"Open-Meteo":"Share approximate location with Open-Meteo"}</a>
 </section>
}

type BoardProps={entries:Entry[];open:(entry:Entry)=>void;calendar:()=>void;save:(entry:Entry)=>Promise<Entry>;focus?:boolean};
export function DayBoard({entries,open,calendar,save,focus}:BoardProps){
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
   {label:"Reflect",note:pick(prompts),action:"Written about",empty:"No open prompts"},
   {label:"Urgent",note:urgent[0],action:"Complete",empty:"Nothing urgent"},
   {label:"Daily",note:pick(habits),action:"Done today",empty:"No habits left"}
  ];
 },[day,entries,seed]);
 async function complete(note:Entry,i:number){
  setBusy(true);
  try{
   await save(i===0?{...note,reflectionCheckedAt:new Date().toISOString()}:i===1?setFinished(note,memberships(note).includes("short-term")?"short-term":note.listId,true):{...toggleHabit(note,day,true)});
  }catch{toast.error("Couldn’t save. Try again.")}finally{setBusy(false)}
 }
 return <div className={focus?"focus-board":"day-board"}>
  {!focus&&<><button className="clock-tile" onClick={calendar}>
   <span>{clock.toLocaleDateString(undefined,{weekday:"long"})}</span>
   <strong>{clock.toLocaleTimeString(undefined,{hour:"2-digit",minute:"2-digit",hour12:false})}</strong>
   <span>{clock.toLocaleDateString(undefined,{month:"long",day:"numeric"})}</span>
  </button><Weather/>
  <button className="mini-month" onClick={calendar}>
   <b>{clock.toLocaleDateString(undefined,{month:"long"})}</b>
   <span>{["M","T","W","T","F","S","S"].map((d,i)=><b key={i}>{d}</b>)}
   {Array.from({length:new Date(clock.getFullYear(),clock.getMonth()+1,0).getDate()},(_,i)=>
    <i key={i} aria-current={i+1===clock.getDate()?"date":undefined} style={i===0?{gridColumnStart:(new Date(clock.getFullYear(),clock.getMonth(),1).getDay()+6)%7+1}:undefined}>{i+1}</i>)}</span>
  </button></>}
  <div className="day-picks">{groups.map(({label,note,action,empty},i)=><section key={label}>
   <button disabled={!note} onClick={()=>note&&open(note)}><small>{label}</small><span>{note?noteText(note):empty}</span></button>
   {focus&&note&&<button className="secondary" disabled={busy} onClick={()=>complete(note,i)}>{action}</button>}
  </section>)}</div>
  {focus&&<button className="secondary" onClick={()=>setSeed(Math.random())}>Shuffle prompts and habits</button>}
 </div>
}
