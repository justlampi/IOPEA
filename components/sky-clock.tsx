import {useEffect, useState} from "react";

const skies = [
  [0, "#080d28", "#212453", "#58407d"],
  [5, "#101337", "#392d69", "#ba617e"],
  [6.5, "#51448d", "#df6587", "#ffc68d"],
  [9, "#2459a4", "#489fd8", "#a0efea"],
  [12, "#155aac", "#278fd7", "#65dcd9"],
  [16, "#364dae", "#7d80da", "#ffc388"],
  [18.5, "#592480", "#ef5078", "#ffae50"],
  [20, "#30195f", "#9d3c90", "#ff7959"],
  [22, "#0b1033", "#292158", "#694382"],
  [24, "#080d28", "#212453", "#58407d"],
] as const;

function skyAt(hour:number) {
  const end = skies.findIndex(([time]) => time > hour);
  const from = skies[end-1], to = skies[end];
  const progress = (hour-from[0])/(to[0]-from[0]);
  function blend(index:1|2|3) {
    return "rgb("+[1,3,5].map(offset=>{
      const a = parseInt(from[index].slice(offset,offset+2),16);
      const b = parseInt(to[index].slice(offset,offset+2),16);
      return Math.round(a+(b-a)*progress);
    }).join(",")+")";
  }
  return `linear-gradient(165deg,${blend(1)},${blend(2)} 62%,${blend(3)})`;
}

const stars = Array.from({length:48},(_,i)=>(
  <circle key={i} cx={(i*73+11)%180} cy={(i*i*13+i*19+5)%137}
    r={i%7===0?1:0.55} opacity={0.45+(i%5)*0.12}/>
));

// A point on the same quadratic arc as the 24-hour track.
function point(fraction:number) {
 return {x:14+152*fraction,y:59-156*fraction*(1-fraction)};
}

export function SkyClock({calendar}:{calendar:()=>void}) {
 const [now,setNow] = useState(()=>new Date());
 useEffect(()=>{
  let timer:ReturnType<typeof setTimeout>;
  const refresh=()=>{
   clearTimeout(timer);
   if(document.hidden)return;
   const date=new Date();
   setNow(date);
   timer=setTimeout(refresh,60000-date.getTime()%60000);
  };
  refresh();
  document.addEventListener("visibilitychange",refresh);
  return ()=>{
   clearTimeout(timer);
   document.removeEventListener("visibilitychange",refresh);
  };
 },[]);
 const minutes=now.getHours()*60+now.getMinutes();
 const hour=minutes/60;
 const remaining=1440-minutes;
 const time=now.toLocaleTimeString("ar-EG-u-nu-arab",{hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
 const date=now.toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric"});
 const night=Math.min(1,Math.max(0,(6.5-hour)/1.5,(hour-19.5)/2));
 const {x,y}=point(minutes/1440);
 const left=[Math.floor(remaining/60)?Math.floor(remaining/60)+"h":"",remaining%60?remaining%60+"m":""].filter(Boolean).join(" ");
 return <button className="clock-tile" onClick={calendar} style={{background:skyAt(hour)}}
    aria-label={date+", "+now.toLocaleTimeString(undefined,{hour:"2-digit",minute:"2-digit"})+", "+left+" left today. Open calendar"}>
    <svg className="sky-stars" aria-hidden="true" viewBox="0 0 180 140" preserveAspectRatio="none" style={{opacity:night}}>
      <g fill="white">{stars}<path d="M149 11l1 4 4 1-4 1-1 4-1-4-4-1 4-1zM24 64l1 3 3 1-3 1-1 3-1-3-3-1 3-1z"/></g>
    </svg>
    <span>{date}</span>
    <strong dir="ltr">{time}</strong>
    <svg className="day-arc" viewBox="0 0 180 75" aria-hidden="true">
     <path d="M14 59Q90 -19 166 59" fill="none" stroke="#fff" strokeWidth="1.25" opacity=".42"/>
     <path d={`M14 59Q${14+76*minutes/1440} ${59-78*minutes/1440} ${x} ${y}`} fill="none" stroke="#ffe0a2" strokeWidth="2" strokeLinecap="round"/>
     {Array.from({length:13},(_,i)=>{
      const p=point(i/12);
      return <circle key={i} cx={p.x} cy={p.y} r={i%3===0?2:1} fill="#fff"/>;
     })}
     <g transform={`translate(${x} ${y})`} fill={night>.5?"#fffce2":"#ffed96"}>
      <circle r="13" opacity=".15"/><circle r="10" opacity=".2"/>
      {night>.5?<path d="M3 -7A7.6 7.6 0 1 0 7 3A7 7 0 0 1 3 -7"/>:<circle r="7"/>}
     </g>
    </svg>
    <small>{left} left today</small>
  </button>;
}
