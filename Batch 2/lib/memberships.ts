import type {Entry} from './model.ts';

export function memberships(note:Entry){return [...new Set([note.listId,...note.alsoIn??[]])]}
export function finishedIn(note:Entry,id:string){return note.completed||!!note.completedIn?.[id]}
export function setFinished(note:Entry,id:string,done:boolean,when=new Date().toISOString(),all=false):Entry{
 const ids=memberships(note);
 const completedIn={...note.completedIn};
 for(const member of ids){
  if(all||member===id){if(done)completedIn[member]=when;else delete completedIn[member]}
  else if(note.completed&&!completedIn[member])completedIn[member]=note.updatedAt||when;
 }
 return {...note,completedIn,completed:ids.every(member=>!!completedIn[member])};
}
export function removeMembership(note:Entry,id:string,when:string):Entry{
 const remaining=memberships(note).filter(member=>member!==id);
 if(!remaining.length)return {...note,deletedAt:when};
 return {...note,listId:remaining[0],alsoIn:remaining.slice(1),removedFrom:{...note.removedFrom,[id]:when},completed:remaining.every(member=>finishedIn(note,member))};
}
