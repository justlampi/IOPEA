import {useLayoutEffect,useRef,type ComponentProps,type ReactNode} from "react";
import {ChevronDown} from "lucide-react";
import {QuickCapture} from "./quick-capture";

export function HomeWriting({widgets,writingDay,...props}: ComponentProps<typeof QuickCapture> & {widgets:ReactNode}) {
 const stage=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{
  const node=stage.current!;
  const root=document.documentElement;
  function paint(){
   const progress=Math.min(1,Math.max(0,window.scrollY/150));
   root.style.setProperty("--chrome",String(progress));
   root.toggleAttribute("data-writing",progress<0.05);
  }
  function measure(){
   const box=node.getBoundingClientRect();
   node.style.setProperty("--center-shift",innerWidth/2-box.left-box.width/2+"px");
   const viewport=window.visualViewport;
   node.style.setProperty("--keyboard",Math.max(0,innerHeight-(viewport?.height??innerHeight)-(viewport?.offsetTop??0))+"px");
   paint();
  }
  const resize=new ResizeObserver(measure);
  resize.observe(node);
  measure();
  window.addEventListener("scroll",paint,{passive:true});
  visualViewport?.addEventListener("resize",measure);
  return ()=>{
   resize.disconnect();
   window.removeEventListener("scroll",paint);
   visualViewport?.removeEventListener("resize",measure);
   root.removeAttribute("data-writing");
   root.style.removeProperty("--chrome");
  };
 },[]);
 return <>
  <div ref={stage} className="writing-stage" data-page="">
   <QuickCapture {...props} writingDay={writingDay} onExpand={()=>window.scrollTo({top:0})}/>
   <button className="reveal-notes" aria-label="Show notes" onClick={()=>{
    window.scrollTo({top:stage.current!.offsetHeight,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
   }}><ChevronDown size={22}/></button>
  </div>
  {widgets}
  <QuickCapture {...props} widget/>
 </>;
}
