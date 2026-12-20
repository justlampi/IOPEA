"use client";
import {useRef,useState,useMemo} from "react";
import {Dialog,DialogContent,DialogTitle,DialogDescription} from "@/components/ui/dialog";
import {Checkbox} from "@/components/ui/checkbox";
import {prepareBulk,type ImportRow,inferList} from "@/lib/bulk-import";
import {readBackupZip,type ArchiveChoice,type BackupImportOptions} from "@/lib/backup-import";
import {type Entry,type List,type Settings} from "@/lib/model";
import {TopicGrid} from "@/components/topic-grid";
import {listPath,DELETED_DESTINATION} from "@/lib/list-tree";
import {reviewChanges,reviewDestinations,oldestFirst} from "@/lib/collection-tools";
import {inferList as suggestReviewList} from "@/lib/bulk-import";
import {noteText} from "@/lib/note-features";
import {Upload,ArrowRight,X,FolderPlus} from "lucide-react";
export function BulkImport({open,onOpenChange,existing,lists,onImport}:{open:boolean;onOpenChange:(v:boolean)=>void;existing:Entry[];lists:List[];onImport:(entries:Entry[],lists:List[],options?:BackupImportOptions)=>Promise<number>}){
 const [text,setText]=useState(""),[destination,setDestination]=useState("auto"),[split,setSplit]=useState("auto"),[year,setYear]=useState(""),[rows,setRows]=useState<ImportRow[]>([]),[custom,setCustom]=useState<List[]>([]),[error,setError]=useState(""),[busy,setBusy]=useState(false),[moveTo,setMoveTo]=useState("diary");
 const options=[...lists,...custom.filter(l=>!lists.some(x=>x.id===l.id))],count=rows.filter(r=>r.included).length;
 const [archives,setArchives]=useState<ArchiveChoice[]>([]),[archiveName,setArchiveName]=useState(''),[archiveMessage,setArchiveMessage]=useState(''),[preserveBackup,setPreserveBackup]=useState(false),[backupSettings,setBackupSettings]=useState<Settings|undefined>(),[restoreSettings,setRestoreSettings]=useState(false);
 function stage(documents:{text:string;name:string}[]){
  const next:ImportRow[]=[],extra:List[]=[];let preferences:Settings|undefined,backup=false;
  for(const document of documents){const result=prepareBulk(document.text,{destination,split,year,existing:[...existing,...next.map(r=>r.entry)],lists:[...lists,...extra]});if(result.preserveBackup&&documents.length>1)throw Error('Choose one complete backup at a time so different snapshots are not mixed.');next.push(...result.rows);extra.push(...result.lists);backup=result.preserveBackup;preferences=result.settings;}
  if(next.length>2000)throw Error('Import at most 2,000 entries at once. Nothing was imported.');
  setRows(next);setCustom(extra);setPreserveBackup(backup);setBackupSettings(preferences);setRestoreSettings(!!preferences&&existing.length===0);setError('');
 }
 function preview(value=text){setRows([]);try{stage([{name:'Pasted notes',text:value}])}catch(e){setError((e as Error).message)}}
 async function chooseFiles(files:File[]){
  if(!files.length)return;setBusy(true);setRows([]);setArchives([]);setArchiveName('');setArchiveMessage('');setBackupSettings(undefined);setPreserveBackup(false);setError('');
  try{
   if(files.some(f=>/\.zip$/i.test(f.name))){
    if(files.length!==1)throw Error('Choose one ZIP at a time.');
    if(files[0].size>100_000_000)throw Error('Choose a ZIP smaller than 100 MB.');
    const result=readBackupZip(new Uint8Array(await files[0].arrayBuffer()));setArchiveMessage(result.message);setArchives(result.choices);
    if(result.choices.length===1){setArchiveName(result.choices[0].name);stage(result.choices)}else if(!result.choices.length)stage(result.documents);
   }else{if(files.reduce((n,f)=>n+f.size,0)>12_000_000)throw Error('Choose files totaling less than 12 MB.');stage(await Promise.all(files.map(async file=>({name:file.name,text:await file.text()}))))}
   setText('');
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 const edit=(index:number,patch:Partial<Entry>)=>setRows(old=>old.map((r,i)=>i===index?{...r,entry:{...r.entry,...patch,...(("title" in patch||"content" in patch)?{rawText:undefined}:{})}}:r));
 async function save(){setBusy(true);try{await onImport(rows.filter(r=>r.included).map(r=>r.entry),custom,{preserveBackup,settings:restoreSettings?backupSettings:undefined});setRows([]);setText("");setCustom([]);setArchives([]);setArchiveMessage('');setBackupSettings(undefined);onOpenChange(false);setError("")}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 return <Dialog open={open} onOpenChange={v=>{if(!busy)onOpenChange(v)}}><DialogContent className="app-dialog bulk-dialog"><DialogTitle>Bring everything into place.</DialogTitle><DialogDescription>Paste notes, choose text files, or import an older JSON or ZIP backup. Review before saving. Everything is read on this device.</DialogDescription>
 <div className="bulk-options"><label>Starting list<select aria-label="Import starting list" className="field" value={destination} onChange={e=>{setDestination(e.target.value);setRows([])}}><option value="auto">Suggest automatically</option>{lists.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select></label><label>Separate entries by<select aria-label="Separate imported entries by" className="field" value={split} onChange={e=>{setSplit(e.target.value);setRows([])}}><option value="auto">Recognize the format</option><option value="paragraphs">Blank lines</option><option value="lines">Each line</option><option value="separators">Lines containing ---</option></select></label><label>Missing year, if known<input aria-label="Year for imported entries" className="field" type="number" min="1900" max="2100" placeholder="Leave unknown" value={year} onChange={e=>{setYear(e.target.value);setRows([])}}/></label></div>
 <input className="file-input" aria-label="Bulk import files" type="file" multiple accept=".txt,.md,.json,.zip,text/plain,application/json,application/zip" disabled={busy} onChange={e=>{void chooseFiles(Array.from(e.target.files||[]));e.target.value=''}}/>
 {archiveMessage&&<p className="import-backup-info">{archiveMessage}</p>}
 {archives.length>1&&<label>Choose a backup inside this ZIP<select className="field" aria-label="Backup inside ZIP" value={archiveName} onChange={e=>{setArchiveName(e.target.value);setRows([]);const choice=archives.find(a=>a.name===e.target.value);if(choice)preview(choice.text)}}><option value="">Choose a backup…</option>{archives.map(a=><option value={a.name} key={a.name}>{a.name} · {a.count} notes</option>)}</select></label>}
 {preserveBackup&&rows.length>0&&<div className="import-backup-info"><strong>Backup import</strong><p>Original text, dates, ratings, deleted notes and additional saved fields are kept. Identical entries are skipped; different versions of the same note become separate copies. Existing notes are not replaced.</p>{backupSettings&&<label className="pin-toggle"><input type="checkbox" checked={restoreSettings} onChange={e=>setRestoreSettings(e.target.checked)}/>Use this backup’s settings, list colors and order</label>}<p>A recovery copy is kept before importing.</p></div>}

 <textarea aria-label="Paste bulk notes" className="field bulk-paste" value={text} onChange={e=>{setText(e.target.value);setRows([]);setArchives([]);setArchiveMessage("");setPreserveBackup(false);setBackupSettings(undefined)}} placeholder={"Diary:\n5.5.26: Today I finished my book…\n\nDream Journal:\nNight 5/6.5: I dreamed…\n\nAlbums:\nArtist - Album\n- My thoughts\n- 8.65/10"}/>
 <button className="secondary" disabled={!text.trim()||busy} onClick={()=>preview()}><Upload size={16}/>Split & suggest lists</button>
 {error&&<p className="error-banner" role="alert">{error}</p>}
 {rows.length>0&&<><div className="bulk-summary"><strong>{count} selected of {rows.length}</strong><span>{rows.filter(r=>r.duplicate).length} duplicates skipped · originals kept as written</span></div><div className="bulk-actions"><button className="textbutton" onClick={()=>setRows(old=>old.map(r=>({...r,included:!r.duplicate})))}>Select all new</button><button className="textbutton" onClick={()=>setRows(old=>old.map(r=>({...r,included:false})))}>Select none</button><select className="field" aria-label="Move selected imports to" value={moveTo} onChange={e=>setMoveTo(e.target.value)}>{options.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select><button className="secondary" disabled={!count} onClick={()=>setRows(old=>old.map(r=>r.included?{...r,entry:{...r.entry,listId:moveTo}}:r))}>Apply list</button></div>
 <div className="import-review-list">{rows.map((r,i)=><article className={r.included?"import-review":"import-review skipped"} key={r.entry.id+"-"+i}><div className="import-review-top"><Checkbox aria-label={"Include entry "+(i+1)} checked={r.included} disabled={r.duplicate||busy} onCheckedChange={v=>setRows(old=>old.map((x,j)=>i===j?{...x,included:v===true}:x))}/><input className="field" aria-label={"Import title "+(i+1)} value={r.entry.title} disabled={r.duplicate} onChange={e=>edit(i,{title:e.target.value})}/><button className="iconbutton" aria-label={"Skip entry "+(i+1)} onClick={()=>setRows(old=>old.map((x,j)=>j===i?{...x,included:false}:x))}><X size={16}/></button></div><div className="import-review-meta"><select className="field" aria-label={"Import list "+(i+1)} value={r.entry.listId} disabled={r.duplicate} onChange={e=>edit(i,{listId:e.target.value})}>{options.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select><span>{r.reason}</span></div><details><summary>Review text{r.entry.rating>0?" · "+r.entry.rating+"/10":""}{r.entry.sourceDate?" · "+r.entry.sourceDate:""}</summary><textarea className="field" aria-label={"Import content "+(i+1)} value={r.entry.content} disabled={r.duplicate} onChange={e=>edit(i,{content:e.target.value})}/><div className="editor-fields"><label>Entry date<input aria-label={"Import date "+(i+1)} className="field" type="date" value={r.entry.entryDate||""} onChange={e=>edit(i,{entryDate:e.target.value})}/></label>{["book","album"].includes(options.find(l=>l.id===r.entry.listId)?.kind||"")&&<label>Rating / 10<input aria-label={"Import rating "+(i+1)} className="field" type="number" step=".01" min="0" max="10" value={r.entry.rating} onChange={e=>edit(i,{rating:Number(e.target.value)})}/></label>}</div>{["book","album"].includes(options.find(l=>l.id===r.entry.listId)?.kind||"")&&<label>Author / artist<input className="field" aria-label={"Import creator "+(i+1)} value={r.entry.creator} onChange={e=>edit(i,{creator:e.target.value})}/></label>}</details></article>)}</div><button className="primary bulk-save" disabled={(!count&&!(preserveBackup&&(restoreSettings||custom.length)))||busy} onClick={save}>{busy?"Saving on this device…":count?`Import ${count} entries`:"Import backup settings & lists"}<ArrowRight size={16}/></button></>}
 </DialogContent></Dialog>
}
export function SortReview({entries,lists,onClose,onSave,suggestions,onSuggestionsChange,parentId,onCreateList}:{entries:Entry[];lists:List[];onClose:()=>void;onSave:(entries:Entry[])=>Promise<void>;suggestions:boolean;onSuggestionsChange:(enabled:boolean)=>void;parentId?:string;onCreateList:(name:string)=>Promise<void>}){
 const [choices,setChoices]=useState<Record<string,string>>({});
 const [finished,setFinished]=useState<Record<string,boolean>>({});
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 const [members,setMembers]=useState<Record<string,string[]>>({});
 const [multi,setMulti]=useState('');
 const [creating,setCreating]=useState(false),[newName,setNewName]=useState('');
 async function createList(event:React.FormEvent){
  event.preventDefault();
  const name=newName.trim();
  if(!name||busy)return;
  setBusy(true);
  setError("");
  try{
   await onCreateList(name);
   setNewName("");
   setCreating(false);
  }catch(error){setError((error as Error).message)}
  finally{setBusy(false)}
 }
 const [index,setIndex]=useState(0);
 const queue=useMemo(()=>oldestFirst(entries,true),[entries]);
 const position=useRef<HTMLSpanElement>(null);
 const swipe=useRef<{x:number;y:number}|null>(null);
 function step(delta:number){
  setMulti('');
  if(document.activeElement?.closest('.sorting-notes'))position.current?.focus({preventScroll:true});
  setIndex(current=>Math.max(0,Math.min(queue.length,current+delta)));
 }

 const hold=useRef<ReturnType<typeof setTimeout>|undefined>(undefined),held=useRef(false);
 const destinations=parentId?reviewDestinations(lists,parentId):lists.filter(l=>!l.deletedAt),auto=suggestions&&!parentId;
 const staged=new Map(reviewChanges(entries,choices,auto,suggestReviewList,lists,parentId,finished).map(note=>[note.id,note]));
 const changes=entries.flatMap(n=>{
  const updated=staged.get(n.id);
  const selected=members[n.id];
  if(!selected)return updated?[updated]:[];
  const [listId,...alsoIn]=selected;
  if(!updated&&listId===n.listId&&JSON.stringify(alsoIn)===JSON.stringify(n.alsoIn||[]))return [];
  return [{...(updated||n),listId,alsoIn}];
 });
 const deletions=changes.filter(n=>n.listId===DELETED_DESTINATION).length;
 const name=lists.find(l=>l.id===parentId)?.name||'Inbox';
 async function apply(){
  setBusy(true);
  try{if(changes.length)await onSave(changes);onClose()}
  catch(e){setError((e as Error).message)}
  finally{setBusy(false)}
 }
 return <Dialog open onOpenChange={v=>{if(!v&&!busy)onClose()}}>
  <DialogContent className="app-dialog bulk-dialog sorting-dialog">
   <div className="sorting-heading">
    <div className="review-title"><DialogTitle>Sort {name}</DialogTitle>
     <span ref={position} tabIndex={-1} role="status">{index<queue.length?`${index+1}/${queue.length} ${queue.length===1?"note":"notes"}`:"End of review"}</span>
    </div>
    <div className="review-help"><DialogDescription>Tap to file · Hold for several</DialogDescription>
     {!parentId&&<button className="suggestion-toggle" aria-label="Automatic suggestions" aria-pressed={suggestions} disabled={busy} onClick={()=>onSuggestionsChange(!suggestions)}>Auto suggestions {suggestions?'on':'off'}</button>}
    </div>
   </div>
   <div className="sorting-notes" key={index} data-horizontal-interaction>
    {queue.slice(index,index+1).map(n=>{
     const destination=choices[n.id]??(auto?suggestReviewList(noteText(n)):n.listId);
     return <article className={`sort-review-row ${destination===DELETED_DESTINATION?'staged-delete':''}`} key={n.id} aria-label={`Note ${index+1}`}>
      <header className="sorting-card-text"
       onTouchStart={e=>{const t=e.touches[0];swipe.current={x:t.clientX,y:t.clientY}}}
       onTouchCancel={()=>{swipe.current=null}}
       onTouchEnd={e=>{
        const start=swipe.current;
        swipe.current=null;
        if(!start||busy||window.getSelection()?.toString())return;
        const t=e.changedTouches[0], dx=t.clientX-start.x,dy=t.clientY-start.y;
        if(Math.abs(dx)>65&&Math.abs(dx)>2*Math.abs(dy))step(dx<0?1:-1);
       }}><span>{noteText(n)}</span></header>
      <fieldset disabled={busy}>
       <div className="topic-grid filing-grid" style={{"--columns":Math.min(7,Math.max(4,Math.ceil((destinations.length+1)/6)))} as React.CSSProperties} role="group" aria-label={`Destination for note ${index+1}`}>{destinations.map(l=>{
        const selected=members[n.id]||[destination,...n.alsoIn||[]];
        function select(ids:string[]){setMembers(old=>({...old,[n.id]:ids}));setChoices(old=>({...old,[n.id]:ids[0]}))}
        function begin(){held.current=true;setMulti(n.id);select([l.id,...selected.filter(id=>id!==l.id&&id!==n.listId&&id!==DELETED_DESTINATION)])}
        return <button key={l.id} className="topic-tile" aria-label={listPath(l,lists)} title={listPath(l,lists)} style={{'--topic-color':l.color} as React.CSSProperties} aria-pressed={selected.includes(l.id)}
         onContextMenu={e=>{e.preventDefault();clearTimeout(hold.current);begin()}}
         onPointerDown={()=>{held.current=false;clearTimeout(hold.current);hold.current=setTimeout(begin,450)}}
         onPointerUp={()=>clearTimeout(hold.current)} onPointerCancel={()=>clearTimeout(hold.current)} onPointerLeave={()=>clearTimeout(hold.current)}
         onClick={()=>{if(held.current){held.current=false;return}if(multi!==n.id){select([l.id,...(parentId?[n.listId,...n.alsoIn||[]].filter(id=>id!==parentId&&id!==l.id):[])]);step(1);return}const ids=selected.includes(l.id)?selected.filter(id=>id!==l.id):[...selected,l.id];if(ids.length)select(ids)}}><i/>{destinations.some(other=>other.id!==l.id&&other.name===l.name)?listPath(l,lists):l.name}</button>
       })}
        <button type="button" className="topic-tile sort-add-list" aria-expanded={creating} onClick={()=>setCreating(value=>!value)}><FolderPlus size={16}/>New list</button>
       </div>
       {creating&&<form className="sort-new-list" onSubmit={createList}>
        <input className="field" aria-label="New list name" placeholder="List name" value={newName} maxLength={100} onChange={event=>setNewName(event.target.value)} autoFocus/>
        <button className="secondary" disabled={!newName.trim()||busy}>Create</button>
       </form>}
       <div className="sorting-actions">
        <button className="secondary danger" aria-pressed={destination===DELETED_DESTINATION} onClick={()=>{setMembers(old=>{const next={...old};delete next[n.id];return next});setFinished(old=>{const next={...old};delete next[n.id];return next});setMulti("");setChoices(old=>({...old,[n.id]:DELETED_DESTINATION}));step(1)}}>Delete</button>
        <label className="secondary sorting-finished"><input type="checkbox" checked={destination!==DELETED_DESTINATION&&(finished[n.id]??n.completed)} onChange={e=>{const checked=e.target.checked;setFinished(old=>({...old,[n.id]:checked}));if(checked&&destination===DELETED_DESTINATION)setChoices(old=>({...old,[n.id]:n.listId}))}}/>Completed</label>
        <button className="secondary" aria-pressed={choices[n.id]===n.listId} onClick={()=>{setMembers(old=>{const next={...old};delete next[n.id];return next});setMulti("");setChoices(old=>({...old,[n.id]:n.listId}));step(1)}}>Keep here</button>
       </div>
      </fieldset>
      {destination===DELETED_DESTINATION&&<small>Will move to Recently deleted when you apply. Choose another destination to undo.</small>}
     </article>;
    })}
   </div>
   <nav className="sorting-pagination" aria-label="Review notes">
    <button className="secondary" disabled={busy||index===0} onClick={()=>step(-1)}>Previous</button>
    <button className="secondary" disabled={busy||index===queue.length} onClick={()=>step(1)}>Next</button>
   </nav>
   {error&&<p className="error-banner" role="alert">{error}</p>}
   <button className="primary" disabled={busy} onClick={apply}>{busy?'Applying…':changes.length?`Apply ${changes.length} ${changes.length===1?'change':'changes'}${deletions?` · ${deletions} to Deleted`:''}`:'Done · keep notes where they are'}</button>
  </DialogContent>
 </Dialog>;
}
