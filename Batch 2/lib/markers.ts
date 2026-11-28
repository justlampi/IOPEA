import type {List} from './model.ts';
export type Marker={text:string;position:'start'|'end';listId:string};
export const defaultMarkers:Marker[]=[{text:'app:',position:'start',listId:'app'},{text:'lena:',position:'start',listId:'tell-lena'},{text:'todo:',position:'start',listId:'short-term'}];
export function markedList(text:string,lists:List[],rules=defaultMarkers){
 const value=text.trim().toLowerCase().replace(/\s*:/g, ':');
 return rules.find(rule=>{
  const token=rule.text.trim().toLowerCase().replace(/\s*:/g, ':');
  if(!token||!lists.some(l=>l.id===rule.listId&&!l.deletedAt))return false;
  if(rule.position==='end')return value.endsWith(token)&&(!/^\w/.test(token)||!/[\w]/.test(value.charAt(value.length-token.length-1)));
  return value.startsWith(token)&&(!/\w$/.test(token)||!/[\w]/.test(value.charAt(token.length)));
 })?.listId;
}
