import {Pause,Play} from "lucide-react";
import {useEffect,useState} from "react";

type RadarFrame={time:number;path:string};
export function WeatherRadar({latitude,longitude}:{latitude:number;longitude:number}){
 const [frames,setFrames]=useState<RadarFrame[]>([]);
 const [index,setIndex]=useState(0);
 const [paused,setPaused]=useState(()=>matchMedia("(prefers-reduced-motion: reduce)").matches);
 const munich=latitude>48;
 const center=munich?[48.166,11.50]:[latitude,longitude];
 const [zoom,setZoom]=useState(10);
 const [base,setBase]=useState(()=>Math.floor(Date.now()/300000)*300);
 const [ready,setReady]=useState<string[]>([]);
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
   setBase(Math.floor(Date.now()/300000)*300);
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
 // The WMS image covers a 256 CSS pixel square in the same projection as the map.
 const scale=40075016.686/(256*2**zoom);
 const x=cx*scale-20037508.343,y=20037508.343-cy*scale,r=128*scale;
 const bbox=[x-r,y-r,x+r,y+r].map(Math.round).join(",");
 const future=Array.from({length:6},(_,i)=>{
  const time=base+(i+1)*600;
  const iso=new Date(time*1000).toISOString().replace(".000Z","Z");
  return {time,path:`https://maps.dwd.de/geoserver/dwd/wms?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=dwd:Radar_rv_product_1x1km_ger&STYLES=&SRS=EPSG:3857&BBOX=${bbox}&WIDTH=256&HEIGHT=256&FORMAT=image/png&TRANSPARENT=TRUE&TIME=${iso}`};
 });
 const available=future.filter(f=>ready.includes(f.path));
 const timeline=[...frames.filter(f=>!brokenTiles.has(f.path)),...available];
 const count=timeline.length;
 useEffect(()=>{
  if(paused||count<2)return;
  const timer=setInterval(()=>{if(!document.hidden)setIndex(i=>(i+1)%count)},900);
  return ()=>clearInterval(timer);
 },[paused,count]);
 const frame=timeline[index%Math.max(1,count)];
 const size=256*2**(zoom-7);
 const timestamp=frame&&new Date(frame.time*1000).toLocaleTimeString(undefined,{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Berlin"});
 return <div className="weather-radar">
  <div className="radar-image" aria-label={munich?"Precipitation radar for Munich and Allach":"Precipitation radar for Jestetten"}>
   {tiles.map(([x,y])=><img className="radar-map-tile" key={zoom+":"+x+":"+y} onError={event=>{event.currentTarget.hidden=true}} src={`https://tile.openstreetmap.org/${zoom}/${x}/${y}.png`} alt=""
    style={{left:`calc(50% + ${x*256-cx}px)`,top:`calc(50% + ${y*256-cy}px)`}}/>)}
   {frames.map(item=><img className="radar-layer" key={item.path} src={`https://tilecache.rainviewer.com${item.path}/512/7/${center[0]}/${center[1]}/2/1_1.png`}
    alt="" onError={()=>setBrokenTiles(old=>new Set([...old,item.path]))} style={{width:size,height:size,visibility:item===frame?"visible":"hidden"}} />)}
   {future.map(item=><img key={item.path} className="radar-layer" alt="" src={item.path}
    onLoad={()=>setReady(old=>[...old.slice(-11),item.path])}
    style={{width:256,height:256,visibility:item===frame?"visible":"hidden"}}/>)}
   <div className="radar-zoom">{[10,9,8].map(z=><button type="button" key={z} aria-label={`Radar range ${2**(10-z)}×`} aria-pressed={zoom===z} onClick={()=>setZoom(z)}>{2**(10-z)}×</button>)}</div>
   {munich&&frame&&<b className="allach-marker" style={{left:`calc(50% + ${ax-cx}px)`,top:`calc(50% + ${ay-cy}px)`}}>Allach</b>}
   {(!frame)&&<span role="status">{loading&&!failed?"Loading radar…":"Radar unavailable. Reopen when online."}</span>}
   {frame&&<><time>{available.includes(frame)?"Fcst ":""}{timestamp}</time><button type="button" className="radar-toggle" aria-label={paused?"Play radar":"Pause radar"} onClick={()=>setPaused(value=>!value)}>
    {paused?<Play size={16}/>:<Pause size={16}/>}
   </button></>}
  </div>
  <div className="radar-attribution"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a><a href="https://www.rainviewer.com/" target="_blank" rel="noreferrer">RainViewer</a>{available.length>0&&<a href="https://www.dwd.de/" target="_blank" rel="noreferrer">DWD</a>}</div>
 </div>;
}
