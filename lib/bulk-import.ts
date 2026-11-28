import {journalDate} from './journal-date.ts';
import {isBookImport,convertBookImport} from './book-import.ts';
import {isNotesBackup,prepareBackup} from './backup-import.ts';
import {freshEntry,suggestList,builtinLists,type Entry,type List} from "./model.ts";
import {listLayout,listDefaults} from "./organization.ts";
import {entrySchema,listSchema} from "./validation.ts";
export type ImportRow={entry:Entry;included:boolean;duplicate:boolean;reason:string};
type Options={destination:string;split:string;year:string;existing:Entry[];lists:List[]};
const labels:Record<string,string>={"diary":"diary","tagebuch":"diary","dream journal":"dream-journal","dreams":"dream-journal","träume":"dream-journal","albums":"albums","alben":"albums","books":"books","bücher":"books","to-dos":"short-term","todos":"short-term","short-term to-dos":"short-term","long-term to-dos":"long-term","next six months":"six-months","book ideas":"book-ideas","philosophy":"philosophy","quick thoughts":"quick-thoughts","notes":"inbox","personal reflections":"reflections"};
export function inferList(text:string){if(/\b(dreamt|dreamed|dream journal|last night i|geträumt|traumtagebuch)\b/i.test(text))return "dream-journal";if(/\b(diary|dear diary|tagebuch)\b/i.test(text)||/^\d{1,2}\.\d{1,2}\.(?:\d{2,4})?[:\s]/.test(text))return "diary";if(/\d+(?:[.,]\d+)?\s*\/\s*10/.test(text)&&/^[^\n]+[-–—][^\n]+/m.test(text))return "albums";return suggestList(text)}
function signature(n:Entry){return JSON.stringify([n.title.trim().toLowerCase(),n.content.trim(),n.creator.trim().toLowerCase(),n.rating])}
function splitSection(text:string,listId:string,mode:string){
 if(mode==="lines")return text.split("\n").filter(x=>x.trim());
 if(mode==="paragraphs")return text.split(/\n\s*\n/).filter(x=>x.trim());
 if(mode==="separators"||/\n\s*---+\s*\n/.test(text))return text.split(/\n\s*---+\s*\n/).filter(x=>x.trim());
 if(listId==="albums"){
  const blocks:string[]=[];let current:string[]=[];
  for(const line of text.split("\n")){if(current.length&&/^[^\s-].+?[-–—].+/.test(line)&&/\d+(?:[.,]\d+)?\s*\/\s*10/.test(current.join("\n"))){blocks.push(current.join("\n").trim());current=[]}current.push(line)}
  if(current.join("").trim())blocks.push(current.join("\n").trim());return blocks;
 }
 if(['diary','dream-journal'].includes(listId))return text.split(/\n(?=(?:Night\s+)?\d{1,2}[./]\d)/i).filter(x=>x.trim());
 const paragraphs=text.split(/\n\s*\n/).filter(x=>x.trim());
 return paragraphs.flatMap(p=>{const lines=p.split("\n");if(lines.length>1&&lines.every(l=>/^\s*[-*•]\s+/.test(l)))return lines;return p.split(/\n(?=(?:Night\s+)?\d{1,2}[./]\d)/i)});
}
export function prepareBulk(text:string,options:Options){
 if(text.length>12_000_000)throw Error("Please split imports larger than 12 MB.");
 const entries:Entry[]=[],extraLists:List[]=[];const now=new Date().toISOString();
 const allowed=new Set([...builtinLists,...options.lists].map(l=>l.id));
 if(text.trim().startsWith("{")||text.trim().startsWith("[")){
  const parsed=JSON.parse(text),value=isBookImport(parsed)?convertBookImport(parsed):parsed;if(isNotesBackup(value)||Array.isArray(value))return prepareBackup(Array.isArray(value)?{entries:value}:value,options.existing,options.lists);const raw=Array.isArray(value)?value:value.entries||value.notes;
  if(!Array.isArray(raw))throw Error("This JSON needs an entries or notes array.");
  if(Array.isArray(value.lists))for(const l of value.lists){const list=listSchema.parse(l);extraLists.push(list);allowed.add(list.id)}
  for(const item of raw){const base=freshEntry("inbox"),content=String(item.content??item.body??item.text??""),listId=options.destination!=="auto"?options.destination:item.listId||inferList(content);
   const e=entrySchema.parse({...base,...item,title:String(item.title||content.split("\n")[0]||"Imported note"),content,listId:allowed.has(listId)?listId:"inbox",createdAt:item.createdAt||null,updatedAt:item.updatedAt??null,importedAt:item.importedAt||now,version:0}) as Entry;entries.push(e);
  }
 }else{
  const sections:{listId:string;text:string}[]=[];let context=options.destination==="auto"?"":options.destination,lines:string[]=[];
  const flush=()=>{if(lines.join("").trim())sections.push({listId:context,text:lines.join("\n").trim()});lines=[]};
  for(const line of text.replace(/\r\n/g,"\n").split("\n")){
   const match=line.match(/^\s*(?:#{1,3}\s*)?([^:\n]{2,35}):\s*(.*)$/),bare=line.replace(/^#{1,3}\s*/,"").trim().toLowerCase();
   const heading=match&&labels[match[1].toLowerCase().trim()]||labels[bare];
   if(heading){flush();context=options.destination==="auto"?heading:options.destination;if(match?.[2])lines.push(match[2])}else lines.push(line);
  }flush();
  for(const section of sections)for(const chunk of splitSection(section.text,options.lists.find(l=>l.id===section.listId)?.kind==="album"?"albums":section.listId,options.split)){
   const content=chunk.trim();if(!content)continue;const listId=section.listId||inferList(content);let title=content.split("\n")[0].replace(/^[-*•#]\s*/,"").slice(0,300),creator="",rating=0;
   if(["book","album"].includes(options.lists.find(l=>l.id===listId)?.kind||builtinLists.find(l=>l.id===listId)?.kind||"")){const parts=title.split(/\s*[-–—]\s*/,2);if(parts.length===2){creator=parts[0];title=parts[1]}const r=content.match(/(\d+(?:[.,]\d+)?)\s*\/\s*10/);if(r){rating=Number(r[1].replace(",","."));if(rating>10)throw Error("A rating is above 10. Correct it in the pasted text first.")}}
   const fields=journalDate(content,options.year,listLayout(options.lists.find(l=>l.id===listId))==="dream");if(["diary","dream"].includes(listLayout(options.lists.find(l=>l.id===listId))))title=(listLayout(options.lists.find(l=>l.id===listId))==="diary"?"Diary":"Dream")+(fields.sourceDate?" · "+fields.sourceDate:" · "+title.slice(0,65));
   entries.push({...freshEntry(listId),status:listDefaults(options.lists.find(l=>l.id===listId)).status,title,creator,rating,content,createdAt:null,updatedAt:null,importedAt:now,...fields});
  }
 }
 if(!entries.length||entries.length>2000)throw Error("Import between 1 and 2,000 entries at a time.");
 const ids=new Set(options.existing.map(e=>e.id)),prints=new Set(options.existing.map(signature)),contents=new Set(options.existing.map(e=>e.content.trim()).filter(Boolean));
 const rows=entries.map(entry=>{const duplicate=ids.has(entry.id)||prints.has(signature(entry))||!!entry.content&&contents.has(entry.content.trim());ids.add(entry.id);prints.add(signature(entry));if(entry.content)contents.add(entry.content.trim());return {entry,duplicate,included:!duplicate,reason:duplicate?"Already present · skipped":entry.listId==="inbox"?"No clear match · review":entry.dateNote||"Suggested from heading or wording"}});
 return {rows,lists:extraLists,settings:undefined,preserveBackup:false};
}
