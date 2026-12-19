import { words } from "./word-stats.ts";
import { noteText } from "./note-features.ts";
import type { Entry } from "./model.ts";
import { finishedIn } from "./memberships.ts";

const filler = new Set(
  words(
    "what why how have has when where did do were was are my about that the me you written write wrote and for with of thinking ideas topic find show summarize notes history thinking between this had changed over time was habe ich über geschrieben meine notizen wie mir zeige und",
  ),
);
export function retrieve(entries: Entry[], question: string) {
  const terms = [
    ...new Set(words(question).filter((w) => w.length > 1 && !filler.has(w))),
  ];
  if (!terms.length) return [];
  return entries
    .flatMap((n) => {
      if (n.deletedAt || n.habitHidden || finishedIn(n, n.listId)) return [];
      const raw = noteText(n);
      let score = 0,
        quote = "";
      for (const sentence of raw.split(/(?<=[.!?])\s+|\n+/)) {
        const tokens = new Set(words(sentence));
        const matches = terms.filter((t) => tokens.has(t));
        if (!matches.length) continue;
        const rank =
          matches.length +
          (sentence.toLowerCase().includes(terms.join(" ")) ? 0.5 : 0);
        if (rank > score) {
          score = rank;
          const start = Math.max(
            0,
            sentence.toLowerCase().indexOf(matches[0]) - 80,
          );
          quote = sentence.slice(start, start + 360);
        }
      }
      return score ? [{ n, quote, score }] : [];
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        (b.n.createdAt || "").localeCompare(a.n.createdAt || ""),
    )
    .slice(0, 12);
}
