import {useEffect,useState} from "react";

type RadarFrame={time:number;path:string};
export function WeatherRadar({latitude,longitude}:{latitude:number;longitude:number}){
 const [frames,setFrames]=useState<RadarFrame[]>([]);
 const [selected,setSelected]=useState<number>();
 const [failed,setFailed]=useState(false);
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
 const index=Math.min(selected??frames.length-1,frames.length-1);
 const frame=frames[index];
 const url=frame&&`https://tilecache.rainviewer.com${frame.path}/512/7/${latitude}/${longitude}/2/1_1.png`;
 return <div className="weather-radar">
  <div className="radar-image">
   {url&&<img key={url} src={url} alt="Observed precipitation around the selected city" onError={()=>setFailed(true)} onLoad={()=>setFailed(false)}/>}
   {url&&!failed&&<i aria-hidden="true"/>}
   {(failed||!url)&&<span>{loading?"Loading radar…":"Radar unavailable"}</span>}
  </div>
  {frame&&<div className="radar-controls">
   <input type="range" min="0" max={frames.length-1} value={index} aria-label="Radar observation time" onChange={event=>setSelected(Number(event.target.value))}/>
   <button type="button" onClick={()=>setSelected(undefined)} aria-label="Latest radar observation">{selected===undefined?"Latest":new Date(frame.time*1000).toLocaleTimeString(undefined,{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Berlin"})}</button>
  </div>}
  <a href="https://www.rainviewer.com/" target="_blank" rel="noreferrer">RainViewer</a>
 </div>;
}
