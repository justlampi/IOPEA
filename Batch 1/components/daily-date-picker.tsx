import {ChevronLeft,ChevronRight} from 'lucide-react';
import {localDate} from '@/lib/model';
export function DailyDatePicker({day,today,onChange}:{day:string;today:string;onChange:(day:string)=>void}){
 function step(amount:number){const date=new Date(day+'T12:00:00');date.setDate(date.getDate()+amount);onChange(localDate(date))}
 return <div className="daily-date-picker"><button className="iconbutton" aria-label="Previous daily day" onClick={()=>step(-1)}><ChevronLeft size={20}/></button><label><span>{day===today?'Today':'Daily check-in'}</span><input aria-label="Daily check-in date" type="date" value={day} max={today} onChange={e=>{if(e.target.value&&e.target.value<=today)onChange(e.target.value)}}/></label><button className="iconbutton" aria-label="Next daily day" disabled={day>=today} onClick={()=>step(1)}><ChevronRight size={20}/></button>{day!==today&&<button className="textbutton" onClick={()=>onChange(today)}>Today</button>}</div>
}
