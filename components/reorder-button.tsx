import {useLayoutEffect,useEffect,useRef,type ButtonHTMLAttributes} from 'react';

export function ReorderButton({id,onMove,children,...props}:ButtonHTMLAttributes<HTMLButtonElement>&{id:string;onMove:(id:string,target:string)=>void}){
 const ref=useRef<HTMLButtonElement>(null),move=useRef(onMove);useLayoutEffect(()=>{move.current=onMove},[onMove]);
 useEffect(()=>{
  const button=ref.current!,card=button.closest<HTMLElement>('[data-reorder-list]')!;
  let timer:ReturnType<typeof setTimeout>|undefined,held=false,suppress=false,x=0,y=0,target:HTMLElement|null=null;
  const siblings=()=>Array.from(card.parentElement!.closest('.navsection,.list-overview,.nested-previews')?.querySelectorAll<HTMLElement>('[data-reorder-list]')||[]).filter(el=>el.dataset.parent===card.dataset.parent);
  function clear(){clearTimeout(timer);target?.classList.remove('list-drop-target');card.classList.remove('list-held');target=null;held=false}
  function down(e:PointerEvent){if(e.button!==0)return;clear();suppress=false;x=e.clientX;y=e.clientY;timer=setTimeout(()=>{held=true;suppress=true;card.classList.add('list-held');button.setPointerCapture(e.pointerId)},410)}
  function pointerMove(e:PointerEvent){if(!held){if(Math.hypot(x-e.clientX,y-e.clientY)>8)clearTimeout(timer);return}
   const el=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-reorder-list]');
   target?.classList.remove('list-drop-target');target=el&&el!==card&&siblings().includes(el)?el:null;target?.classList.add('list-drop-target')}
  function up(){const destination=target?.dataset.reorderList;clear();if(destination)move.current(id,destination)}
  function touchMove(e:TouchEvent){if(held&&e.cancelable)e.preventDefault()}
  function click(e:MouseEvent){if(suppress){e.preventDefault();e.stopImmediatePropagation();suppress=false}}
  function menu(e:Event){e.preventDefault()}
  function key(e:KeyboardEvent){if(!e.altKey||!['ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const items=siblings(),next=items[items.indexOf(card)+(e.key==='ArrowUp'?-1:1)];if(next?.dataset.reorderList)move.current(id,next.dataset.reorderList)}
  const controller=new AbortController(),signal=controller.signal;
  button.addEventListener('pointerdown',down,{signal});button.addEventListener('pointermove',pointerMove,{signal});button.addEventListener('pointerup',up,{signal});button.addEventListener('pointercancel',clear,{signal});
  button.addEventListener('touchmove',touchMove,{passive:false,signal});button.addEventListener('click',click,{capture:true,signal});button.addEventListener('contextmenu',menu,{signal});button.addEventListener('keydown',key,{signal});
  return ()=>{clear();controller.abort()};
 },[id]);
 return <button {...props} ref={ref} title="Hold to reorder · Option + up or down">{children}</button>;
}
