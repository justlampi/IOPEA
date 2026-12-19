import type { Settings } from "@/lib/model";
export const palettes = {
  "Soft Pastel": ["#6952aa", "#3d8490", "#b14b76", "#ae6d36", "#4b8265"],
  "Deep Colors": ["#2838ad", "#a62243", "#006660", "#863eac", "#964d05"],
  Glass: ["#175db2", "#087481", "#8754b0", "#356e9b", "#ac4771"],
  Minimal: ["#30333a", "#545b68", "#46525e", "#666970", "#596063"],
};
export function palette(settings: Settings) {
  return settings.cleanPalette === "Custom"
    ? settings.customPalette || palettes["Soft Pastel"]
    : palettes[settings.cleanPalette as keyof typeof palettes] ||
        palettes["Soft Pastel"];
}
export function Appearance({
  settings,
  save,
}: {
  settings: Settings;
  save: (s: Settings) => void;
}) {
  const colors = palette(settings);
  return (
    <section className="palette-panel">
      <h3>Clean 3.8</h3>
      {[...Object.keys(palettes), "Custom"].map((name) => {
        const swatches = palette({ ...settings, cleanPalette: name });
        return (
          <button
            key={name}
            aria-pressed={(settings.cleanPalette || "Soft Pastel") === name}
            onClick={() => save({ ...settings, cleanPalette: name })}
          >
            <span>{name}</span>
            {swatches.map((c, i) => (
              <i key={i} style={{ background: c }} />
            ))}
          </button>
        );
      })}
      {settings.cleanPalette === "Custom" && (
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
      <div className="palette-preview">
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
      </div>
    </section>
  );
}
