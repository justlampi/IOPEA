import {localDate,type Entry,type List} from './model.ts';
export type Layout='note'|'diary'|'dream'|'task'|'book'|'album';
export const layouts:{id:Layout;name:string;description:string;icon:string;kind:List['kind']}[]=[
 {id:'note',name:'Notes',description:'Simple titles and thoughts',icon:'pen',kind:'note'},
 {id:'diary',name:'Diary',description:'Dated entries with room to write',icon:'pen',kind:'note'},
 {id:'dream',name:'Dream journal',description:'Dreams with original date labels',icon:'moon',kind:'note'},
 {id:'task',name:'To-dos',description:'Checkboxes, due dates and date groups',icon:'check',kind:'task'},
 {id:'book',name:'Books',description:'Authors, reading status and ratings',icon:'book',kind:'book'},
 {id:'album',name:'Albums',description:'Artists, listening status and ratings',icon:'disc',kind:'album'}];
export function listLayout(list?:List):Layout{return list?.layout||(list?.id==='diary'?'diary':list?.id==='dream-journal'?'dream':list?.kind)||'note'}
export function relatedLists(id:string,lists:List[]){const current=lists.find(l=>l.id===id);return lists.filter(l=>l.id!==id&&(current?.linkedListIds?.includes(l.id)||l.linkedListIds?.includes(id)))}
export function listDefaults(list?:List){return {status:list?.defaultStatus??(list?.id==='books'?'Read':list?.id==='albums'?'Listened':''),...(list?.id==='daily-agenda'?{agendaDate:localDate(),dueDate:localDate()}:{}),...(['diary','dream'].includes(listLayout(list))?{entryDate:localDate()}: {})}}
export function moveToList(entry:Entry,list:List):Entry{const status=listDefaults(list).status;return {...entry,listId:list.id,alsoIn:[...new Set([...(entry.alsoIn||[]),...(list.id==="daily-agenda"&&entry.listId!=="inbox"?[entry.listId]:[])])].filter(id=>id!==list.id&&id!=="inbox"),...(status?{status}:{}),...(list.id==='daily-agenda'&&entry.listId!=='daily-agenda'&&!entry.agendaDate&&!entry.dueDate?{agendaDate:localDate(),dueDate:localDate()}: {})}}
function day(date:Date,offset=0){return new Date(date.getFullYear(),date.getMonth(),date.getDate()+offset)}
export function dateShortcuts(now=new Date(),weekStart='monday'){
 const start=weekStart==='sunday'?0:1,untilNext=(7-(now.getDay()-start+7)%7);
 return [{label:'Today',date:localDate(now)},{label:'Tomorrow',date:localDate(day(now,1))},{label:'Next week',date:localDate(day(now,untilNext))},{label:'Next month',date:localDate(new Date(now.getFullYear(),now.getMonth()+1,1))}];
}
export function taskGroups(entries:Entry[],now=new Date(),weekStart='monday'){
 const today=localDate(now),tomorrow=localDate(day(now,1)),week=dateShortcuts(now,weekStart)[2].date,nextWeekEnd=localDate(day(new Date(week+'T12:00:00'),7)),nextMonth=localDate(new Date(now.getFullYear(),now.getMonth()+1,1)),afterNextMonth=localDate(new Date(now.getFullYear(),now.getMonth()+2,1));
 const labels=['Overdue','Today','Tomorrow','This week','Next week','This month','Next month','Later','No date','Completed'];
 const groups=labels.map(label=>({label,entries:[] as Entry[]}));
 for(const entry of entries){const d=entry.dueDate;const index=entry.completed?9:!d?8:d<today?0:d===today?1:d===tomorrow?2:d<week?3:d<nextWeekEnd?4:d<nextMonth?5:d<afterNextMonth?6:7;groups[index].entries.push(entry)}
 for(const group of groups)group.entries.sort((a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999')||Number(b.pinned)-Number(a.pinned)||a.title.localeCompare(b.title));
 return groups.filter(g=>g.entries.length);
}
