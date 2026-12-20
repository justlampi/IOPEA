import {suggestedListColors} from '@/lib/colorways';

export function ListColorPicker({theme,colors,color,onChange,label}:{theme:string;colors?:string[];color:string;onChange:(color:string)=>void;label:string}){
 const palette=colors??suggestedListColors(theme);
 return <div className="list-color-picker">
  <div className="swatches" role="group" aria-label="Suggested colors">
   {palette.map(swatch=><button type="button" key={swatch} aria-label={`Suggested color ${swatch}`} aria-pressed={swatch.toLowerCase()===color.toLowerCase()} style={{background:swatch}} onClick={()=>onChange(swatch)}/>)}
  </div>
  <label className="custom-list-color">Custom color <input type="color" aria-label={label} value={color} onChange={event=>onChange(event.target.value)}/></label>
 </div>
}
