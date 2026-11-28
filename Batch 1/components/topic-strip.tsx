import {listPath} from '@/lib/list-tree';
import {useEffect,useRef} from 'react';
import type {List} from '@/lib/model';
export function TopicStrip({lists,value,onChange}:{lists:List[];value:string;onChange:(id:string)=>void}){
 const strip=useRef<HTMLDivElement>(null);
 useEffect(()=>{const box=strip.current,selected=box?.querySelector<HTMLButtonElement>('[aria-pressed=true]');if(box&&selected)box.scrollLeft=Math.max(0,selected.offsetLeft-box.offsetLeft-8)},[value]);
 return <div ref={strip} className="topic-strip" data-horizontal-interaction aria-label="Quick list choices">{lists.map(l=><button key={l.id} type="button" aria-pressed={l.id===value} style={{'--topic-color':l.color} as React.CSSProperties} onClick={()=>onChange(l.id)}><i/>{listPath(l,lists)}</button>)}</div>;
}
