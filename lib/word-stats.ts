import { noteText } from "./note-features.ts";
import type { Entry } from "./model.ts";

export function words(text: string) {
  return (
    text
      .normalize()
      .toLowerCase()
      .replaceAll("’", "'")
      .match(/\p{L}+(?:'\p{L}+)*/gu) || []
  );
}
export function countWords(entries: Entry[]) {
  const counts = new Map<string, number>();
  let total = 0;
  for (const entry of entries)
    for (const word of words(noteText(entry))) {
      total++;
      counts.set(word, (counts.get(word) || 0) + 1);
    }
  return {
    total,
    rows: [...counts]
      .map(([word, count]) => ({ word, count }))
      .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word)),
  };
}
export function distinctive(
  stats: ReturnType<typeof countWords>,
  baseline: Record<string, number>,
) {
  return stats.rows
    .flatMap(({ word, count }) => {
      const z = baseline[word];
      if (count < 3 || typeof z !== "number") return [];
      const expected = stats.total * 10 ** (z - 9);
      if (count <= expected) return [];
      // Signed root likelihood ratio for a Poisson count, positive deviations only.
      const score = Math.sqrt(
        2 * (count * Math.log(count / expected) - count + expected),
      );
      return [{ word, count, score, ratio: count / expected }];
    })
    .sort((a, b) => b.score - a.score);
}
