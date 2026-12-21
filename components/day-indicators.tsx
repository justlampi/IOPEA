import {useMemo,type CSSProperties} from "react";
import {writtenDay} from "@/lib/daily";
import {memberships} from "@/lib/memberships";
import {noteText} from "@/lib/note-features";
import type {Entry} from "@/lib/model";

type Metrics={mood?:number;notes:number;diary:boolean;tasks:number};
const empty:Metrics={notes:0,diary:false,tasks:0};

export function useDayIndicators(entries:Entry[],today:string){
 return useMemo(()=>{
  const days=new Map<string,Metrics>();
  function get(date:string){
   if(!days.has(date))days.set(date,{...empty});
   return days.get(date)!;
  }
  let maxNotes=1,maxTasks=1;
  for(const entry of entries){
   if(entry.deletedAt)continue;
   const written=writtenDay(entry);
   const date=entry.entryDate||written;
   const rating=noteText(entry).match(/^Daily check-in\nHappiness ([1-5])\/5\nEnergy [1-5]\/5\nStress [1-5]\/5(?:\n|$)/);
   if(rating){
    if(date)get(date).mood=Number(rating[1]);
    continue;
   }
   if(written&&written<=today)maxNotes=Math.max(maxNotes,++get(written).notes);
   const lists=memberships(entry);
   if(date&&lists.includes("diary"))get(date).diary=true;
   const done=new Set(lists.includes("daily-habits")?entry.completionDates:[]);
   if(lists.includes("daily-agenda")&&entry.agendaCompletedDate)done.add(entry.agendaCompletedDate);
   for(const day of done)if(day<=today)maxTasks=Math.max(maxTasks,++get(day).tasks);
  }
  return (date:string)=>{
   const {mood,notes,diary,tasks}=days.get(date)??empty;
   const color=(ratio:number)=>date>today?"transparent":
    ["#e64a55","#ef8051","#d7a12d","#80b446","#109960"][Math.round(ratio*4)];
   const style={"--mood":date>today?"transparent":mood===undefined?"#a17aef":color((mood-1)/4),"--notes":color(notes/maxNotes),
     "--diary":color(Number(diary)),"--tasks":color(tasks/maxTasks)} as CSSProperties;
   const label=date>today?date:`${date}, happiness ${mood?mood+"/5":"unrated"}, ${notes} notes, ${diary?"diary entry":"no diary entry"}, ${tasks} daily tasks done`;
   return {style,label};
  };
 },[entries,today]);
}
