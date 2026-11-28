import {type Entry,type List} from './model.ts';
import {noteText,textPatch} from './note-features.ts';
import {moveToList} from './organization.ts';
import {entrySchema} from './validation.ts';
export type SplitMode='lines'|'paragraphs'|'sentences'|'bullets';
export function splitNoteText(text:string,mode:SplitMode):string[]{
 const source=text.replace(/\r\n?/g,'\n');let parts:string[];
 if(mode==='paragraphs')parts=source.split(/\n\s*\n/);
 else if(mode==='sentences'){
  // Segment each line independently so list rows without punctuation still separate.
  parts=source.split('\n').flatMap(line=>typeof Intl.Segmenter==='function'?Array.from(new Intl.Segmenter(undefined,{granularity:'sentence'}).segment(line),s=>s.segment):line.split(/(?<=[.!?])\s+/));
 }else if(mode==='bullets')parts=source.split(/\n(?=\s*(?:[-*•]|\d+[.)])\s+)/).map(p=>p.replace(/^\s*(?:[-*•]|\d+[.)])\s+/,''));
 else parts=source.split('\n');
 return parts.map(p=>p.trim()).filter(Boolean);
}
export function initialSplitMode(entry:Entry):SplitMode{const text=noteText(entry);if((text.match(/^\s*(?:[-*•]|\d+[.)])\s+/gm)||[]).length>=2)return 'bullets';if(splitNoteText(text,'sentences').length>splitNoteText(text,'lines').length)return 'sentences';return /\n\s*\n/.test(text)?'paragraphs':'lines'}
export function makeSplitEntries(source:Entry,parts:string[],list:List,now:string):Entry[]{
 if(source.deletedAt)throw Error('Restore this note before splitting it.');
 if(parts.length<2||parts.length>200)throw Error('Choose between 2 and 200 pieces.');
 if(parts.some(p=>!p.trim()||p.length>100000)||parts.join('').length>500000)throw Error('Each piece needs text, and the split must stay below 500,000 characters.');
 return parts.map(text=>entrySchema.parse({...(source.listId===list.id?source:moveToList(source,list)),...textPatch(text),id:crypto.randomUUID(),version:1,createdAt:source.createdAt??null,updatedAt:now,deletedAt:null,splitFromId:source.id,splitFromVersion:source.version,splitAt:now}) as Entry);
}
