import {builtinLists,type List} from './model.ts';

export const colorways:Record<string,string[]>={
 tillman:['#4925C8','#A9ED36','#696481','#896DF7','#FC599C','#33CFC2'],
 'tillman-dark':['#B49AFF','#B8F553','#A9A3C0','#987BFF','#FF76AD','#52E3D4'],
 'tillman-ocean':['#69C8FF','#42E0C0','#8CA7FF','#54B3F5','#E58DFF','#70E3EA'],
 'tillman-sunset':['#FF8A76','#FFC45E','#FF729E','#E58BFF','#FF9F5C','#F96F79'],
 'tillman-forest':['#65D99A','#B7E85B','#54CAB8','#88C36A','#E1C957','#64B9A6'],
 paper:['#3267DD','#CA3979','#108372','#A46112','#7955CB','#CA4E43'],
 mist:['#265DD2','#00989A','#6763D7','#3888AD','#9754B3','#2D8363'],
 sand:['#AF603C','#AE3658','#927529','#3E8268','#7861A2','#366B8B'],
 night:['#73AAFF','#FF729C','#56D6C4','#E7B755','#B394FB','#F89070']
};
export const firstQuote='To be like the rock that the waves keep crashing over';

export const extraColorways:Record<string,string[]>={
 tillman:['#E95162','#D78625','#2588CE'],
 'tillman-dark':['#FF8391','#F6B75F','#70BBFF'],
 'tillman-ocean':['#58A5FF','#70E8A7','#B085FF'],
 'tillman-sunset':['#FF6C8C','#FFD36A','#C994FF'],
 'tillman-forest':['#72DB79','#D3E76D','#55C9D0'],
 paper:['#187AA6','#637A24','#A346A4'],
 mist:['#426EBD','#497E77','#A35285'],
 sand:['#9A4F71','#6B803A','#B46B32'],
 night:['#7ED472','#F486CC','#79C8FF'],
};

// Keep the familiar accents first, then spread new assignments across the hue range.
const tillmannAccents=[
 '#D895F0','#7CDBA5','#F29D72','#90AEF8','#D5DC73','#ED91AA',
 '#65D6CA','#BD9BF4','#A2D988','#EBB17D','#87C1F2','#EE8FD1',
 '#74CAB1','#EABAD7','#A9B6F1','#E4D183','#79CEDC','#F0A0A0',
 '#ACD983','#CAA0DD','#E3A486','#99D0EF','#F0B0CC','#C5DDA0',
];

export function suggestedListColors(theme:string){
 const colors=[...(colorways[theme]||colorways.paper),...(extraColorways[theme]||extraColorways.paper)];
 return theme.startsWith('tillman')?[...new Set([...colors,...tillmannAccents])]:colors;
}

function additionalAccent(index:number,lightTheme:boolean){
 const hue=(index*137.508)%360;
 const lightness=(lightTheme ? .44 : .68)+(index%7-3)*.025;
 const chroma=.68*Math.min(lightness,1-lightness);
 const component=(offset:number)=>{
  const position=(offset+hue/30)%12;
  const channel=lightness-chroma*Math.max(-1,Math.min(position-3,9-position,1));
  return Math.round(channel*255).toString(16).padStart(2,'0');
 };
 return '#'+[0,8,4].map(component).join('');
}

export function listColorsForTheme(lists:List[],theme:string,overrides:Record<string,string>={}){
 const colors=new Map<string,string>();
 const used=new Set(Object.values(overrides).map(color=>color.toLowerCase()));
 const palette=suggestedListColors(theme);
 const isTillmann=theme.startsWith('tillman');
 const builtinPositions=new Map(builtinLists.map((list,index)=>[list.id,index]));
 const setColor=(id:string,color:string)=>{
  colors.set(id,color);
  used.add(color.toLowerCase());
 };
 // Give built-in lists a stable position even when a workspace hides some of them.
 for(const list of lists){
  if(overrides[list.id]){setColor(list.id,overrides[list.id]);continue}
  const index=builtinPositions.get(list.id);
  if(!isTillmann){setColor(list.id,list.color);continue}
  if(index===undefined)continue;
  const preferred=palette[index];
  if(preferred&&!used.has(preferred.toLowerCase()))setColor(list.id,preferred);
 }
 // Keep unique custom colors and use unused theme accents for automatic collisions.
 let extraIndex=0;
 for(const list of lists){
  if(colors.has(list.id))continue;
  const custom=!builtinPositions.has(list.id)&&!used.has(list.color.toLowerCase());
  if(custom){setColor(list.id,list.color);continue}
  let available=palette.find(color=>!used.has(color.toLowerCase()));
  while(!available||used.has(available.toLowerCase()))available=additionalAccent(extraIndex++,theme==='tillman');
  setColor(list.id,available);
 }
 return colors;
}
