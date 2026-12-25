import {builtinLists,type List} from './model.ts';

export const colorways:Record<string,string[]>={
 tillman:['#4925C8','#70AC0C','#CF4790','#DA4D23','#0079AF','#14866E'],
 'tillman-dark':['#B49AFF','#B8F553','#FF7DBA','#FF834F','#52CDFF','#27D7B5'],
 'tillman-ocean':['#69C8FF','#42E0C0','#FF91B6','#FF925A','#B1ABFF','#B1E96A'],
 'tillman-sunset':['#FF8A76','#FFC45E','#CD95FF','#FF6694','#60C5FF','#66E0BC'],
 'tillman-forest':['#65D99A','#E3DF65','#B69EFF','#FF805A','#52CBE6','#F79AC9'],
 paper:['#3267DD','#CA3979','#108372','#A46112','#7955CB','#CA4E43'],
 mist:['#265DD2','#00989A','#6763D7','#3888AD','#9754B3','#2D8363'],
 sand:['#AF603C','#AE3658','#927529','#3E8268','#7861A2','#366B8B'],
 night:['#73AAFF','#FF729C','#56D6C4','#E7B755','#B394FB','#F89070']
};
export const firstQuote='To be like the rock that the waves keep crashing over';

export const extraColorways:Record<string,string[]>={
 tillman:['#E95162','#D78625','#2588CE'],
 'tillman-dark':['#EF94FF','#FFCF50','#7595FF'],
 'tillman-ocean':['#F785FF','#FFD366','#889BFF'],
 'tillman-sunset':['#DAEC70','#FFEA88','#9399FF'],
 'tillman-forest':['#E084FF','#FFB654','#7C99FF'],
 paper:['#187AA6','#637A24','#A346A4'],
 mist:['#426EBD','#497E77','#A35285'],
 sand:['#9A4F71','#6B803A','#B46B32'],
 night:['#7ED472','#F486CC','#79C8FF'],
};

// Keep the familiar accents first, then spread new assignments across the hue range.
const tillmannAccents=[
 '#7CDBA5','#ED9E65','#E85E85','#92C5FF','#FF6875','#4CD775','#D380FF',
 '#FFD9A4','#5DDDEA','#CCD871','#FFA0D0','#8CB5D3','#EBA9FE','#A8DF9C',
 '#ECB988','#9DA8F9','#CFDA83','#FFA596','#70CEBE','#FFB8DB','#93E2FF',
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
