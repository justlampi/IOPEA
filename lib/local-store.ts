import {mergeLists,migrateFolders,validateTree,subtreeIds,DELETED_DESTINATION} from './list-tree.ts';
import {finishedIn,memberships,removeMembership,setFinished} from './memberships.ts';
import {toggleHabit} from "./note-features.ts";
import {completeAgenda} from "./daily.ts";
import {notesInScope} from './collection-tools.ts';
import {makeSplitEntries} from './split-note.ts';
import {sameBackupEntry,sameBackupList} from './backup-import.ts';
import {builtinLists,newWorkspaceSettings,type Entry,type List,type Settings} from "./model.ts";
import {entrySchema,listSchema,settingsSchema} from "./validation.ts";
import {z} from "zod";
import {moveToList} from "./organization.ts";
import {defaultHabitNames} from "./habits.ts";
import {freshEntry,localDate} from "./model.ts";
type State={entries:Entry[];lists:List[];settings:Settings;revision:number;lastExportAt:string|null};
export type Recovery={id:string;date:string;reason:string;count:number};
function normalizedName(name:string){return name.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase()}
function checkListName(state:State,list:List){
 if(mergeLists(state.lists).some(other=>!other.deletedAt&&other.id!==list.id&&normalizedName(other.name)===normalizedName(list.name)))throw Error('A folder with this name already exists. Choose another name.');
}
function mergeNamedFolders(state:State){
 const all=mergeLists(state.lists),byId=new Map(all.map(l=>[l.id,l]));
 function depth(list:List){let level=0;while(list.parentId){const parent=byId.get(list.parentId);if(!parent||level>=all.length)break;level++;list=parent}return level}
 const groups=new Map<string,List[]>(),aliases=new Map<string,string>();
 for(const list of all.filter(l=>!l.deletedAt).sort((a,b)=>depth(a)-depth(b))){
  const key=normalizedName(list.name),group=groups.get(key);
  if(group){aliases.set(list.id,group[0].id);group.push(list)}else groups.set(key,[list]);
 }
 if(!aliases.size)return false;
 const resolve=(id:string)=>aliases.get(id)??id;
 const remap=(ids:string[])=>[...new Set(ids.map(resolve))];
 state.entries=state.entries.map(note=>({...note,listId:resolve(note.listId),...(note.alsoIn?{alsoIn:remap(note.alsoIn).filter(id=>id!==resolve(note.listId))}:{})}));
 state.lists=all.filter(l=>!aliases.has(l.id)&&(state.lists.some(stored=>stored.id===l.id)||[...aliases.values()].includes(l.id))).map(l=>{
  const members=l.deletedAt?[l]:groups.get(normalizedName(l.name))??[l];
  const links=remap(members.flatMap(m=>m.linkedListIds??[])).filter(id=>id!==l.id);
  return {...l,...(l.parentId?{parentId:resolve(l.parentId)}:{}),...(links.length||l.linkedListIds?{linkedListIds:links}:{})};
 });
 const settings=state.settings;
 for(const key of ['listOrder','boardLists','collapsedFolders'] as const)if(settings[key])settings[key]=remap(settings[key]!);
 if(settings.markers)settings.markers=settings.markers.map(m=>({...m,listId:resolve(m.listId)}));
 if(settings.recentFilings)settings.recentFilings=settings.recentFilings.map(resolve);
 for(const key of ['listColors','folderSort','filingCounts'] as const){
  const values=settings[key];if(!values)continue;
  for(const [old,id] of aliases)if(old in values){
   if(key==='filingCounts'){const counts=settings.filingCounts!;counts[id]=(counts[id]??0)+counts[old]}
   else if(!(id in values))Object.assign(values,{[id]:values[old]});
   delete values[old];
  }
 }
 return true;
}
type Snapshot=Recovery&{state:State};
const empty=():State=>({entries:[],lists:[],settings:{...newWorkspaceSettings},revision:0,lastExportAt:null});
let connection:Promise<IDBDatabase>|undefined;
const DB_NAME="commonplace-local-v1";
function db(){return connection??=new Promise<IDBDatabase>((resolve,reject)=>{const req=indexedDB.open(DB_NAME,2);req.onupgradeneeded=()=>{const database=req.result;if(!database.objectStoreNames.contains('data'))database.createObjectStore('data');if(!database.objectStoreNames.contains('recovery'))database.createObjectStore('recovery',{keyPath:'id'});const meta=database.createObjectStore('recovery-meta',{keyPath:'id'});const cursor=req.transaction!.objectStore('recovery').openCursor();cursor.onsuccess=()=>{const c=cursor.result;if(c){const {state,...info}=c.value;meta.put(info);c.continue()}}};req.onsuccess=()=>{req.result.onversionchange=()=>{req.result.close();connection=undefined};resolve(req.result)};req.onerror=()=>{connection=undefined;reject(Error("Device storage is unavailable. Use a regular browser window and check free space."))}})}
const read=<T>(req:IDBRequest<T>)=>new Promise<T>((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
export async function getLocalData(){const database=await db(),tx=database.transaction(["data","recovery-meta"],"readonly");const [state,recovery]=await Promise.all([read(tx.objectStore("data").get("main")) as Promise<State|undefined>,read(tx.objectStore("recovery-meta").getAll()) as Promise<Recovery[]>]);const value=state||empty();return {...value,entries:value.entries.map(n=>{let entry={...n,createdAt:n.createdAt??null,updatedAt:n.updatedAt??null,importedAt:n.importedAt??null};if(memberships(entry).includes('daily-agenda')&&memberships(entry).includes('inbox'))entry=entry.listId==='inbox'?{...entry,listId:'daily-agenda',alsoIn:(entry.alsoIn||[]).filter(id=>id!=='daily-agenda'&&id!=='inbox')}:{...entry,alsoIn:(entry.alsoIn||[]).filter(id=>id!=='inbox')};return entry}),lists:mergeLists(value.lists),recovery:recovery.sort((a,b)=>b.date.localeCompare(a.date))}}
export async function exportLocalData(){const data=await getLocalData();return {format:"commonplace",version:2,exportedAt:new Date().toISOString(),entries:[...data.entries].sort((a,b)=>a.listId.localeCompare(b.listId)||(a.entryDate||a.createdAt||a.importedAt||"").localeCompare(b.entryDate||b.createdAt||b.importedAt||"")),lists:data.lists.filter(l=>!builtinLists.some(b=>b.id===l.id)||l.deletedAt||l.parentId),settings:data.settings}}
function fingerprint(n:Entry){return JSON.stringify([n.title.trim(),n.content.trim(),n.creator,n.rating])}
function conflict(){throw Error("Some notes changed in another window. Your draft is safe. Refresh and try again.")}
type Responses={
 save:{entry:Entry;revision?:number}
 settings:{settings:Settings}
 list:{list:List}
 bulk:{entries:Entry[];changed:number;list?:List}
 'sort-review':{entries:Entry[];changed:number;filingCounts?:Settings['filingCounts'];recentFilings?:string[]}
 'split-note':{entries:(Entry&{splitFromId:string})[];original:Entry}
 'clear-scope':{changed:number}
 'delete-folder':{changed:number}
 'restore-data':{restored:number}
 import:{imported:number;skipped:number;settingsRestored:boolean}
}
export function localRequest<K extends string>(action:K,input:Record<string,unknown>):Promise<K extends keyof Responses?Responses[K]:unknown>
export async function localRequest(action:string,input:Record<string,unknown>):Promise<unknown>{
 const database=await db();return new Promise((resolve,reject)=>{
  const tx=database.transaction(["data","recovery","recovery-meta"],"readwrite"),data=tx.objectStore("data"),history=tx.objectStore("recovery"),historyMeta=tx.objectStore("recovery-meta");let result:unknown,error:unknown;
  const request=data.get("main");request.onsuccess=()=>{
   try{
    const previous:State=request.result||empty(),state:State={...previous,entries:[...previous.entries],lists:[...previous.lists],settings:{...previous.settings}},now=new Date().toISOString();
    const allowed=new Set(mergeLists(state.lists).map(l=>l.id));
    const activeList=(id:string)=>mergeLists(state.lists).find(l=>l.id===id&&!l.deletedAt);
    if(action==="initialize-workspace"){
     if(state.settings.workspaceInitialized){result={};return}
     for(const [folder,names] of [['University',['General','ADL','SL','CI','NE','SE']],['Work',['General']]] as [string,string[]][]){for(const name of names){const id=folder.toLowerCase()+'-'+name.toLowerCase();if(!allowed.has(id)&&!state.lists.some(l=>l.folder===folder&&l.name===name))state.lists.push(listSchema.parse({id,name,folder,kind:'note',icon:'folder',color:folder==='University'?'#7c83bc':'#6c98a5'}))}}
     state.settings.workspaceInitialized=true;result={};
    }else if(action==="initialize-folders"){
     const initialized=state.settings.folderHierarchyInitialized;
     state.lists=migrateFolders(state.lists);
     const changed=mergeNamedFolders(state);
     if(initialized&&!changed){result={};return}
     state.settings.folderHierarchyInitialized=true;result={};
    }else if(action==="delete-folder"){
     const id=z.string().parse(input.id),all=mergeLists(state.lists),list=activeList(id);
     if(!list||id==='inbox')throw Error('Choose an existing folder other than Inbox.');
     if(input.confirm!==true)throw Error('Confirm deleting this folder.');
     const ids=subtreeIds(all,id),nodes=all.filter(l=>ids.has(l.id)&&!l.deletedAt),notes=state.entries.filter(n=>ids.has(n.listId)&&!n.deletedAt);
     const expected=z.array(z.object({id:z.string(),version:z.number().int()})).parse(input.items),listIds=z.array(z.string()).parse(input.listIds);
     if(nodes.length!==listIds.length||nodes.some(l=>!listIds.includes(l.id))||notes.length!==expected.length||notes.some(n=>!expected.some(x=>x.id===n.id&&x.version===n.version)))throw Error('This folder changed. Review it again before deleting.');
     const batch=crypto.randomUUID(),changed=new Set(nodes.map(l=>l.id));
     state.lists=[...state.lists.filter(l=>!changed.has(l.id)),...nodes.map(l=>({...l,deletedAt:now,deletionBatch:batch}))];
     state.entries=state.entries.map(n=>ids.has(n.listId)&&!n.deletedAt?{...n,deletedAt:now,deletionBatch:batch,version:n.version+1,updatedAt:now}:n);result={changed:notes.length};
    }else if(action==="restore-folder"){
     const id=z.string().parse(input.id),all=mergeLists(state.lists),list=all.find(l=>l.id===id&&l.deletedAt);if(!list)throw Error('Choose a deleted folder.');
     if(list.parentId&&all.find(l=>l.id===list.parentId)?.deletedAt)throw Error('Restore its parent folder first.');
     const batch=list.deletionBatch,restoreIds=subtreeIds(all,id);
     state.lists=state.lists.map(l=>l.id===id||restoreIds.has(l.id)&&batch&&l.deletionBatch===batch?{...l,deletedAt:null,deletionBatch:undefined}:l);
     state.entries=state.entries.map(n=>restoreIds.has(n.listId)&&batch&&(n as Entry&{deletionBatch?:string}).deletionBatch===batch?{...n,deletedAt:null,deletionBatch:undefined,version:n.version+1,updatedAt:now}:n);result={};
    }else if(action==="sort-review"){
     const items=z.array(z.object({id:z.string(),version:z.number().int(),listId:z.string(),alsoIn:z.array(z.string()).optional(),completed:z.boolean().optional(),removeFrom:z.string().optional()})).min(1).max(2000).parse(input.items),changes:Entry[]=[];
     if(new Set(items.map(n=>n.id)).size!==items.length)throw Error('A note was selected twice.');
     for(const item of items){const index=state.entries.findIndex(n=>n.id===item.id),entry=state.entries[index];if(!entry||entry.version!==item.version||entry.deletedAt)conflict();
      const next={...entry,version:entry.version+1,updatedAt:now};
      if(item.listId===DELETED_DESTINATION){if(item.removeFrom&&memberships(entry).includes(item.removeFrom))Object.assign(next,removeMembership(entry,item.removeFrom,now),{version:entry.version+1,updatedAt:now});else next.deletedAt=now;}else{const list=activeList(item.listId);if(!list)throw Error('Choose an existing list.');Object.assign(next,moveToList(next,list))}
      if(item.listId!==DELETED_DESTINATION&&item.alsoIn){
       next.alsoIn=[...new Set([...item.alsoIn,...((next.listId==="daily-agenda"||item.alsoIn.includes("daily-agenda"))&&!memberships(entry).includes("daily-agenda")?memberships(entry):[])])].filter(id=>id!==next.listId);
       if(next.alsoIn.some(id=>!activeList(id)))throw Error('A selected list is no longer available.');
      }
      if(!next.deletedAt){
       if(memberships(next).includes('daily-agenda')&&!memberships(entry).includes('daily-agenda')&&!next.agendaDate)next.agendaDate=localDate();
       const before=new Set([entry.listId,...entry.alsoIn||[]]);
       for(const id of [next.listId,...next.alsoIn||[]].filter(id=>!before.has(id))){
        state.settings.filingCounts={...state.settings.filingCounts,[id]:(state.settings.filingCounts?.[id]||0)+1};
        state.settings.recentFilings=[...state.settings.recentFilings||[],id].slice(-100);
       }
      }
      if(item.completed!==undefined&&item.completed!==entry.completed){
       Object.assign(next,setFinished(next,next.listId,item.completed,now));
       if(next.listId==='daily-agenda')Object.assign(next,completeAgenda(next,item.completed));
      }
      state.entries[index]=next;changes.push(next);
     }result={entries:changes,changed:changes.length,filingCounts:state.settings.filingCounts,recentFilings:state.settings.recentFilings};
    }else if(action==="remove-list"){
     const id=z.string().parse(input.id);if(builtinLists.some(l=>l.id===id)||!state.lists.some(l=>l.id===id))throw Error('Choose a custom list.');
     if(input.confirm!==true)throw Error('Confirm removing this list.');
     state.lists=state.lists.filter(l=>l.id!==id).map(l=>({...l,...(l.parentId===id?{parentId:state.lists.find(x=>x.id===id)?.parentId}:{}),linkedListIds:l.linkedListIds?.filter(x=>x!==id)}));state.entries=state.entries.map(n=>n.listId===id?{...n,listId:'inbox',version:n.version+1,updatedAt:now}:n);result={};
    }else if(action==="clear-scope"){
     const scope=z.string().parse(input.scope),items=z.array(z.object({id:z.string(),version:z.number().int()})).parse(input.items);
     if(input.confirm!==true)throw Error('Confirm clearing this folder or list.');
     const notes=notesInScope(state.entries,mergeLists(state.lists),scope),expected=new Map(items.map(n=>[n.id,n.version]));
     if(!notes.length||expected.size!==items.length||notes.length!==items.length||notes.some(n=>expected.get(n.id)!==n.version))throw Error('This folder changed. Review its contents again before clearing it.');
     const ids=new Set(notes.map(n=>n.id));state.entries=state.entries.map(n=>ids.has(n.id)?{...n,deletedAt:now,updatedAt:now,version:n.version+1}:n);result={changed:notes.length};
    }else if(action==="erase-notes"){
     if(input.confirm!=='DELETE ALL NOTES')throw Error('Type DELETE ALL NOTES to confirm.');state.entries=[];history.clear();historyMeta.clear();result={};
    }else if(action==="initialize-habits"){
     if(state.settings.habitsInitialized){result={};return}
     for(const name of defaultHabitNames){if(!state.entries.some(n=>n.listId==='daily-habits'&&n.title.toLowerCase()===name.toLowerCase()))state.entries.push(entrySchema.parse({...freshEntry('daily-habits'),title:name,rawText:name,version:1,completionDates:[]}) as Entry)}
     state.settings.habitsInitialized=true;result={};
    }else if(action==="split-note"){
     const inputData=z.object({id:z.string(),version:z.number().int().nonnegative(),parts:z.array(z.string()).min(2).max(200),listId:z.string(),trashOriginal:z.boolean()}).parse(input);
     const source=state.entries.find(n=>n.id===inputData.id);if(!source||source.version!==inputData.version)conflict();
     const list=activeList(inputData.listId);if(!list)throw Error('Choose an existing list.');
     const pieces=makeSplitEntries(source!,inputData.parts,list,now),original={...source!,version:source!.version+1,updatedAt:now,...(inputData.trashOriginal?{deletedAt:now}:{}),lastSplitAt:now};
     state.entries=[...pieces,...state.entries.map(n=>n.id===original.id?original:n)];result={entries:pieces,original};
    }else if(action==="save"){
     let entry=entrySchema.parse(input.entry) as Entry;
     if(memberships(entry).includes('daily-agenda')&&memberships(entry).includes('inbox'))entry=entry.listId==='inbox'?{...entry,listId:'daily-agenda',alsoIn:(entry.alsoIn||[]).filter(id=>id!=='daily-agenda'&&id!=='inbox')}:{...entry,alsoIn:(entry.alsoIn||[]).filter(id=>id!=='inbox')};
     if(!activeList(entry.listId)&&!entry.deletedAt)throw Error("Restore this folder before saving a note in it.");if(!allowed.has(entry.listId))throw Error("Choose an existing list.");
     const stored=state.entries.find(n=>n.id===entry.id);
     if(stored&&stored.version!==entry.version){if(entry.version===0&&fingerprint(stored)===fingerprint(entry)){result={entry:stored};return}conflict()}
     if(!stored&&entry.version!==0)conflict();
     const saved={...entry,createdAt:stored?stored.createdAt??null:entry.createdAt,version:entry.version+1,updatedAt:now};state.entries=[saved,...state.entries.filter(n=>n.id!==entry.id)];result={entry:saved,revision:state.revision+1};
    }else if(action==="settings"){state.settings={...settingsSchema.parse(input.settings),filingCounts:state.settings.filingCounts,recentFilings:state.settings.recentFilings};result={settings:state.settings}}
    else if(action==="list"){const list=listSchema.parse(input.list);checkListName(state,list);if(builtinLists.some(l=>l.id===list.id))throw Error("This list already exists.");if(list.linkedListIds.some(id=>id===list.id||!allowed.has(id)))throw Error("Choose another existing list to link.");state.lists=[...state.lists.filter(l=>l.id!==list.id).map(l=>l.linkedListIds?.includes(list.id)&&!list.linkedListIds.includes(l.id)?{...l,linkedListIds:l.linkedListIds.filter(id=>id!==list.id)}:l),list];result={list}}
    else if(action==="import"){
     const preserve=input.preserveBackup===true;const entries=z.array(entrySchema).min(preserve?0:1).max(2000).parse(input.entries) as Entry[],lists=z.array(listSchema).max(100).parse(input.lists||[]);
     for(const list of lists){const current=state.lists.find(l=>l.id===list.id);if(preserve&&current&&!sameBackupList(current,list))throw Error("A list changed since the preview. Please select the backup again; nothing was imported.");if(!current){state.lists.push(list);allowed.add(list.id)}}
     for(const list of state.lists)if(list.linkedListIds?.some(id=>id===list.id||!allowed.has(id)))throw Error("An imported list link has no matching list.");
     const ids=new Set(state.entries.map(n=>n.id)),prints=new Set(state.entries.map(fingerprint));let imported=0;
     for(let entry of entries){if(preserve){if(state.entries.some(n=>sameBackupEntry(n,entry)))continue;if(ids.has(entry.id))entry={...entry,backupOriginalId:(entry as Entry&{backupOriginalId?:string}).backupOriginalId||entry.id,id:crypto.randomUUID()} as Entry;}else if(ids.has(entry.id)||prints.has(fingerprint(entry)))continue;if(!allowed.has(entry.listId))throw Error("An imported note has no matching list. Choose a list in the preview.");
      state.entries.push({...entry,version:1,...(preserve?{}:{importedAt:entry.importedAt||now})});ids.add(entry.id);prints.add(fingerprint(entry));imported++;
     }if(preserve&&input.settings)state.settings={...settingsSchema.parse(input.settings),filingCounts:state.settings.filingCounts,recentFilings:state.settings.recentFilings};if(preserve&&!input.settings)state.settings.compactStarter=false;result={imported,skipped:entries.length-imported,settingsRestored:preserve&&!!input.settings};
    }else if(action==="bulk"){
     if(input.newList){const list=listSchema.parse(input.newList);checkListName(state,list);if(allowed.has(list.id))throw Error('A list with this id already exists.');state.lists.push(list);allowed.add(list.id);input={...input,listId:list.id};}
     const items=z.array(z.object({id:z.string(),version:z.number().int(),listId:z.string().optional(),removeFrom:z.string().optional()})).min(1).max(2000).parse(input.items);
     const operation=z.enum(["move","delete","restore","sort","complete"]).parse(input.operation),changes:Entry[]=[];
     if(new Set(items.map(n=>n.id)).size!==items.length)throw Error("A note was selected twice.");
     for(const item of items){const index=state.entries.findIndex(n=>n.id===item.id),entry=state.entries[index];if(!entry||entry.version!==item.version)conflict();
      const next={...entry,version:entry.version+1,updatedAt:now};
      if(operation==="complete"){
       const scope=item.listId||entry.listId;
       if(entry.deletedAt||!memberships(entry).includes(scope))conflict();
       const day=z.string().date().parse(input.day??localDate());
       if(entry.listId==='daily-habits'){
        if(entry.completionDates?.includes(day))continue;
        Object.assign(next,toggleHabit(next,day,true));
       }else if(scope==='daily-agenda'){
        if(entry.completed)continue;
        Object.assign(next,completeAgenda(next,true,day));
       }else{
        if(finishedIn(entry,scope))continue;
        Object.assign(next,setFinished(next,scope,true,now));
       }
      }else if(operation==="move"||operation==="sort"){const listId=operation==="sort"?item.listId:input.listId;if(typeof listId!=="string"||!activeList(listId))throw Error("Choose an existing list.");Object.assign(next,moveToList(next,activeList(listId)!))}else if(operation==="delete"&&item.removeFrom&&memberships(entry).includes(item.removeFrom)){Object.assign(next,removeMembership(entry,item.removeFrom,now),{version:entry.version+1,updatedAt:now})}else {next.deletedAt=operation==="delete"?now:null;if(operation==="restore"&&!activeList(next.listId))next.listId="inbox";if(operation==="restore")Object.assign(next,{deletionBatch:undefined})}
      state.entries[index]=next;changes.push(next);
     }result={entries:changes,changed:changes.length,list:input.newList?state.lists[state.lists.length-1]:undefined};
    }else if(action==="restore-data"){
     if(input.confirm!==true)throw Error("Confirm the recovery first.");
     const value=input.value as State,notes=z.array(entrySchema).parse(value.entries) as Entry[],lists=z.array(listSchema).parse(value.lists),settings=settingsSchema.parse(value.settings);
     const allowedLists=new Set([...builtinLists,...lists].map(l=>l.id));if(lists.some(l=>l.linkedListIds.some(id=>id===l.id||!allowedLists.has(id))))throw Error("A recovery list link has no matching list.");if(notes.some(n=>!allowedLists.has(n.listId)))throw Error("A recovery entry has no matching list.");
     const versions=new Map(state.entries.map(n=>[n.id,n.version]));state.entries=notes.map(n=>({...n,version:Math.max(n.version,versions.get(n.id)||0)+1}));state.lists=lists;state.settings=settings;result={restored:notes.length};
    }else if(action==="backup-email"){state.settings=settingsSchema.parse({...state.settings,backupEmail:input.email});result={}}else if(action==="exported"){state.lastExportAt=now;result={}}
    else throw Error("Unknown action.");
    if(action==='import'&&state.settings.folderHierarchyInitialized)state.lists=migrateFolders(state.lists);
    if(["restore-folder","restore-data","import"].includes(action)&&state.settings.folderHierarchyInitialized)mergeNamedFolders(state);
    validateTree(mergeLists(state.lists));
    state.revision++;data.put(state,"main");
    if(!['exported','erase-notes'].includes(action)&&(previous.entries.length||action==='import'&&input.preserveBackup===true)){
     const snapshot={id:crypto.randomUUID(),date:now,reason:action,count:previous.entries.length};history.add({...snapshot,state:previous} satisfies Snapshot);historyMeta.add(snapshot);
     const all=historyMeta.getAll();all.onsuccess=()=>{const rows=(all.result as Recovery[]).sort((a,b)=>b.date.localeCompare(a.date));for(const row of rows.slice(20)){history.delete(row.id);historyMeta.delete(row.id)}}
    }
   }catch(e){error=e;tx.abort()}
  };
  tx.oncomplete=()=>{resolve(result);if(!input.silent)window.dispatchEvent(new Event("commonplace-changed"));try{const channel=new BroadcastChannel("commonplace-local");channel.postMessage("changed");channel.close()}catch{}};
  tx.onabort=()=>reject(error||Error("The save could not complete. Your draft is still here. Check available device storage."));
  tx.onerror=()=>{error??=Error("Device storage is full or unavailable. Your change has not been saved.")};
 });
}
export async function recoveryBackup(id:string){const database=await db();const value=await read(database.transaction("recovery").objectStore("recovery").get(id)) as Snapshot|undefined;if(!value)throw Error("This recovery copy is no longer available.");return {format:"commonplace",version:2,exportedAt:value.date,...value.state}}
export async function requestPersistentStorage(){return navigator.storage?.persist?await navigator.storage.persist():false}
