import {useState} from 'react';
type Option={value:string;label:string};
export function SortPicker({value,onChange,options,label}:{value:string;onChange:(v:string)=>void;options:Option[];label:string}){
 const [open,setOpen]=useState(false),[more,setMore]=useState(false);
 const quick=options.filter(o=>o.value==='taskPriority'||o.value.startsWith('createdAt.'));
 return <div className="sort-picker"><button className="compact-control" aria-label={label} aria-expanded={open} onClick={()=>{setOpen(!open);setMore(false)}}>Sort ▾</button>{open&&<div className="sort-choices">{!more&&<button className="compact-control sort-more" aria-label="More sort options" onClick={()=>setMore(true)}>…</button>}{(more?[...quick,...options.filter(o=>!quick.includes(o))]:quick).map(o=><button className="compact-control" key={o.value} aria-pressed={value===o.value} onClick={()=>{onChange(o.value);setOpen(false)}}>{o.label}</button>)}</div>}</div>
}
