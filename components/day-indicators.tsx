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
   const color=(ratio:number)=>["#ee6758","#ea904b","#d8aa31","#86b942","#1ba773"][Math.round(ratio*4)];
   const style={
    "--mood":mood?color((mood-1)/4):"#a17aef",
    "--notes":notes?color(notes/maxNotes):undefined,
    "--diary":diary?"#23b79e":undefined,
    "--tasks":tasks?color(tasks/maxTasks):undefined,
   } as CSSProperties;
   const label=date>today?date:`${date}, happiness ${mood?mood+"/5":"unrated"}, ${notes} notes, ${diary?"diary entry":"no diary entry"}, ${tasks} daily tasks done`;
   return {style,label,active:date<=today&&!!(mood||notes||diary||tasks)};
  };
 },[entries,today]);
}
