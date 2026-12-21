import {finishedIn} from './memberships.ts';
import {builtinLists,type List,type Entry} from './model.ts';
export function mergeLists(stored:List[]){const map=new Map(builtinLists.map(l=>[l.id,l]));for(const l of stored)map.set(l.id,l);return [...map.values()]}
export function subtreeIds(lists:List[],id:string){const ids=new Set<string>();const visit=(key:string)=>{if(ids.has(key))return;ids.add(key);for(const l of lists)if(l.parentId===key)visit(l.id)};if(lists.some(l=>l.id===id))visit(id);return ids}
export function listPath(list:List,lists:List[]){const names=[list.name],seen=new Set([list.id]);let parent=lists.find(l=>l.id===list.parentId);while(parent&&!seen.has(parent.id)){seen.add(parent.id);names.unshift(parent.name);parent=lists.find(l=>l.id===parent!.parentId)}if(!list.parentId&&list.folder)names.unshift(list.folder);return names.join(' / ')}
export function validateTree(lists:List[]){
 const byId=new Map(lists.map(l=>[l.id,l]));
 for(const l of lists){const seen=new Set([l.id]);let p=l.parentId;while(p){if(seen.has(p))throw Error('A folder cannot contain itself or one of its parents.');seen.add(p);const parent=byId.get(p);if(!parent)throw Error('A parent folder is missing.');if(!l.deletedAt&&parent.deletedAt)throw Error('Restore the parent folder before adding notes or subfolders.');p=parent.parentId}}
}
export function migrateFolders(stored:List[]){
 const next=stored.map(l=>({...l}));
 for(const name of new Set(next.filter(l=>!l.parentId&&l.folder).map(l=>l.folder!))){
  let parent=mergeLists(next).find(l=>!l.parentId&&!l.folder&&!l.deletedAt&&l.name===name);
  if(!parent){parent={id:crypto.randomUUID(),name,kind:'note',icon:'folder',color:'#7c83bc'};next.push(parent)}
  for(const l of next)if(l.folder===name&&!l.parentId){l.parentId=parent.id;delete l.folder}
 }
 validateTree(mergeLists(next));return next;
}
export function collectionCounts(lists:List[],entries:Entry[]){
 const byId=new Map(lists.map(list=>[list.id,list]));
 const direct:Record<string,number>={},total:Record<string,number>={};
 for(const note of entries){
  if(note.deletedAt)continue;
  const counted=new Set<string>();
  for(const id of new Set([note.listId,...note.alsoIn??[]])){
   let folder=byId.get(id);
   if(!folder||folder.deletedAt||(finishedIn(note,id)&&folder.kind==='task'&&folder.id!=='daily-habits'))continue;
   direct[id]=(direct[id]??0)+1;
   while(folder&&!counted.has(folder.id)){
    counted.add(folder.id);total[folder.id]=(total[folder.id]??0)+1;
    folder=folder.parentId?byId.get(folder.parentId):undefined;
   }
  }
 }
 return {direct,total};
}
export function orderedCollections(lists:List[],entries:Entry[],order:string[]=[],mode='manual'){
 const manual=[...lists].sort((a,b)=>{const ai=order.indexOf(a.id),bi=order.indexOf(b.id);return (ai<0?99999:ai)-(bi<0?99999:bi)});
 if(mode!=='most')return manual;
 const {total}=collectionCounts(lists,entries);
 return manual.sort((a,b)=>(total[b.id]??0)-(total[a.id]??0));
}
export const DELETED_DESTINATION='__iopea_deleted__';

export function filingChoices(lists:List[],currentId?:string){
 return lists.filter(list=>!list.deletedAt&&(list.id==="daily-agenda"||(!list.parentId&&!list.folder)||list.id===currentId||(currentId&&list.parentId===currentId)));
}
