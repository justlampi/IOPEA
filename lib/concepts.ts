export function conceptParts(text:string) {
  return text.split(/(?<![\p{L}\p{M}\p{N}_@])(@[\p{L}\p{N}][\p{L}\p{M}\p{N}_-]*)/gu);
}
export function concepts(text:string) {
  return [...new Set(conceptParts(text).filter((_,i)=>i%2===1).map(tag=>tag.normalize().toLowerCase()))];
}
export function conceptColor(tag:string) {
  let hash=0;
  for(const char of tag.normalize().toLowerCase()) hash=(hash*31+char.codePointAt(0)!)>>>0;
  return 'hsl('+hash%360+' 70% 53%)';
}
