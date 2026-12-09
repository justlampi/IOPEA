import {concepts} from './concepts.ts';
import {listPath} from './list-tree.ts';
import {localDate,type Entry,type List} from './model.ts';
export function noteText(n:Entry){return n.rawText??(n.title+(n.content&&n.content!==n.title?'\n\n'+n.content:''))}
export function textPatch(text:string):Pick<Entry,'rawText'|'title'|'content'>{const first=text.split(/\n\s*\n/)[0].trim();const title=(first||text.trim()).slice(0,300);return {rawText:text,title,content:text.startsWith(title)?text.slice(title.length).replace(/^\n+/,''):text}}
export const searchDictionary=[['deleted','Search Recently deleted (example: deleted concert)'],['pinned','Only pinned notes'],['books','Every book list'],['albums','Every album list'],['today','Notes created, dated or due today'],['"deleted"','Use quotes to search for a word literally']] as const;
export function searchNotes(entries:Entry[],query:string,lists:List[],today=localDate()){
 const tokens=query.toLowerCase().trim().match(/"[^"]+"|\S+/g)||[],commands=new Set(tokens.filter(t=>['deleted','pinned','books','albums','today'].includes(t))),words=tokens.filter(t=>!commands.has(t)).map(t=>t.replace(/^"|"$/g,''));
 return entries.filter(n=>commands.has('deleted')?!!n.deletedAt:!n.deletedAt).filter(n=>!commands.has('pinned')||n.pinned).filter(n=>!commands.has('books')||lists.find(l=>l.id===n.listId)?.kind==='book').filter(n=>!commands.has('albums')||lists.find(l=>l.id===n.listId)?.kind==='album').filter(n=>!commands.has('today')||n.entryDate===today||n.dueDate===today||!!n.createdAt&&localDate(new Date(n.createdAt))===today).filter(n=>{const hay=[...(n.alsoIn||[]).map(id=>lists.find(l=>l.id===id)?.name),noteText(n),n.creator,n.comments,n.status,lists.find(l=>l.id===n.listId)?.name,lists.find(l=>l.id===n.listId)?listPath(lists.find(l=>l.id===n.listId)!,lists):''].join(' ').toLowerCase();return words.every(w=>w.startsWith('@')?concepts(noteText(n)).includes(w.normalize()):hay.includes(w))});
}
export function journalDays(now=new Date()){return [0,-1,-2,-3,-4,1].map(offset=>{const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()+offset);return {date:localDate(d),label:offset===0?'Today':offset===1?'Tomorrow':offset===-1?'Yesterday':d.toLocaleDateString(undefined,{weekday:'short',day:'numeric'})}})}
export function toggleHabit(n:Entry,date:string,done:boolean){return {...n,completionDates:done?[...new Set([...(n.completionDates||[]),date])].sort():(n.completionDates||[]).filter(d=>d!==date)}}
export function habitHistory(entries:Entry[],date:string){return entries.filter(n=>n.completionDates?.includes(date))}
export function habitStreaks(n:Entry,today=localDate()){
 const days=[...new Set(n.completionDates||[])].sort(),set=new Set(days);let longest=0,run=0,previous='';
 for(const day of days){const expected=previous?new Date(previous+'T12:00:00'):null;expected?.setDate(expected.getDate()+1);run=expected&&localDate(expected)===day?run+1:1;longest=Math.max(longest,run);previous=day}
 let current=0;const date=new Date(today+'T12:00:00');if(!set.has(today))date.setDate(date.getDate()-1);while(set.has(localDate(date))){current++;date.setDate(date.getDate()-1)}
 return {current,longest,total:days.length};
}
export function bookMatches(n:Entry,filter:string){return filter==='all'||filter==='read'&&n.status==='Read'||filter==='reading'&&n.status==='Reading'||filter==='want'&&n.status==='Want to read'||filter==='inventory'&&n.bookShelf==='inventory'||filter==='wish'&&(n.bookShelf==='wish'||!n.bookShelf&&n.status==='Want to read')}
export function entryDetails(n:Entry):string[]{
 return [
  `Written: ${n.createdAt||'Unknown (imported entry)'}`,`Updated: ${n.updatedAt||'Unknown'}`,
  n.importedAt&&`Imported: ${n.importedAt}`,n.sourceDate&&`Original date: ${n.sourceDate}`,
  n.entryDate&&`Entry date: ${n.entryDate}`,n.dateNote&&`Date note: ${n.dateNote}`,n.dueDate&&`Due: ${n.dueDate}`,
  n.creator&&`Author / artist: ${n.creator}`,n.status&&`Status: ${n.status}`,(n.rating>0||n.ratingSet)&&`Rating: ${n.rating}/10`,
  n.startedDate&&`Started reading: ${n.startedDate}`,n.finishedDate&&`Finished / listened: ${n.finishedDate}`,
  n.bookShelf&&`Bookshelf: ${n.bookShelf==='inventory'?'In my inventory':'Want to get'}`,n.comments&&`Comments: ${n.comments}`,
  n.vibeMood!=null&&`Mood: ${n.vibeMood}/100 (dark to bright)`,n.vibeEnergy!=null&&`Energy: ${n.vibeEnergy}/100 (calm to intense)`,
  n.completionDates?.length&&`Daily check-ins: ${n.completionDates.join(', ')}`,
  n.reflectionCheckedAt&&`Written about: ${n.reflectionCheckedAt}`,
  n.agendaPriority&&`Agenda importance: ${n.agendaPriority}`,n.agendaDate&&`Originally planned: ${n.agendaDate}`,n.agendaCompletedDate&&`Agenda completed: ${n.agendaCompletedDate}`,n.habitHidden&&'Hidden from daily checklist: Yes',n.pinned&&'Pinned: Yes',n.completed&&'Completed: Yes',n.deletedAt&&`RECENTLY DELETED: ${n.deletedAt}`,
 ].filter((v):v is string=>typeof v==='string'&&v.length>0);
}

export function isDoneToday(n:Entry,date=localDate()){return n.listId==='daily-habits'?(n.completionDates||[]).includes(date):n.completed}
