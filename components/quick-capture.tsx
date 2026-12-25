import {words} from '@/lib/word-stats';
import {firstQuote} from '@/lib/colorways';
import {localDate} from "@/lib/model";
import {markedList,type Marker} from "@/lib/markers";
import {memo,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {Maximize2,Minimize2,MoreHorizontal,Sparkles,LoaderCircle,ArrowUp} from 'lucide-react';
import {freshEntry,suggestList,suggestedDate,type Entry,type List} from '@/lib/model';
import {listDefaults} from '@/lib/organization';
import {textPatch} from '@/lib/note-features';
import {EntryFields} from '@/components/entry-fields';


import {AdditionalLists} from "./additional-lists";
import {TopicStrip} from "./topic-strip";
import {TopicGrid} from '@/components/topic-grid';
import {toast} from 'sonner';
function storeDraft(key:string,value:unknown){try{if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,JSON.stringify(value))}catch{toast.error("Draft storage unavailable. Keep this page open and save before leaving.",{id:"quick-storage"})}}
function readText(key:string){try{const text=JSON.parse(localStorage.getItem(key)||'null');return typeof text==='string'?text:''}catch{return ''}}
export const QuickCapture=memo(function QuickCapture({widget,writingDay,onExpand,quotes,markers,lists,defaultListId,autoSort,blocked,save}:{widget?:boolean;writingDay?:string;onExpand?:()=>void;quotes?:string[];markers?:Marker[];lists:List[];defaultListId:string;autoSort:boolean;blocked:boolean;save:(n:Entry)=>Promise<Entry>}){
 const draftKey=widget?"commonplace-widget":"commonplace-quick";
 const inputId=widget?"widget-writing":"quick-writing";
 const initialList=onExpand||widget?'auto':defaultListId;
 const [quick,setQuick]=useState(()=>readText(draftKey)),[quickList,setQuickList]=useState(initialList),[quickFields,setQuickFields]=useState<Partial<Entry>>({}),[quickDue,setQuickDue]=useState(''),[busy,setBusy]=useState(false);
 const [captureExpanded,setCaptureExpanded]=useState(false),[captureOptions,setCaptureOptions]=useState(false);
 const pool=quotes?.filter(q=>q.trim())||[];
 const [seed,setSeed]=useState(Math.random);
 const isDiary=defaultListId==='diary', isShortTerm=defaultListId==='short-term';
 const entryLabel=isDiary?'Diary entry':isShortTerm?'New to-do':undefined;
 const placeholder=isDiary?'Write about your day…':isShortTerm?'What needs doing?':pool[Math.floor(seed*pool.length)]||firstQuote;
 const inputRef=useRef<HTMLTextAreaElement>(null),quickId=useRef<string|null>(null),textRef=useRef(quick);textRef.current=quick;
 useLayoutEffect(()=>{
  const input=inputRef.current;
  if(!widget||!input||captureExpanded)return;
  function fit(){
   if(!input)return;
   input.style.height="0px";
   const css=getComputedStyle(input);
   const max=6*parseFloat(css.lineHeight)+parseFloat(css.paddingTop)+parseFloat(css.paddingBottom);
   input.style.height=Math.ceil(Math.min(input.scrollHeight,max))+"px";
  }
  fit();
  window.addEventListener("resize",fit);
  return ()=>{window.removeEventListener("resize",fit);input.style.removeProperty("height")};
 },[widget,quick,captureExpanded,captureOptions]);
 useEffect(()=>{setQuickList(initialList);setQuickFields({});setQuickDue('')},[initialList]);
 useEffect(()=>{const before=(e:BeforeUnloadEvent)=>{if(textRef.current.trim()){e.preventDefault();e.returnValue=''}};window.addEventListener('beforeunload',before);return()=>window.removeEventListener('beforeunload',before)},[]);
 const wordCount=writingDay?words(quick).length:0;
 const suggested=autoSort?suggestList(quick):"inbox";
 const effectiveQuickList=((quickList==='auto'||!widget&&!onExpand&&quickList==='inbox')&&markedList(quick,lists,markers))||(quickList==='auto'?(lists.some(l=>l.id===suggested)?suggested:'inbox'):quickList),quickDestination=lists.find(l=>l.id===effectiveQuickList)||lists[0],orderedLists=lists;
 async function capture(){if(!quick.trim()||busy||blocked)return;setBusy(true);const note={...freshEntry(effectiveQuickList),...listDefaults(quickDestination),...quickFields,...textPatch(quick)};note.alsoIn=note.alsoIn?.filter(id=>id!==note.listId);if(note.alsoIn?.includes("daily-agenda")&&!note.agendaDate)note.agendaDate=localDate();quickId.current??=note.id;note.id=quickId.current;if(!('dueDate' in quickFields))note.dueDate=quickDestination.kind==='task'?quickDue||suggestedDate(quick):'';try{await save(note);setSeed(Math.random());setQuick('');setQuickList(initialList);setQuickDue('');setQuickFields({});setCaptureOptions(false);quickId.current=null;storeDraft(draftKey,null);toast.success(`Saved to ${quickDestination.name}`)}catch(e){toast.error((e as Error).message)}finally{setBusy(false)}}
 return <section onKeyDown={event=>{
  if(event.key!=='Escape'||!captureOptions)return;
  event.stopPropagation();
  setCaptureOptions(false);
  event.currentTarget.querySelector<HTMLButtonElement>('.capture-options-toggle')?.focus();
 }} className={`capture ${widget?"widget-writer":""} ${captureExpanded?'capture-expanded':''}`}><div className="capture-heading"><label htmlFor={inputId} className="capture-title">{writingDay?<time dateTime={writingDay}>{new Date(writingDay+"T12:00:00").toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"})}</time>:<Sparkles size={17}/>}{entryLabel||'What’s on your mind?'}</label><div><button className="iconbutton" aria-label={captureExpanded?"Shrink writing area":"Expand writing area"} aria-pressed={captureExpanded} onClick={()=>{if(onExpand){setCaptureOptions(false);onExpand()}else setCaptureExpanded(!captureExpanded)}}>{captureExpanded?<Minimize2 size={18}/>:<Maximize2 size={18}/>}</button><button className="iconbutton capture-options-toggle" aria-label="Choose lists and capture options" aria-expanded={captureOptions} onClick={()=>setCaptureOptions(!captureOptions)}><MoreHorizontal size={20}/></button></div></div><p className="capture-hint">Press Return twice to save a thought. Shift + Return keeps a blank line.</p><textarea id={inputId} readOnly={busy} ref={inputRef} aria-label={entryLabel||'Quick thought'} value={quick} onChange={e=>{setQuick(e.target.value);storeDraft(draftKey,e.target.value)}} onKeyDown={e=>{if(!e.nativeEvent.isComposing&&e.key==="Enter"&&((e.metaKey||e.ctrlKey)||(!e.shiftKey&&e.currentTarget.selectionStart===quick.length&&quick.endsWith("\n")&&quick.trim()))){e.preventDefault();capture()}}} placeholder={placeholder}/><div className="capture-bottom">{writingDay&&quick.trim()&&<small className="writing-count">{wordCount} {wordCount===1?"word":"words"}</small>}{widget?<TopicStrip lists={orderedLists} value={effectiveQuickList} onChange={id=>{setQuickList(id);setQuickFields({});setQuickDue("")}}/>:<span className="capture-destination">{quick.trim()&&quickDestination&&<>{writingDay&&<i style={{background:quickDestination.color}}/>}{quickDestination.name}</>}</span>}<button disabled={!quick.trim()||busy||blocked} onPointerDown={e=>e.preventDefault()} onClick={capture} className="capture-submit" aria-label="Save thought" aria-keyshortcuts="Meta+Enter Control+Enter" title={blocked?"Wait for your notebook to load":!quick.trim()?"Write something to save":/Mac/.test(navigator.platform)?"Save thought (⌘ Return)":"Save thought (Ctrl Enter)"}>{busy?<LoaderCircle size={18} className="spin"/>:<ArrowUp size={18}/>}</button></div>{captureOptions&&<div className="capture-options"><h3>Choose a list</h3><TopicGrid lists={orderedLists} value={effectiveQuickList} onChange={id=>{setQuickList(id);setQuickFields({});setQuickDue("")}}/><AdditionalLists lists={lists} primary={effectiveQuickList} values={quickFields.alsoIn||[]} onChange={alsoIn=>{setQuickList(effectiveQuickList);setQuickFields(old=>({...old,alsoIn}))}}/><EntryFields key={effectiveQuickList} compact entry={{...freshEntry(effectiveQuickList),...listDefaults(quickDestination),...quickFields,dueDate:quickFields.dueDate??quickDue}} list={quickDestination} edit={patch=>{setQuickList(effectiveQuickList);setQuickFields(old=>({...old,...patch}))}}/><div className="capture-option-actions"><button className="secondary" onClick={()=>setCaptureOptions(false)}>Close</button><button className="secondary" disabled={!quick.trim()||busy||blocked} onClick={capture}>Send ↑</button></div></div>}</section>;
});
