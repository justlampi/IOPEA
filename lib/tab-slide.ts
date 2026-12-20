// Keep the outgoing page at its original scroll position while the new page mounts.
export function beginSlide(direction:number, mount:()=>void, rollback:()=>void, finish:()=>void){
 const main=document.querySelector<HTMLElement>("main.workspace")!;
 const source=main.querySelector<HTMLElement>(".main-inner")!;
 const rect=source.getBoundingClientRect();
 const width=window.innerWidth;
 const frame=document.createElement("div");
 frame.className=main.className+" slide-frame";
 frame.inert=true;
 frame.setAttribute("aria-hidden","true");
 const copy=source.cloneNode(true) as HTMLElement;
 copy.querySelectorAll("[id]").forEach(node=>node.removeAttribute("id"));
 Object.assign(copy.style,{position:"absolute",top:rect.top+"px",left:rect.left+"px",width:rect.width+"px",margin:"0"});
 frame.appendChild(copy);
 document.body.appendChild(frame);
 const strips=source.querySelectorAll(".topic-strip");
 copy.querySelectorAll(".topic-strip").forEach((strip,i)=>strip.scrollLeft=strips[i].scrollLeft);
 mount();
 main.classList.add("sliding-tabs");
 const incoming=main.querySelector<HTMLElement>(".main-inner")!;
 incoming.style.animation="none";
 function move(progress:number){
  frame.style.transform=`translate3d(${-direction*progress*width}px,0,0)`;
  incoming.style.transform=`translate3d(${direction*(1-progress)*width}px,0,0)`;
 }
 move(0);
 let settling=false;
 function settle(commit:boolean){
  if(settling)return;
  settling=true;
  const transition="transform 240ms cubic-bezier(.22,1,.36,1)";
  frame.style.transition=transition;
  incoming.style.transition=transition;
  frame.getBoundingClientRect();
  move(commit?1:0);
  const cleanup=()=>{
   if(!frame.isConnected)return;
   if(!commit){
    rollback();
    main.querySelector<HTMLElement>(".main-inner")!.style.animation="none";
   }
   incoming.style.removeProperty("transition");
   incoming.style.removeProperty("transform");
   frame.remove();
   main.classList.remove("sliding-tabs");
   finish();
  };
  frame.addEventListener("transitionend",cleanup,{once:true});
  window.setTimeout(cleanup,300);
 }
 return {move,settle};
}
