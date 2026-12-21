import {WeatherRadar} from "./weather-radar";
import {useDayIndicators} from "./day-indicators";
import {SkyClock} from "./sky-clock";
import {useEffect,useMemo,useState} from "react";
import {CloudSun,CloudRain,Sun,Snowflake,Wind,Moon,CloudMoon,Cloud,CloudFog,CloudLightning} from "lucide-react";
import {type Entry,type List,localDate} from "@/lib/model";
import {finishedIn,memberships,setFinished} from "@/lib/memberships";
import {noteText,toggleHabit} from "@/lib/note-features";
import {toast} from "sonner";

type Forecast = {
 current:{time:string;is_day:number;temperature_2m:number;apparent_temperature:number;weather_code:number;wind_speed_10m:number};
 hourly:{weather_code:number[];is_day:number[];temperature_2m:number[];time:string[]};
 daily:{time:string[];weather_code:number[];temperature_2m_max:number[];temperature_2m_min:number[]};
};
const cities={
 Munich:[48.137,11.576],
 Jestetten:[47.65,8.567]
};
function conditions(code:number,day:boolean,wind=0){
 if(code>=95)return {sky:"storm",Icon:CloudLightning};
 if(code>=71&&code<=77||code===85||code===86)return {sky:"snow",Icon:Snowflake};
 if(code>=51)return {sky:"rain",Icon:CloudRain};
 if(code>=45)return {sky:"fog",Icon:CloudFog};
 if(wind>35)return {sky:"wind",Icon:Wind};
 if(code===3)return {sky:"cloud",Icon:Cloud};
 if(code>0)return {sky:"partly cloudy",Icon:day?CloudSun:CloudMoon};
 return {sky:"clear",Icon:day?Sun:Moon};
}
function Weather(){
 const [forecast,setForecast]=useState<Forecast>();
 const [status,setStatus]=useState("Updating…");
 const [city,setCity]=useState<keyof typeof cities>(()=>{
  try{return localStorage.getItem("iopea-weather-city")==="Jestetten"?"Jestetten":"Munich"}catch{return "Munich"}
 });
 const [latitude,longitude]=cities[city];
 const location=`latitude=${latitude}&longitude=${longitude}`;
 useEffect(()=>{

  const controller=new AbortController();
  async function refresh(){
   setStatus("Updating…");
   try{
    const response=await fetch("https://api.open-meteo.com/v1/forecast?"+location+"&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day&hourly=temperature_2m,weather_code,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=4",{signal:controller.signal});
    if(!response.ok)throw Error();
    const data=await response.json() as Forecast;
    if(controller.signal.aborted)return;
    setForecast(data);
    setStatus("");
   }catch{if(!controller.signal.aborted)setStatus("Weather unavailable")}
  }
  void refresh();
  const interval=setInterval(refresh,900000);
  return ()=>{clearInterval(interval);controller.abort()};
 },[location]);
 const current=forecast?.current;
 const tomorrow=conditions(forecast?.daily.weather_code[1]??3,true);
 const daylight=current?.is_day===1;
 const {sky,Icon}=conditions(current?.weather_code??3,daylight,current?.wind_speed_10m);
 const hour=Number(current?.time.slice(11,13));
 const period=hour<11?0:hour<17?1:2;
 const degree=(n:number)=>Math.round(n)+"°";
 return <section className="weather" data-sky={sky} data-night={!daylight}>
  <div className="weather-lead"><div><label className="weather-city"><Icon size={22} aria-label={sky}/><select aria-label="Weather location" value={city} onChange={event=>{
   const next=event.target.value as keyof typeof cities;
   setCity(next);
   setForecast(undefined);
   try{localStorage.setItem("iopea-weather-city",next)}catch{toast.error("Location saved for this visit only")}
  }}><option>Munich</option><option value="Jestetten">Jestetten</option></select></label>
  {current&&<div className="weather-temps"><strong>{degree(current.temperature_2m)}C</strong><div className="weather-feels"><small>Feels like</small><b>{degree(current.apparent_temperature)}C</b></div></div>}</div>
   <WeatherRadar key={city} latitude={latitude} longitude={longitude}/>
  </div>
  {forecast&&current&&<>
   <div className="forecast-slots">{["Morning","Noon","Evening"].map((label,i)=>{
    const slot=forecast.hourly.time.indexOf(current.time.slice(0,10)+"T"+["08","13","20"][i]+":00");
    const now=i===period;
    const weather=now?{sky,Icon}:conditions(forecast.hourly.weather_code[slot],!!forecast.hourly.is_day[slot]);
    return <span key={label} aria-current={now?"time":undefined}>
     <small>{now?"Now":label}</small>
     <weather.Icon size={19} aria-label={weather.sky}/>
     <b>{degree(now?current.temperature_2m:forecast.hourly.temperature_2m[slot])}</b>
    </span>
   })}</div>
   <div className="forecast-days">
    {forecast.daily.time.slice(1,4).map((date,i)=>{
     const next=i===0?tomorrow:conditions(forecast.daily.weather_code[i+1],true);
     const label=i===0?"Tomorrow":new Date(date+"T12:00:00").toLocaleDateString(undefined,{weekday:"short"});
     return <div key={date} className="forecast-next"><small>{label}</small><next.Icon size={17} aria-label={next.sky}/>
      <b>{degree(forecast.daily.temperature_2m_min[i+1])} / {degree(forecast.daily.temperature_2m_max[i+1])}</b>
     </div>;
    })}
   </div>
  </>}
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
 const indicators=useDayIndicators(entries,day);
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
   {Array.from({length:new Date(clock.getFullYear(),clock.getMonth()+1,0).getDate()},(_,i)=>{
    const date=localDate(new Date(clock.getFullYear(),clock.getMonth(),i+1));
    const marker=indicators(date);
    return <i className="day-number" key={date} title={marker.label} aria-label={marker.label} aria-current={date===day?"date":undefined} style={{...marker.style,gridColumnStart:i===0?(new Date(clock.getFullYear(),clock.getMonth(),1).getDay()+6)%7+1:undefined}}>{i+1}</i>
   })}</span>
  </button></>}
  <div className="day-picks">{groups.map(({label,note,action,empty,listId},i)=><section key={label} style={{"--pick":lists.find(l=>l.id===listId)?.color??"var(--primary)"} as React.CSSProperties}>
   <button disabled={!note} onClick={()=>note&&open(note)}><small>{label}</small><span>{note?noteText(note):empty}</span></button>
   {focus&&note&&<button className="secondary" disabled={busy} onClick={()=>complete(note,i)}>{action}</button>}
  </section>)}</div>
  {focus&&<button className="secondary" onClick={()=>setSeed(Math.random())}>Shuffle prompts and habits</button>}
 </div>
}
