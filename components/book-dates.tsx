import type {Entry} from '@/lib/model';

export function BookDates({entry}:{entry:Entry}){
 const dates=[['Started',entry.startedDate],['Finished',entry.finishedDate]];
 return <span className="book-dates">
  {dates.map(([label,value])=><span key={label}>
   <span>{label}</span>
   {value?<time dateTime={value}>{new Date(value+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})}</time>:<span className="date-unset">Not set</span>}
  </span>)}
 </span>
}
