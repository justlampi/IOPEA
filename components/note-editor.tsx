import {concepts} from '@/lib/concepts';
import {markedList,type Marker} from "@/lib/markers";
import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {Dialog,DialogContent,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {BookDateFields,EntryFields} from '@/components/entry-fields';
import {noteText,textPatch,entryDetails} from '@/lib/note-features';
import {filingChoices} from "@/lib/list-tree";
import {TopicStrip} from '@/components/topic-strip';
import {AdditionalLists} from "./additional-lists";
import {TopicGrid} from '@/components/topic-grid';
import {NoteAutosave} from '@/lib/note-autosave';
import {moveToList,dateShortcuts} from '@/lib/organization';
import type {Entry,List} from '@/lib/model';
import {ChevronDown,MoreHorizontal,X,Scissors} from 'lucide-react';
function keepDraft(entry:Entry|null){try{if(entry)localStorage.setItem('commonplace-editor',JSON.stringify(entry));else localStorage.removeItem('commonplace-editor')}catch{}}
export function NoteEditor({markers,entry,lists,save,onClose,onSplit,initialDetails=false}:{markers?:Marker[];entry:Entry;lists:List[];save:(entry:Entry)=>Promise<Entry>;onClose:()=>void;onSplit:(n:Entry)=>void;initialDetails?:boolean}){
 const [viewport,setViewport]=useState<{height:number;center:number}|null>(null);
 useEffect(()=>{const v=window.visualViewport;if(!v)return;const resize=()=>setViewport({height:v.height,center:v.offsetTop+v.height/2});resize();v.addEventListener('resize',resize);v.addEventListener('scroll',resize);return()=>{v.removeEventListener('resize',resize);v.removeEventListener('scroll',resize)}},[]);
 const [draft,setDraft]=useState(entry),[details,setDetails]=useState(initialDetails),[status,setStatus]=useState('Saved'),[error,setError]=useState(''),[closing,setClosing]=useState(false);
 const closeRef=useRef<HTMLButtonElement>(null),detailRef=useRef<HTMLButtonElement>(null),bodyRef=useRef<HTMLTextAreaElement>(null),focused=useRef(false),timer=useRef<ReturnType<typeof setTimeout>|null>(null),alive=useRef(true);
 const [saver]=useState(()=>{
 const queue=new NoteAutosave(entry,save,(_,clean)=>{keepDraft(clean?null:queue.current);setDraft(queue.current);setStatus(clean?'Saved automatically':'Saving…')})
 return queue
 });
 const flush=useCallback(async()=>{if(timer.current)clearTimeout(timer.current);try{setError('');await saver.flush();if(alive.current)setStatus('Saved automatically');return true}catch(e){if(alive.current){setError((e as Error).message);setStatus('Not saved — draft kept')}keepDraft(saver.current);return false}},[saver]);
 function edit(patch:Partial<Entry>){const next={...saver.current,...patch};saver.update(next);setDraft(next);keepDraft(next);setStatus('Saving…');if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(()=>void flush(),550)}
 async function close(){setClosing(true);if(await flush()){keepDraft(null);onClose()}else setClosing(false)}
 useEffect(()=>{alive.current=true;if(saver.dirty){keepDraft(saver.current);timer.current=setTimeout(()=>void flush(),550)}const onHide=()=>{if(document.visibilityState==='hidden')void flush()},onUnload=(e:BeforeUnloadEvent)=>{if(saver.dirty){keepDraft(saver.current);e.preventDefault();e.returnValue=''}};document.addEventListener('visibilitychange',onHide);window.addEventListener('beforeunload',onUnload);return()=>{alive.current=false;if(timer.current)clearTimeout(timer.current);document.removeEventListener('visibilitychange',onHide);window.removeEventListener('beforeunload',onUnload)}},[saver,flush]);
 function toggleDetails(show:boolean){
  setDetails(show);
  requestAnimationFrame(()=>detailRef.current?.focus({preventScroll:true}));
 }
 function focusOnOpen(event:Event){
  event.preventDefault();
  if(focused.current)return;
  focused.current=true;
  const input=bodyRef.current;
  if(entry.version||initialDetails||!input){
   closeRef.current?.focus({preventScroll:true});
   return;
  }
  input.focus({preventScroll:true});
  input.setSelectionRange(input.value.length,input.value.length);
  input.scrollTop=input.scrollHeight;
 }
 const routeMarker=useRef(!entry.version&&entry.listId==='inbox');
 function write(text:string){
  const target=routeMarker.current?markedList(text,lists,markers):undefined;
  const dest=lists.find(l=>l.id===(target||'inbox'));
  edit({...((routeMarker.current&&dest&&dest.id!==draft.listId)?moveToList(draft,dest):{}),...textPatch(text)});
 }
 function choose(id:string){routeMarker.current=false;edit(moveToList(saver.current,lists.find(l=>l.id===id)!))}
 const list=lists.find(l=>l.id===draft.listId);
 return <Dialog open onOpenChange={v=>{if(!v)void close()}}><DialogContent className="note-editor compact-editor autosave-editor" data-short={!!entry.version&&noteText(entry).length<=40} style={viewport?{"--editor-viewport-height":`${viewport.height}px`,"--editor-center":`${viewport.center}px`} as React.CSSProperties:undefined} showCloseButton={false} onOpenAutoFocus={focusOnOpen}><DialogTitle className="sr-only">{entry.version?'Edit note':'New thought'}</DialogTitle><DialogDescription className="sr-only">Your writing saves automatically. Choose List and dates to change how this note is filed.</DialogDescription><header className="editor-top"><span role="status">{status}</span><button ref={closeRef} className="iconbutton" aria-label="Close note" disabled={closing} onClick={()=>void close()}><X size={20}/></button></header>{!details&&list?.kind==='book'&&<BookDateFields entry={draft} edit={edit}/>}<div className="editor-scroll" inert={details}><NoteBody inputRef={bodyRef} text={noteText(draft)} write={write}/></div>{details&&<section className="editor-detail-panel" aria-label="List and date options"><div className="detail-panel-heading"><strong>List & dates</strong><button className="iconbutton" ref={detailRef} aria-label="Hide list and dates" onClick={()=>toggleDetails(false)}><ChevronDown size={18}/></button></div><h3>Choose a list</h3><TopicGrid lists={filingChoices(lists,draft.listId)} value={draft.listId} onChange={choose}/><AdditionalLists lists={lists} primary={draft.listId} values={draft.alsoIn||[]} onChange={alsoIn=>edit({alsoIn,...(alsoIn.includes("daily-agenda")&&!draft.agendaDate?{agendaDate:dateShortcuts()[0].date}:{})})}/><EntryFields entry={draft} list={list} edit={edit} /><details className="note-metadata"><summary>Note metadata</summary><p>Lists · {[draft.listId,...draft.alsoIn||[]].map(id=>"@"+(lists.find(l=>l.id===id)?.name||id)).join(" · ")}</p><p>Concepts · {concepts(noteText(draft)).join(" · ")||"None"}</p>{entryDetails(draft).map(line=><p key={line}>{line}</p>)}</details>{!draft.deletedAt&&<button className="secondary editor-split" disabled={closing||!noteText(draft).trim()} onClick={async()=>{setClosing(true);if(await flush()){keepDraft(null);onSplit(saver.current)}else setClosing(false)}}><Scissors size={16}/>Split into notes</button>}</section>}{error&&<div className="autosave-error" role="alert">{error}<button className="textbutton" onClick={()=>void flush()}>Retry saving</button></div>}{!details&&<footer className="editor-bottom"><button className="editor-detail-toggle" ref={detailRef} onClick={()=>toggleDetails(true)}><MoreHorizontal size={20}/><span>List & dates</span></button><TopicStrip lists={filingChoices(lists,draft.listId)} value={draft.listId} onChange={choose}/></footer>}</DialogContent></Dialog>
}


// The portal mounts after the editor itself. Measure inside it on the first
// layout, then refit only when text or wrapping width changes.
function NoteBody({inputRef,text,write}:{
 inputRef:React.RefObject<HTMLTextAreaElement|null>;
 text:string;
 write:(value:string)=>void;
}){
 useLayoutEffect(()=>{
  const input=inputRef.current!;
  const fit=()=>{
   const scroll=input.scrollTop;
   input.style.height="0px";
   input.style.height=input.scrollHeight+1+"px";
   input.scrollTop=scroll;
  };
  fit();
  let width=input.clientWidth;
  let height=input.clientHeight;
  let endScroll=input.scrollHeight-height;
  const observer=new ResizeObserver(()=>{
   const pinnedToEnd=document.activeElement===input&&input.selectionStart===input.value.length&&input.scrollTop>=endScroll-2;
   const resized=width!==input.clientWidth||height!==input.clientHeight;
   if(input.clientWidth!==width){width=input.clientWidth;fit()}
   height=input.clientHeight;
   endScroll=input.scrollHeight-height;
   // Keep the last line visible when rotating or showing the keyboard.
   if(resized&&pinnedToEnd)input.scrollTop=endScroll;
  });
  observer.observe(input);
  return ()=>observer.disconnect();
 },[inputRef,text]);
 return <textarea ref={inputRef} className="editor-content single-note-text" aria-label="Note text"
  rows={1} placeholder={"Write a thought…\n\nLeave a blank line between ideas."}
  value={text} maxLength={100000} onChange={event=>write(event.target.value)}/>;
}
