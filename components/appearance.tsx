import { Check } from "lucide-react";
import { colorways } from "@/lib/colorways";
import type { Settings } from "@/lib/model";
const tillmann = [
  ["tillman-dark", "Violet", "#221a34"],
  ["tillman-ocean", "Ocean", "#102c3e"],
  ["tillman-sunset", "Sunset", "#38202b"],
  ["tillman-forest", "Forest", "#183329"],
  ["tillman", "Light", "#eae4ff"],
];
export const palettes = {
  "Soft Pastel": ["#6646c4", "#078677", "#c63b78", "#d05b22", "#3479c7"],
  "Deep Colors": ["#2838ad", "#a62243", "#006660", "#863eac", "#964d05"],
  Glass: ["#175db2", "#087481", "#9841b6", "#cb631b", "#c83e69"],
  Minimal: ["#30333a", "#545b68", "#46525e", "#666970", "#596063"],
};
export function palette(settings: Settings) {
  return settings.cleanPalette === "Custom"
    ? settings.customPalette || palettes["Soft Pastel"]
    : palettes[settings.cleanPalette as keyof typeof palettes] ||
        palettes["Soft Pastel"];
}
export function cleanListColors(settings: Settings) {
  const bases = palette(settings).filter(color => /^#[0-9a-f]{6}$/i.test(color));
  const colors = bases.length ? bases : palettes["Soft Pastel"];
  const variants = [0.18, 0.34, -0.18, -0.34].flatMap(amount =>
    colors.map(color => {
      const channels = [1, 3, 5].map(offset => {
        const channel = parseInt(color.slice(offset, offset + 2), 16);
        const target = amount > 0 ? 255 : 0;
        return Math.round(channel + (target - channel) * Math.abs(amount))
          .toString(16).padStart(2, "0");
      });
      return "#" + channels.join("");
    }),
  );
  // More than five lists should get different hues before the tints repeat.
  const accents = settings.cleanPalette === "Minimal" || settings.cleanPalette === "Custom"
    ? [] : ["#649B22", "#CF3943", "#C58A00", "#5760DB", "#128A9F", "#BD50C7",
      "#56984D", "#9B5772", "#F16848", "#269672", "#A584CF", "#CF5898", "#488BAC", "#927634", "#796CE2"];
  return [...new Set([...colors, ...accents, ...variants])];
}
export function Appearance({
  settings,
  save,
}: {
  settings: Settings;
  save: (s: Settings) => void;
}) {
  const selected = settings.clean38 && settings.cleanPalette !== "Tillmann"
    ? settings.cleanPalette || "Soft Pastel" : settings.theme;
  const colors = settings.clean38 ? palette(settings) : colorways[settings.theme];
  const options = settings.clean38 ? [...Object.keys(palettes), "Custom"] : ["paper","mist","sand","night"];
  return (
    <section className="palette-panel">
      <h3>Tillmann</h3>
      <div className="tillmann-themes" role="group" aria-label="Tillmann themes">
        {tillmann.map(([theme, title, background]) => (
          <button key={theme} aria-pressed={selected === theme} aria-label={"Tillmann · "+title}
            onClick={() => save({...settings, theme, ...(settings.clean38 ? {cleanPalette:"Tillmann"} : {})})}>
            <span style={{background, color:colorways[theme][0]}}>
              {selected === theme ? <Check size={18}/> : null}
              <span>{colorways[theme].slice(0,3).map(color => <i key={color} style={{background:color}}/>)}</span>
            </span>
            {title}
          </button>
        ))}
      </div>
      <h3>{settings.clean38 ? "Clean 3.8" : "Colorways"}</h3>
      {options.map((name) => {
        const swatches = settings.clean38 ? palette({ ...settings, cleanPalette: name }) : colorways[name];
        return (
          <button
            key={name}
            aria-pressed={selected === name}
            onClick={() => save(settings.clean38 ? { ...settings, cleanPalette: name } : { ...settings, theme: name })}
          >
            <span>{name[0].toUpperCase()+name.slice(1)}</span>
            {swatches.map((c, i) => (
              <i key={i} style={{ background: c }} />
            ))}
          </button>
        );
      })}
      {selected === "Custom" && (
        <div className="memory-bar">
          {colors.map((c, i) => (
            <label key={i}>
              {i ? "Group " + i : "Accent"}
              <input
                type="color"
                value={c}
                onChange={(e) =>
                  save({
                    ...settings,
                    customPalette: colors.map((old, j) =>
                      j === i ? e.target.value : old,
                    ),
                  })
                }
              />
            </label>
          ))}
        </div>
      )}
      {settings.clean38 && selected !== settings.theme && <div className="palette-preview">
        <strong>Today</strong>
        {["Inbox", "Diary", "Ideas"].map((name, i) => (
          <div
            key={name}
            style={{
              borderLeft: "4px solid " + colors[i],
              background: colors[i] + "12",
            }}
          >
            {name}
          </div>
        ))}
        <span>+ New note</span>
      </div>}
    </section>
  );
}
