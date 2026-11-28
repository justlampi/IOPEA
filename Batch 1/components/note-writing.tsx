import {conceptParts,conceptColor} from '@/lib/concepts';
import {noteText} from '@/lib/note-features';
import type {Entry} from '@/lib/model';
/** Blank paragraphs retain their spacing. Only an explicit # starts a heading. */
export function NoteWriting({entry,album=false,onConcept}:{entry:Entry;album?:boolean;onConcept?:(tag:string)=>void}){
 const text=noteText(entry),title=entry.title.replace(/^#+\s*/,''),body=album?(text.startsWith(entry.title)?text.slice(entry.title.length).replace(/^\n+/,''):text):text;
 const highlight=(part:string)=>conceptParts(part).map((piece,i)=>i%2?<span className="concept-link" style={{textDecorationColor:conceptColor(piece)}} key={i} onClick={onConcept?event=>{event.stopPropagation();onConcept(piece)}:undefined}>{piece}</span>:piece);
 return <div className="note-writing">{album&&<div className="album-heading">{entry.creator&&<span>{entry.creator}</span>}<strong>{title}</strong></div>}{body.split(/(\n\s*\n)/).map((part,i)=>/^\n/.test(part)?<span key={i}>{highlight(part)}</span>:/^#\s+/.test(part)?<strong className="explicit-heading" key={i}>{highlight(part.replace(/^#\s+/,''))}</strong>:<span key={i}>{highlight(part)}</span>)}</div>
}
