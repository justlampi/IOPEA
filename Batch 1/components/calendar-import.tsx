import {useState} from 'react';
import {Dialog,DialogContent,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {parseCalendar,calendarList} from '@/lib/calendar-import';
import type {Entry,List} from '@/lib/model';
export function CalendarImport({open,onOpenChange,existing,onImport}:{open:boolean;onOpenChange:(v:boolean)=>void;existing:Entry[];onImport:(notes:Entry[],lists:List[])=>Promise<number>}){
 const [preview,setPreview]=useState<Awaited<ReturnType<typeof parseCalendar>>|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function chooseCalendars(files:File[]){
  if(!files.length)return;
  setPreview(null);
  setError('');
  setBusy(true);
  try{
   if(files.reduce((total,file)=>total+file.size,0)>12_000_000)throw Error('Choose calendar files totaling at most 12 MB.');
   const combined:{entries:Entry[];skipped:number;repeating:number}={entries:[],skipped:0,repeating:0};
   for(const file of files){
    try{
     const result=await parseCalendar(await file.text(),[...existing,...combined.entries]);
     combined.entries.push(...result.entries);
     combined.skipped+=result.skipped;
     combined.repeating+=result.repeating;
    }catch(e){throw Error(file.name+': '+(e as Error).message)}
    if(combined.entries.length>2000)throw Error('Choose fewer files. You can import up to 2,000 new events per batch.');
   }
   setPreview(combined);
  }catch(e){setError((e as Error).message)}
  finally{setBusy(false)}
 }
 return <Dialog open={open} onOpenChange={v=>{if(!busy)onOpenChange(v)}}><DialogContent className="app-dialog"><DialogTitle>Bring your calendar into iopea</DialogTitle><DialogDescription>Preview and import events from several Apple Calendar .ics files together, including past events.</DialogDescription><p>On your Mac, open Calendar, export each calendar with File → Export → Export. Save the .ics files to one folder in Files, then select them together here.</p><p className="footnote">Dates follow the export’s original timezone. Repeating events import their original event only; additional occurrences are not generated.</p><input type="file" multiple accept=".ics,text/calendar" aria-label="Choose calendar files" disabled={busy} onChange={e=>{void chooseCalendars(Array.from(e.target.files||[]));e.target.value=''}}/>{error&&<p role="alert">{error}</p>}{preview&&<><p>{preview.entries.length} new events · {preview.skipped} duplicates or unsupported events skipped · {preview.repeating} repeating events</p><div className="calendar-preview">{preview.entries.map(n=><p key={n.id}>{n.dueDate} — {n.title}</p>)}</div><button className="primary" disabled={busy||!preview.entries.length} onClick={async()=>{setBusy(true);try{await onImport(preview.entries,[calendarList]);setPreview(null);onOpenChange(false)}catch(e){setError((e as Error).message)}finally{setBusy(false)}}}>{busy?'Importing…':'Import reviewed events'}</button></>}</DialogContent></Dialog>
}
