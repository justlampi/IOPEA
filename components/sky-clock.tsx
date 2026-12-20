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

function wave(height:number,phase:number) {
  const y = (t:number)=>height+15*Math.cos(2*Math.PI*t+phase);
  const path = Array.from({length:101},(_,i)=>
    (i===0?"M":"L")+(8+1.64*i).toFixed(2)+" "+y(i/100).toFixed(2)
  ).join(" ");
  return {path,y};
}

const dayWave = wave(30,0);
const minuteWave = wave(43,Math.PI/2);

function Trace({curve,progress,color}:{curve:typeof dayWave;progress:number;color:string}) {
  const x = 8+164*progress, y = curve.y(progress);
  return <g fill={color}>
    <path d={curve.path} stroke={color} fill="none" strokeWidth="1.6" opacity=".44"/>
    <path d={curve.path} pathLength="1" strokeDasharray={progress+" 1"}
      stroke={color} fill="none" strokeWidth="2.5" strokeLinecap="round"/>
    <circle cx={x} cy={y} r="8" opacity=".22"/>
    <circle cx={x} cy={y} r="4" stroke="#fff" strokeWidth="1.4"/>
  </g>;
}

export function SkyClock({calendar}:{calendar:()=>void}) {
  const [now,setNow] = useState(()=>new Date());
  useEffect(()=>{
    const refresh=()=>setNow(new Date());
    const timer=setInterval(refresh,1000);
    document.addEventListener("visibilitychange",refresh);
    return ()=>{
      clearInterval(timer);
      document.removeEventListener("visibilitychange",refresh);
    };
  },[]);
  const minutes=now.getMinutes()+now.getSeconds()/60;
  const hour=now.getHours()+minutes/60;
  const time=now.toLocaleTimeString("ar-EG-u-nu-arab",{hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
  const night=Math.min(1,Math.max(0,(6.5-hour)/1.5,(hour-19.5)/2));
  return <button className="clock-tile" onClick={calendar} style={{background:skyAt(hour)}}
    aria-label={time+" · Open calendar"} title="Gold tracks the day. Aqua tracks the hour.">
    <svg className="sky-stars" aria-hidden="true" viewBox="0 0 180 140" preserveAspectRatio="none" style={{opacity:night}}>
      <g fill="white">{stars}<path d="M149 11l1 4 4 1-4 1-1 4-1-4-4-1 4-1zM24 64l1 3 3 1-3 1-1 3-1-3-3-1 3-1z"/></g>
    </svg>
    <strong dir="ltr">{time}</strong>
    <svg className="clock-waves" aria-hidden="true" viewBox="0 0 180 70" preserveAspectRatio="none">
      <Trace curve={dayWave} progress={hour/24} color="#ffe391"/>
      <Trace curve={minuteWave} progress={minutes/60} color="#8dfff5"/>
    </svg>
  </button>;
}
