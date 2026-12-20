import {Pause,Play} from "lucide-react";
import {useEffect,useState} from "react";

type RadarFrame={time:number;path:string};
export function WeatherRadar({latitude,longitude}:{latitude:number;longitude:number}){
 const [frames,setFrames]=useState<RadarFrame[]>([]);
 const [index,setIndex]=useState(0);
 const [paused,setPaused]=useState(()=>matchMedia("(prefers-reduced-motion: reduce)").matches);
 const munich=latitude>48;
 const center=munich?[48.166,11.50]:[latitude,longitude];
 const zoom=10;
 function pixel(lat:number,lon:number){
  const size=256*2**zoom;
  return [(lon+180)/360*size,(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*size];
 }
 const [cx,cy]=pixel(center[0],center[1]);
 const [ax,ay]=pixel(48.192,11.459);
 const tiles=Array.from({length:9},(_,i)=>[Math.floor(cx/256)+i%3-1,Math.floor(cy/256)+Math.floor(i/3)-1]);
 const [failed,setFailed]=useState(false);
 const [brokenTiles,setBrokenTiles]=useState<Set<string>>(()=>new Set());
 const [loading,setLoading]=useState(true);
 useEffect(()=>{
  const controller=new AbortController();
  async function refresh(){
   try{
    const response=await fetch("https://api.rainviewer.com/public/weather-maps.json",{signal:controller.signal});
    if(!response.ok)throw Error();
    const data=await response.json() as {radar:{past:RadarFrame[]}};
    if(controller.signal.aborted)return;
    const past=data.radar.past.filter(frame=>/^\/v2\/radar\/[a-f0-9]+$/.test(frame.path));
    setFrames(past);
    setFailed(false);
   }catch{if(!controller.signal.aborted)setFailed(true)}
   finally{if(!controller.signal.aborted)setLoading(false)}
  }
  void refresh();
  const interval=setInterval(refresh,600000);
  return ()=>{clearInterval(interval);controller.abort()};
 },[]);
 useEffect(()=>{
  if(paused||frames.length<2)return;
  const timer=setInterval(()=>{if(!document.hidden)setIndex(i=>(i+1)%frames.length)},650);
  return ()=>clearInterval(timer);
 },[paused,frames.length]);
 const frame=frames[index%Math.max(1,frames.length)];
 const timestamp=frame&&new Date(frame.time*1000).toLocaleTimeString(undefined,{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Berlin"});
 return <div className="weather-radar">
  <div className="radar-image" aria-label={munich?"Precipitation radar for Munich and Allach":"Precipitation radar for Jestetten"}>
   {tiles.map(([x,y])=><img className="radar-map-tile" key={x+":"+y} src={`https://tile.openstreetmap.org/${zoom}/${x}/${y}.png`} alt=""
    style={{left:`calc(50% + ${x*256-cx}px)`,top:`calc(50% + ${y*256-cy}px)`}}/>)}
   {frames.map(item=><img className="radar-layer" key={item.path} src={`https://tilecache.rainviewer.com${item.path}/512/7/${center[0]}/${center[1]}/2/1_1.png`}
    alt="" style={{visibility:item===frame?"visible":"hidden"}} />)}
   {munich&&<b className="allach-marker" style={{left:`calc(50% + ${ax-cx}px)`,top:`calc(50% + ${ay-cy}px)`}}>Allach</b>}
   {(failed||!frame||brokenTiles.has(frame.path))&&<span>{loading?"Loading radar…":"Radar unavailable"}</span>}
   {frame&&<><time>{timestamp}</time><button type="button" className="radar-toggle" aria-label={paused?"Play radar":"Pause radar"} onClick={()=>setPaused(value=>!value)}>
    {paused?<Play size={16}/>:<Pause size={16}/>}
   </button></>}
  </div>
  <div className="radar-attribution"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a><a href="https://www.rainviewer.com/" target="_blank" rel="noreferrer">RainViewer</a></div>
 </div>;
}
