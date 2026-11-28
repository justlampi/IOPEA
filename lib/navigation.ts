export function isBackSwipe(dx:number,dy:number,elapsed:number){return dx>85&&dx>Math.abs(dy)*2.5&&Math.abs(dy)<60&&elapsed<700}
export function blocksBackSwipe(target:Element|null){
 if(!target||target.closest('input,textarea,button,a,select,[contenteditable],[role=slider],[role=dialog],.note-row,.topbar,.topic-grid,.habit-days,.book-filters,.list-drag-handle,[data-horizontal-interaction]'))return true;
 for(let e:Element|null=target;e;e=e.parentElement){const style=getComputedStyle(e);if(e.scrollWidth>e.clientWidth+2&&['auto','scroll'].includes(style.overflowX))return true}
 return !!window.getSelection()?.toString();
}
