import {freshEntry,type Entry,type List} from './model.ts';
export const calendarList:List={id:'apple-calendar',name:'Apple Calendar',icon:'calendar',color:'#5687c4',kind:'note'};
const unescape=(s:string)=>s.replace(/\\[nN]/g,'\n').replace(/\\([,;\\])/g,'$1');
export async function parseCalendar(text:string,existing:Entry[]=[]){
 if(!text.includes('BEGIN:VCALENDAR'))throw Error('Choose an exported .ics calendar file.');
 const blocks=text.replace(/\r\n/g,'\n').replace(/\n[ \t]/g,'').match(/BEGIN:VEVENT\n[\s\S]*?END:VEVENT/g)||[];
 if(blocks.length>2000)throw Error('Please import at most 2,000 calendar events at once.');
 const entries:Entry[]=[];let skipped=0,repeating=0;
 for(const block of blocks){const fields=new Map<string,string>();for(const line of block.split('\n')){const i=line.indexOf(':');if(i>0){const key=line.slice(0,i);if(!key.startsWith('BEGIN')&&!key.startsWith('END'))fields.set(key,line.slice(i+1))}}
 const get=(key:string)=>[...fields].find(([k])=>k.split(';')[0]===key)?.[1]||'';
 const raw=get('DTSTART'),m=raw.match(/^(\d{4})(\d{2})(\d{2})(?:T\d{6}Z?)?$/);if(!m||get('STATUS')==='CANCELLED'){skipped++;continue}const date=`${m[1]}-${m[2]}-${m[3]}`;if(Number.isNaN(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date){skipped++;continue}
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode((get('UID')||block)+'|'+get('RECURRENCE-ID')));const id='ics-'+Array.from(new Uint8Array(hash)).map(v=>v.toString(16).padStart(2,'0')).join('');
 if(existing.some(n=>n.id===id)||entries.some(n=>n.id===id)){skipped++;continue}
 const rule=get('RRULE');if(rule)repeating++;
 const details=[unescape(get('DESCRIPTION')),get('LOCATION')?`Location: ${unescape(get('LOCATION'))}`:'',`Original start: ${[...fields].find(([k])=>k.split(';')[0]==='DTSTART')?.join(':')}`,get('DTEND')?`Original end: ${get('DTEND')}`:'',rule?`Repeating event: ${rule}\nOnly the original event is imported; repeats are not expanded.`:''].filter(Boolean).join('\n\n');
 entries.push({...freshEntry(calendarList.id),id,title:(unescape(get('SUMMARY'))||'Calendar event').slice(0,300),content:details,createdAt:null,updatedAt:null,importedAt:new Date().toISOString(),dueDate:date,entryDate:date,sourceDate:raw,dateNote:'Date as written in the calendar export; original time and timezone kept in text.'});
 }
 return {entries,skipped,repeating};
}
