import {localDate,type Entry} from './model.ts';

export const activityKinds=['written','completed','deleted','imported'] as const;
export type ActivityKind=(typeof activityKinds)[number];
export type NoteActivity={entry:Entry;day:string;kind:ActivityKind};

function activityDay(value?:string|null){
 if(!value)return '';
 if(/^\d{4}-\d{2}-\d{2}$/.test(value))return value;
 const date=new Date(value);
 return Number.isNaN(date.getTime())?'':localDate(date);
}

export function monthDays(month:Date){
 const year=month.getFullYear(), index=month.getMonth();
 const count=new Date(year,index+1,0).getDate();
 return Array.from({length:count},(_,day)=>localDate(new Date(year,index,day+1)));
}

export function calendarActivity(entries:Entry[],days:string[]){
 const eventsByDay=new Map(days.map(day=>[day,[] as NoteActivity[]]));
 for(const entry of entries){
  const record=(kind:ActivityKind,value?:string|null)=>{
   const day=activityDay(value);
   eventsByDay.get(day)?.push({entry,kind,day});
  };
  record('written',entry.createdAt);
  record('deleted',entry.deletedAt);
  record('imported',entry.importedAt);

  const agendaTimestamp=entry.completedIn?.['daily-agenda'];
  const completionDays=new Set(entry.completionDates||[]);
  if(entry.agendaCompletedDate)completionDays.add(entry.agendaCompletedDate);
  for(const time of Object.values(entry.completedIn||{})){
   // Agenda actions can update every membership at once. Use the actual agenda day.
   if(entry.agendaCompletedDate&&time===agendaTimestamp)continue;
   const day=activityDay(time);
   if(day)completionDays.add(day);
  }
  for(const day of completionDays)record('completed',day);
 }
 return eventsByDay;
}

export function activityCounts(events:NoteActivity[]){
 const counts={written:0,completed:0,deleted:0,imported:0};
 for(const event of events)counts[event.kind]++;
 return counts;
}
