import type {List} from '@/lib/model';
import {listPath} from '@/lib/list-tree';

export function AdditionalLists({lists,primary,values,onChange}:{lists:List[],primary:string,values:string[],onChange:(ids:string[])=>void}){
 return <details><summary>Also file in other lists{values.length?` (${values.length})`:''}</summary>
  <div className="membership-picker">{lists.filter(list=>list.id!==primary).map(list=><label key={list.id}>
   <input type="checkbox" checked={values.includes(list.id)} onChange={e=>onChange(e.target.checked?[...values,list.id]:values.filter(id=>id!==list.id))}/>
   {listPath(list,lists)}
  </label>)}</div>
 </details>;
}
