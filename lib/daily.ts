import {finishedIn,memberships,setFinished} from './memberships.ts';
import {localDate,type Entry} from './model.ts';
export function agendaDay(n:Entry,today=localDate()){
 const planned=n.agendaDate||n.dueDate;
 if(!memberships(n).includes('daily-agenda'))return '';
 if(finishedIn(n,'daily-agenda'))return n.agendaCompletedDate||planned||'';
 if(!planned)return '';
 return planned<today?today:planned;
}
export function completeAgenda(n:Entry,done:boolean,today=localDate()){return {...setFinished(n,"daily-agenda",done,undefined,true),agendaCompletedDate:done?today:''}}
export function agendaOnDay(n:Entry,day:string,today=localDate()){
 if(!memberships(n).includes('daily-agenda')||n.deletedAt)return false;
 if(day>=today)return agendaDay(n,today)===day;
 const planned=n.agendaDate||n.dueDate;
 if(!planned)return finishedIn(n,'daily-agenda')&&n.agendaCompletedDate===day;
 const end=finishedIn(n,'daily-agenda')?(n.agendaCompletedDate||planned):today;
 return !!planned&&planned<=day&&!!end&&day<=end;
}
export function agendaCarried(n:Entry,day:string){const planned=n.agendaDate||n.dueDate;return !!planned&&planned<day}
export function sortAgenda(entries:Entry[],sort='importance'){
 const importance={high:0,normal:1,low:2};
 return [...entries].sort((a,b)=>Number(finishedIn(a,'daily-agenda'))-Number(finishedIn(b,'daily-agenda'))||(sort==='importance'?importance[a.agendaPriority||'normal']-importance[b.agendaPriority||'normal']:0)||(a.agendaDate||a.dueDate).localeCompare(b.agendaDate||b.dueDate)||a.title.localeCompare(b.title));
}
export function writtenDay(n:Entry){return n.createdAt?localDate(new Date(n.createdAt)):''}
export function importedDay(n:Entry){return n.importedAt?localDate(new Date(n.importedAt)):''}
