import {subtreeIds,DELETED_DESTINATION} from './list-tree.ts';
import type {Entry,List} from './model.ts';
import {noteText} from './note-features.ts';

export function notesInScope(entries:Entry[],lists:List[],scope:string){
 const ids=new Set(scope.startsWith('folder:')?lists.filter(l=>l.folder===scope.slice(7)).map(l=>l.id):scope.startsWith('tree:')?[...subtreeIds(lists,scope.slice(5))]:scope.startsWith('list:')?lists.filter(l=>l.id===scope.slice(5)).map(l=>l.id):[]);
 return entries.filter(n=>!n.deletedAt&&ids.has(n.listId));
}

// Plain text is for reading; JSON backups retain metadata and exact note boundaries.
export function listAsText(entries:Entry[],listId:string){
 return entries.filter(n=>!n.deletedAt&&(n.listId===listId||n.alsoIn?.includes(listId))).map(noteText).join('\n\n\n');
}

export function reviewDestinations(lists:List[],parentId?:string){return lists.filter(l=>!l.deletedAt).filter(l=>l.id==="daily-agenda"||(parentId?l.id===parentId||l.parentId===parentId:!l.parentId&&!l.folder))}
export function reviewChanges(entries:Entry[],choices:Record<string,string>,suggestions:boolean,infer:(text:string)=>string,lists:List[],parentId?:string,finished:Record<string,boolean>={}){
 const allowed=new Set(reviewDestinations(lists,parentId).map(l=>l.id));allowed.add(DELETED_DESTINATION);
 return entries.flatMap(n=>{
  const id=choices[n.id]??(suggestions?infer(noteText(n)):n.listId);
  const completed=finished[n.id]??n.completed;
  return allowed.has(id)&&(id!==n.listId||completed!==n.completed)?[{...n,listId:id,completed}]:[];
 });
}

export function oldestFirst(entries:Entry[], newest=false){
 return [...entries].sort((a,b)=>{
  const left=a.createdAt||a.entryDate||a.importedAt;
  const right=b.createdAt||b.entryDate||b.importedAt;
  if(!left)return right?1:0;
  if(!right)return -1;
  return newest?right.localeCompare(left):left.localeCompare(right);
 });
}
