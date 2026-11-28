import type {Entry} from './model.ts';

const escapeText=(value:string)=>value.replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/[,;]/g,'\\$&');

function fold(line:string){
 const encoder=new TextEncoder();
 let result='',bytes=0;
 for(const char of line){
  const size=encoder.encode(char).length;
  if(bytes+size>75){result+='\r\n ';bytes=1}
  result+=char;
  bytes+=size;
 }
 return result;
}

export function exportCalendar(entries:Entry[],now=new Date()){
 const stamp=now.toISOString().replace(/[-:]/g,'').replace(/\.\d+Z$/,'Z');
 const events=entries.flatMap(entry=>{
  const day=entry.agendaDate||entry.dueDate;
  if(entry.deletedAt||entry.listId==='apple-calendar'||!/^\d{4}-\d{2}-\d{2}$/.test(day))return [];
  return ['BEGIN:VEVENT',`UID:${escapeText(entry.id)}@iopea`,`DTSTAMP:${stamp}`,`DTSTART;VALUE=DATE:${day.replace(/-/g,'')}`,`SUMMARY:${escapeText(entry.title||'iopea task')}`,'END:VEVENT'];
 });
 if(!events.length)return null;
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//iopea//Calendar Export//EN','CALSCALE:GREGORIAN',...events,'END:VCALENDAR',''].map(fold).join('\r\n');
}
