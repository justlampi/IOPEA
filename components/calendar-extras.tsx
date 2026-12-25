import {useEffect,useState} from "react";
import {freshEntry,type Entry} from "@/lib/model";
import {noteText,textPatch} from "@/lib/note-features";

const questions=["Happiness","Energy","Stress"];
export function CheckIn({day,entries,save}:{day:string;entries:Entry[];save:(entry:Entry)=>Promise<Entry>}){
 const previous=entries.find(n=>!n.deletedAt&&n.entryDate===day&&/^Daily check-in\nHappiness [1-5]\/5\nEnergy [1-5]\/5\nStress [1-5]\/5(?:\n|$)/.test(noteText(n)));
 const [ratings,setRatings]=useState(()=>questions.map(q=>Number(previous&&noteText(previous).match(new RegExp(q+" ([1-5])/5"))?.[1])||0));
 const [status,setStatus]=useState("");
 async function record(){
  setStatus("Saving…");
  try{
   const suffix=previous?noteText(previous).split("\n").slice(4):[];
   const text=["Daily check-in",...questions.map((q,i)=>q+" "+ratings[i]+"/5"),...suffix].join("\n");
   await save({...previous||freshEntry("diary"),entryDate:day,...textPatch(text)});
   setStatus("Saved to diary");
  }catch{setStatus("Save failed. Try again.")}
 }
 return <details className="day-check"><summary>Daily check-in {previous?"✓":""}</summary>
 {questions.map((q,i)=><div key={q} role="group" aria-label={q}><span>{q}</span>
 {[1,2,3,4,5].map(value=><button key={value} aria-pressed={ratings[i]===value} disabled={status==="Saving…"} onClick={()=>{setStatus("");setRatings(ratings.map((r,j)=>i===j?value:r))}}>{value}</button>)}</div>)}
 <button className="secondary" disabled={ratings.includes(0)||status==="Saving…"} onClick={record}>Save to diary</button> <small role="status">{status}</small></details>
}

type GoogleEvent={id:string;summary?:string;start:{dateTime?:string}};
type TokenClient={requestAccessToken:()=>void};
type GoogleWindow=Window & {google?:{accounts:{oauth2:{initTokenClient:(config:{
 client_id:string;scope:string;callback:(response:{access_token?:string})=>void;error_callback:()=>void
})=>TokenClient}}}};
const clientId=import.meta.env.VITE_GOOGLE_CALENDAR_CLIENT_ID;
export function GoogleDay({day}:{day:string}){
 const [token,setToken]=useState("");
 const [result,setResult]=useState<{day:string;events:GoogleEvent[]}>();
 const events=token&&result?.day===day?result.events:[];
 const [status,setStatus]=useState("");
 function connect(){
  const start=()=>{
   const oauth=(window as GoogleWindow).google?.accounts.oauth2;
   if(!oauth){setStatus("Unable to load Google. Retry online.");return}
   oauth.initTokenClient({client_id:clientId,scope:"https://www.googleapis.com/auth/calendar.events.readonly",
    callback:response=>{setToken(response.access_token||"");setStatus(response.access_token?"":"Access declined.")},
    error_callback:()=>setStatus("Connection cancelled. Try again.")
   }).requestAccessToken();
  };
  if((window as GoogleWindow).google){start();return}
  const script=document.createElement("script");
  script.src="https://accounts.google.com/gsi/client";
  script.onload=()=>setStatus("Ready. Tap Connect to sign in.");
  script.onerror=()=>setStatus("Retry online.");
  document.head.appendChild(script);
 }
 useEffect(()=>{
  if(!token)return;
  const controller=new AbortController();
  const start=new Date(day+"T00:00:00"),end=new Date(start);
  end.setDate(end.getDate()+1);
  async function refresh(){
   const params=new URLSearchParams({timeMin:start.toISOString(),timeMax:end.toISOString(),singleEvents:"true",orderBy:"startTime",maxResults:"2500"});
   try{
    const response=await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events?"+params,{headers:{Authorization:"Bearer "+token},signal:controller.signal});
    if(controller.signal.aborted)return;
    if(response.status===401){setResult(undefined);setToken("");setStatus("Session expired. Connect again.");return}
    if(!response.ok)throw Error();
    const data=await response.json() as {items:GoogleEvent[]};
    if(controller.signal.aborted)return;
    setResult({day,events:data.items});
    setStatus("");
   }catch{if(!controller.signal.aborted)setStatus("Calendar unavailable. Retrying in one minute.")}
  }
  void refresh();
  const timer=setInterval(refresh,60000);
  return ()=>{clearInterval(timer);controller.abort()};
 },[token,day]);
 if(!clientId)return null;
 return <section><button className="secondary" onClick={()=>{if(token){setResult(undefined);setToken("");setStatus("")}else connect()}}>{token?"Disconnect":"Connect"} Google Calendar · read only</button>
 <small role="status">{status||(token&&result?.day!==day?"Loading events…":token&&!events.length?"No events on "+day:"")}</small>
 {events.map(event=><p key={event.id}>{event.start.dateTime?new Date(event.start.dateTime).toLocaleTimeString(undefined,{hour:"2-digit",minute:"2-digit"}):"All day"} · {event.summary||"Busy"}</p>)}</section>
}
