import {validateTree,mergeLists} from './list-tree.ts';
import {isBookImport,convertBookImport} from './book-import.ts';
import {unzipSync,strFromU8,type UnzipFileInfo} from 'fflate';
import {builtinLists,defaultSettings,freshEntry,type Entry,type List,type Settings} from './model.ts';
import {entrySchema,listSchema,settingsSchema} from './validation.ts';

export type BackupImportOptions={preserveBackup?:boolean;settings?:Settings};
export type ArchiveChoice={name:string;text:string;count:number};
export function isNotesBackup(value:unknown):value is Record<string,unknown>{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const v=value as Record<string,unknown>;
 return Array.isArray(v.entries)||Array.isArray(v.notes);
}
function stable(value:unknown):string{
 if(Array.isArray(value))return '['+value.map(stable).join(',')+']';
 if(value&&typeof value==='object')return '{'+Object.entries(value).filter(([,v])=>v!==undefined).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>JSON.stringify(k)+':'+stable(v)).join(',')+'}';
 return JSON.stringify(value);
}
export function sameBackupEntry(a:Entry,b:Entry){
 const content=(n:Entry)=>{const {id,version,backupOriginalId,...rest}=n as Entry&{backupOriginalId?:string};return {entryDate:"",sourceDate:"",dateNote:"",...rest}};
 const identity=(n:Entry)=>(n as Entry&{backupOriginalId?:string}).backupOriginalId||n.id;
 return identity(a)===identity(b)&&stable(content(a))===stable(content(b));
}
export function sameBackupList(a:List,b:List){return stable(a)===stable(b)}

export function prepareBackup(value:Record<string,unknown>,existing:Entry[],knownLists:List[]){
 if(typeof value.version==='number'&&value.version>2)throw Error('This backup comes from a newer app. Update iopea first so all its fields can be restored.');
 const raw=(value.entries||value.notes) as unknown[];
 if(raw.length>2000)throw Error('This backup must contain at most 2,000 notes. Nothing was imported.');
 const lists:List[]=[],mapping=new Map<string,string>(),rawLists=(Array.isArray(value.lists)?value.lists:[]).map(item=>listSchema.parse(item) as List);
 const originalId=(l:List)=>(l as List&{backupOriginalId?:string}).backupOriginalId||l.id;
 const normalized=(l:List,all:List[])=>{const {backupOriginalId,...rest}=l as List&{backupOriginalId?:string};return {...rest,id:originalId(l),...(l.parentId?{parentId:originalId(all.find(x=>x.id===l.parentId)||{id:l.parentId} as List)}:{}),linkedListIds:(l.linkedListIds||[]).map(id=>{const linked=all.find(x=>x.id===id);return linked?originalId(linked):id})}};
 for(const list of rawLists){
  if(builtinLists.some(l=>l.id===list.id)&&knownLists.find(l=>l.id===list.id)?.deletedAt===undefined&&!knownLists.find(l=>l.id===list.id)?.parentId&&!existing.some(n=>n.listId===list.id)){mapping.set(list.id,list.id);continue;}
  const identical=knownLists.find(l=>stable(normalized(l,knownLists))===stable(normalized(list,rawLists)));
  mapping.set(list.id,identical?.id||(knownLists.some(l=>l.id===list.id)?crypto.randomUUID():list.id));
 }
 for(const list of rawLists){

  const id=mapping.get(list.id)!;
  lists.push({...list,id,...(list.parentId?{parentId:mapping.get(list.parentId)||list.parentId}:{}),linkedListIds:(list.linkedListIds||[]).map(link=>mapping.get(link)||link),...(id!==list.id?{backupOriginalId:originalId(list)}:{})});
 }
 const allowed=new Set([...knownLists,...lists,...builtinLists].map(l=>l.id));
 for(const list of lists)if(list.linkedListIds?.some(id=>!allowed.has(id)||id===list.id))throw Error('A linked list is missing from this backup. Nothing was imported.');
 validateTree(mergeLists([...knownLists,...lists]));
 let settings=value.settings?settingsSchema.parse({...defaultSettings,...value.settings as object}) as Settings:undefined;
 if(settings){const remap=(id:string)=>mapping.get(id)||id;settings={...settings,listOrder:settings.listOrder?.map(remap),boardLists:settings.boardLists?.map(remap),listColors:settings.listColors?Object.fromEntries(Object.entries(settings.listColors).map(([id,color])=>[remap(id),color])):undefined};}
 const seen=[...existing];
 const rows=raw.map(item=>{
  if(!item||typeof item!=='object'||Array.isArray(item))throw Error('A note in this backup is not valid. Nothing was imported.');
  const n=item as Record<string,unknown>,base=freshEntry('inbox');
  const history=Object.fromEntries(['completedIn','removedFrom'].filter(key=>n[key]&&typeof n[key]==='object').map(key=>[key,Object.fromEntries(Object.entries(n[key] as Record<string,unknown>).map(([id,stamp])=>[mapping.get(id)||id,stamp]))]));
  const entry=entrySchema.parse({...base,...n,...history,...(Array.isArray(n.alsoIn)?{alsoIn:n.alsoIn.map((id:string)=>mapping.get(id)||id)}:{}),content:n.content??n.body??n.text??'',title:n.title||String(n.content??n.body??n.text??'Imported note').split('\n')[0].slice(0,300),listId:mapping.get(String(n.listId))||n.listId||base.listId,createdAt:n.createdAt??null,updatedAt:n.updatedAt??null,importedAt:n.importedAt??null,version:0}) as Entry;
  if(!allowed.has(entry.listId))throw Error(`A note refers to the missing list “${entry.listId}”. Include the list definitions in the backup; nothing was imported.`);
  const duplicate=seen.some(n=>sameBackupEntry(n,entry));
  let reason=duplicate?'Identical backup entry · skipped':'Backup entry · original fields and dates kept';
  if(!duplicate&&seen.some(n=>n.id===entry.id)){
   Object.assign(entry,{backupOriginalId:(entry as Entry&{backupOriginalId?:string}).backupOriginalId||entry.id,id:crypto.randomUUID()});
   reason='Different saved version · kept as a separate note';
  }
  if(entry.deletedAt)reason+=' · in Recently deleted';
  seen.push(entry);return {entry,duplicate,included:!duplicate,reason};
 });
 return {rows,lists,settings,preserveBackup:true as const};
}

/** Reads only data documents. Website code is never evaluated or imported as notes. */
export function readBackupZip(bytes:Uint8Array):{choices:ArchiveChoice[];documents:{name:string;text:string}[];message:string}{
 if(bytes.byteLength>100_000_000)throw Error('Choose a ZIP smaller than 100 MB. Nothing was imported.');
 const files:UnzipFileInfo[]=[];let total=0;
 try{unzipSync(bytes,{filter:file=>{if(files.length>=10000)throw Error('This ZIP has too many files.');files.push(file);return false}})}catch{throw Error('This ZIP could not be read. Choose an unencrypted ZIP backup or the original JSON backup. Nothing was imported.');}
 const candidates=files.filter(f=>/\.(json|txt|md)$/i.test(f.name)&&!/(^|\/)(?:__MACOSX|node_modules|\.git)\//.test(f.name)&&!/(^|\/)\.[^/]*$/.test(f.name)&&!/(^|\/)(package(?:-lock)?|tsconfig[^/]*|manifest)\.json$/i.test(f.name));
 for(const f of candidates){total+=f.originalSize;if(f.originalSize>12_000_000||total>24_000_000)throw Error('The data documents in this ZIP are too large. Import a smaller backup. Nothing was imported.');if(![0,8].includes(f.compression))throw Error('This ZIP uses unsupported compression. Extract its JSON backup first.');}
 const wanted=new Set(candidates.map(f=>f.name));let extracted:Record<string,Uint8Array>;
 try{extracted=unzipSync(bytes,{filter:f=>wanted.has(f.name)})}catch{throw Error('A file in this ZIP is damaged or encrypted. Nothing was imported.');}
 const choices:ArchiveChoice[]=[],documents:{name:string;text:string}[]=[];
 for(const [name,data] of Object.entries(extracted)){
  const text=strFromU8(data);
  if(/\.json$/i.test(name)){
   let value:unknown;try{value=JSON.parse(text)}catch{if(/backup|notes|commonplace|iopea/i.test(name))throw Error(`“${name}” is not valid JSON. Nothing was imported.`);continue}
   if(isBookImport(value)){const converted=convertBookImport(value);choices.push({name,text:JSON.stringify(converted),count:converted.entries.length})}
   else if(isNotesBackup(value))choices.push({name,text,count:((value.entries||value.notes) as unknown[]).length});
   else if(Array.isArray(value)&&value.length&&value.every(n=>n&&typeof n==='object'&&('content' in n||'text' in n||'body' in n)))choices.push({name,text:JSON.stringify({entries:value}),count:value.length});
  }else documents.push({name,text});
 }
 if(choices.length)return {choices,documents:[],message:'Complete backup found. Readable copies are not imported again. Choose one backup if the ZIP contains several.'};
 const appFiles=files.some(f=>/(^|\/)(index\.html|package\.json|sw\.js|manifest\.webmanifest)$/.test(f.name));
 if(appFiles)throw Error('This ZIP contains the app, but no notes backup. Your notes are stored separately on your device. Open the old app on that device, choose Settings → Export backup, then import that JSON file here. Nothing was changed.');
 if(!documents.length)throw Error('No notes backup or text documents were found in this ZIP. Nothing was changed.');
 return {choices:[],documents,message:'Text documents found. Review their separation and lists below. A JSON backup is needed to restore original metadata and settings.'};
}
