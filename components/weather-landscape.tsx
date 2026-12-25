import {useId} from "react";

// The sky, ridges and water share a horizon. Only the weather layer changes.
const palette={
 clear:["#075ecb","#67d7ff","#ffedb1","#427ab0","#134577","#0c3453"],
 "partly cloudy":["#2066be","#95ccec","#ffcf9c","#967fb2","#434e92","#242e62"],
 cloud:["#4c628d","#9ebbcf","#f7dfb3","#798caa","#405677","#1e3453"],
 wind:["#005774","#38b6ba","#fbecad","#3b8c90","#11656a","#063840"],
 snow:["#577bb6","#a8c9f3","#fff","#87a6cd","#4c70a1","#243865"],
 fog:["#59718c","#adc8c5","#f8daa7","#97adb3","#527574","#264955"],
 rain:["#243057","#627ea0","#a9dbda","#4b7792","#26486d","#102a4a"],
 storm:["#241948","#5b519d","#ef92a8","#755882","#362f68","#1c1d42"],
};
export type Sky=keyof typeof palette;
const night=["#100e36","#383678","#ec97bc","#6d5796","#383171","#15173e"];
const twilight=["#5431a9","#fb827c","#ffdb76","#bc627e","#6e3e7d","#332256"];

export function WeatherLandscape({sky,dark,hour}:{sky:Sky;dark:boolean;hour:number}){
 const id=useId();
 const clear=sky==="clear"||sky==="partly cloudy";
 const sunset=clear&&(hour>=17||hour<8);
 const [top,middle,light,far,near,ground]=dark&&clear?night:sunset?twilight:palette[sky];
 const rain=sky==="rain"||sky==="storm";
 const snow=sky==="snow";
 return <svg className="weather-landscape" viewBox="0 0 400 180" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
  <defs>
   <linearGradient id={id+"-sky"} x2="0" y2="1">
    <stop stopColor={top}/><stop offset=".62" stopColor={middle}/><stop offset=".85" stopColor={light}/>
   </linearGradient>
   <linearGradient id={id+"-lake"} x2="0" y2="1">
    <stop stopColor={light}/><stop offset="1" stopColor={near}/>
   </linearGradient>
   <radialGradient id={id+"-glow"}>
    <stop stopColor={light} stopOpacity=".93"/><stop offset="1" stopColor={light} stopOpacity="0"/>
   </radialGradient>
  </defs>
  <path fill={`url(#${id}-sky)`} d="M0 0H400V180H0Z"/>
  {dark&&clear&&Array.from({length:50},(_,i)=><circle key={i} cx={(i*53+7)%400} cy={(i*83+11)%102} r={i%7===0?1.3:.7} fill="#fff" opacity={.42+.1*(i%6)}/>)}
  <circle cx="292" cy="58" r="95" fill={`url(#${id}-glow)`} opacity={dark?.32:.82}/>
  {clear&&(dark?<path fill="#fff7cc" d="M296 38a20 20 0 1 0 16 31 22 22 0 0 1-16-31"/>:
    <circle cx="292" cy="58" r="21" fill="#fff6c1"/>)}
  {sky!=="clear"&&<g fill={rain?near:"#fff"} opacity={rain?.68:.55}>
   <path d="M400 50H284q8-10 29-8 9-16 30-10 8-26 35-20 14 2 22 11Z"/>
   <path d="M67 70q14-18 50-13 22-33 57-21 26 3 34 21 41-4 55 13Z"/>
   <path d="M400 82H225q29-8 110-5l65-9Z" opacity=".55"/>
  </g>}
  {sky==="storm"&&<path d="M309 26l-36 50 21-4-32 58 58-73-23 4Z" fill="#fff7cf"/>}
  {sky==="wind"&&<path d="M138 42h101c29 0 25-32 5-23M202 53h114c26 0 23 25 6 22M120 59h119" stroke="#fff" strokeWidth="2" opacity=".75" fill="none" strokeLinecap="round"/>}
  <path fill={far} d="M0 90l64-19 56 33 32-19 53 24 31-22 16 8 21-21 20 17 10-5 24 18 42-46 31 20v102H0Z"/>
  <path fill="#fff" opacity={snow?.96:.61} d="M248 99l25-25 20 17-11-3-2 6-10-12-5 10-5-3ZM335 95l34-37 31 20v10l-18-11-4 4-10-14-6 10-4-3Z"/>
  <path fill={near} d="M0 66l41 2 25 18 44-23 43 26 27 3 38 29 60 17 38-23 46-3 38-23v91H0Z"/>
  <path fill={`url(#${id}-lake)`} d="M0 136H400V180H0Z"/>
  <path stroke={light} opacity=".7" strokeLinecap="round" d="M276 140h27m-13 4h26m-68 5h40m-23 4h46m-16 4h9m-80-16h30m-16 17h27m-48 5h64"/>
  <g fill={ground}>
   <path d="M0 101Q118 98 232 147L0 155ZM400 111Q359 144 288 148l112 9ZM0 151Q111 139 230 180H0ZM400 144Q338 155 262 180H400Z"/>
   {Array.from({length:26},(_,i)=>{
    const x=i<12?400-i*8:(i-12)*13;
    return <path key={i} transform={`translate(${x} ${i<12?150+i*2.9:154+(i-12)*1.6}) scale(${.5+(i*7%11)/10})`} d="M0-29l-5 13h2l-5 10h3l-5 6h20L5-6h3l-5-10h2Z"/>;
   })}
  </g>
  {sky==="fog"&&<path d="M0 93Q245 125 400 89M0 135Q168 112 400 130M0 150H400" stroke="white" opacity=".45" strokeWidth="12" fill="none"/>}
  {dark&&!clear&&<path fill="#101437" opacity=".42" d="M0 0H400V180H0Z"/>}
  {(snow||rain)&&Array.from({length:72},(_,i)=>{
   const x=(i*37+5)%400,y=(i*79+11)%177;
   return snow?<circle key={i} cx={x} cy={y} r={i%3===0?2:1} fill="white" opacity=".84"/>:
    <path key={i} d={`M${x} ${y}l-4 11`} stroke="white" opacity=".35"/>;
  })}
 </svg>
}
