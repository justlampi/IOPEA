import {WeatherLandscape,type Sky} from "./weather-landscape";
import {WeatherRadar} from "./weather-radar";
import {calendarDays} from "@/lib/calendar-index";
import {useDayIndicators} from "./day-indicators";
import {SkyClock} from "./sky-clock";
import {useEffect,useMemo,useState} from "react";
import {CloudSun,CloudRain,Sun,Snowflake,Wind,Moon,CloudMoon,Cloud,CloudFog,CloudLightning,Map as MapIcon,ChevronDown} from "lucide-react";
import {type Entry,type List,localDate,freshEntry} from "@/lib/model";
import {dayPlan} from "@/lib/today";
import {noteText} from "@/lib/note-features";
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
function conditions(code:number,day:boolean,wind=0):{sky:Sky;Icon:typeof Cloud}{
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
 const [radar,setRadar]=useState(()=>{
  try{return localStorage.getItem("iopea-weather-radar")==="open"}catch{return false}
 });
 const [attempt,setAttempt]=useState(0);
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
  window.addEventListener("online",refresh);
  return ()=>{clearInterval(interval);controller.abort();window.removeEventListener("online",refresh)};
 },[location,attempt]);
 const current=forecast?.current;
 const tomorrow=conditions(forecast?.daily.weather_code[1]??3,true);
 const daylight=current?current.is_day===1:new Date().getHours()>=7&&new Date().getHours()<19;
 const {sky,Icon}=conditions(current?.weather_code??0,daylight,current?.wind_speed_10m);
 const hour=current?Number(current.time.slice(11,13)):new Date().getHours();
 const period=hour<11?0:hour<17?1:2;
 const degree=(n:number)=>Math.round(n)+"°";
 return <section className="weather" aria-label="Weather" data-sky={sky}>
  <div className="weather-lead">
   <WeatherLandscape sky={sky} dark={!daylight} hour={hour}/>
   <label className="weather-city">
    <select aria-label="Weather location" value={city} onChange={event=>{
   const next=event.target.value as keyof typeof cities;
   if(next===city)return;
   setCity(next);
   setForecast(undefined);
   try{localStorage.setItem("iopea-weather-city",next)}catch{toast.error("Location saved for this visit only")}
    }}>{Object.keys(cities).map(name=><option key={name}>{name}</option>)}</select><ChevronDown size={16}/>
   </label>
   {current&&<>
    <strong>{degree(current.temperature_2m)}C</strong>
    <span><Icon size={18}/>{sky==="cloud"?"Cloudy":sky[0].toUpperCase()+sky.slice(1)}</span>
    <small>Feels like {degree(current.apparent_temperature)}C</small>
   </>}
   {!current&&<div role="status">{status}</div>}
   {!current&&status==="Weather unavailable"&&<button className="weather-retry" onClick={()=>setAttempt(n=>n+1)}>Retry</button>}
  </div>
  {forecast&&current&&<>
   <div className="forecast-slots">{["Morning","Noon","Evening"].map((label,i)=>{
    const slot=forecast.hourly.time.indexOf(current.time.slice(0,10)+"T"+["08","13","20"][i]+":00");
    const now=i===period;
    if(!now&&slot<0)return <span key={label}>{label} —</span>;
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
  {current&&status==="Weather unavailable"&&<small role="status">Last forecast · {current.time.replace("T"," ")}. Reconnect to refresh.</small>}
  <div className="weather-footer">
   <button aria-expanded={radar} onClick={()=>{
    setRadar(!radar);
    try{localStorage.setItem("iopea-weather-radar",radar?"closed":"open")}catch{}
   }}><MapIcon size={16}/>Precipitation radar <ChevronDown size={15}/></button>
   <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>
  </div>
  {radar&&<WeatherRadar key={city} latitude={latitude} longitude={longitude}/>}
 </section>
}

type BoardProps={
 lists:List[];entries:Entry[];day:string;weekStart:string;
 open:(entry:Entry)=>void;calendar:()=>void;plan:()=>void;habitsPage:()=>void;
};
export function DayBoard({lists,entries,open,calendar,day,weekStart,plan,habitsPage}:BoardProps){
 const indicators=useDayIndicators(entries,day);
 const month=new Date(day+"T12:00:00");
 const dates=calendarDays(day,weekStart);
 const {tasks,habits,prompts}=useMemo(()=>dayPlan(entries,lists,day),[entries,lists,day]);
 const pending=habits.filter(n=>!n.completionDates?.includes(day));
 const picks=[
  {label:"Next up",note:tasks[0]?.note,listId:tasks[0]?.list.id??"short-term",empty:"Plan today",action:plan},
  {label:"Habits",note:pending[0],listId:"daily-habits",empty:habits.length?"All done":"Set up habits",action:habitsPage},
  {label:"Reflect",note:prompts[0],listId:"philosophy",empty:"Write in diary",action:()=>open({...freshEntry("diary"),entryDate:day})},
 ];
 return <div className="day-board">
  <SkyClock calendar={calendar}/>
  <button className="mini-month" onClick={calendar} aria-label={"Open calendar for "+month.toLocaleDateString(undefined,{dateStyle:"full"})}>
   <span className="month-label"><b>{month.toLocaleDateString(undefined,{month:"long"})}</b> {month.getFullYear()}</span>
   <span className="month-dates">
    {dates.slice(0,7).map(d=><b key={d.getDay()}>{d.toLocaleDateString(undefined,{weekday:"narrow"})}</b>)}
    {dates.map(d=>{
     const date=localDate(d);
     const marker=indicators(date);
     return <span key={date} className="day-number" title={marker.label}
      data-outside={d.getMonth()!==month.getMonth()}
      data-active={marker.active} aria-current={date===day?"date":undefined}>{d.getDate()}</span>
    })}
   </span>
  </button>
  <Weather/>
  <div className="day-picks">{picks.map(({label,note,listId,empty,action})=>
   <button key={label} style={{"--pick":lists.find(l=>l.id===listId)?.color??"var(--primary)"} as React.CSSProperties}
    onClick={()=>note?open(note):action()}>
    <small>{label}</small><span>{note?noteText(note):empty}</span>
   </button>)}</div>
 </div>
}
