import { useEffect, useMemo, useState } from "react";
import { countWords, distinctive } from "@/lib/word-stats";
import type { Entry } from "@/lib/model";

export function WordStats({
  entries,
  find,
}: {
  entries: Entry[];
  find: (text: string) => void;
}) {
  const [language, setLanguage] = useState("en"),
    [relative, setRelative] = useState(false),
    [limit, setLimit] = useState(25);
  const [source, setSource] = useState<{
    language: string;
    words?: Record<string, number>;
  }>();
  const stats = useMemo(() => countWords(entries), [entries]);
  useEffect(() => {
    if (!relative) return;
    const controller = new AbortController();
    fetch("/frequencies/" + language + ".json", { signal: controller.signal })
      .then((r) => r.json() as Promise<{words:Record<string,number>}>)
      .then((data) => {
        if (!controller.signal.aborted)
          setSource({ language, words: data.words });
      })
      .catch(() => {
        if (!controller.signal.aborted) setSource({ language });
      });
    return () => controller.abort();
  }, [language, relative]);
  const ranked = useMemo(
    () => (source?.words ? distinctive(stats, source.words) : []),
    [stats, source],
  );
  const rows = relative ? ranked : stats.rows;
  return (
    <section className="word-stats">
      <h2>
        {stats.total.toLocaleString()} words ·{" "}
        {stats.rows.length.toLocaleString()} unique
      </h2>
      <div className="memory-bar">
        <button
          className="secondary"
          aria-pressed={!relative}
          onClick={() => setRelative(false)}
        >
          Most used
        </button>
        <button
          className="secondary"
          aria-pressed={relative}
          onClick={() => setRelative(true)}
        >
          Distinctive
        </button>
        {relative && (
          <label>
            Compare with
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              <option value="en">English</option>
              <option value="de">German</option>
            </select>
          </label>
        )}
      </div>
      {relative && (
        <p className="footnote">
          Ranked by how far counts exceed typical usage, accounting for sample
          size. Includes words used at least three times with a known{" "}
          <a href="/frequencies/credits.txt" target="_blank" rel="noreferrer">
            wordfreq
          </a>{" "}
          baseline. Mixed languages can skew comparisons. × shows your rate
          divided by the reference rate.
        </p>
      )}
      {relative && source?.language !== language ? (
        <p role="status">Reading reference data…</p>
      ) : relative && !source?.words ? (
        <p role="alert">
          Reference unavailable. Reopen online to refresh offline files.
        </p>
      ) : !rows.length ? (
        <p>
          No matches yet. Try a wider date range or another reference language.
        </p>
      ) : (
        <>
          {rows.slice(0, limit).map((r, i) => (
            <button
              className="word-row"
              key={r.word}
              onClick={() => find(r.word)}
            >
              <small>{i + 1}</small>
              <span>{r.word}</span>
              <meter
                aria-label="Relative count"
                min={0}
                max={stats.rows[0].count}
                value={r.count}
              />
              <strong>{r.count}</strong>
              {"ratio" in r && (
                <span>
                  {Number(r.ratio).toLocaleString(undefined, {
                    maximumFractionDigits: 1,
                  })}
                  ×
                </span>
              )}
            </button>
          ))}
          {rows.length > limit && (
            <button className="secondary" onClick={() => setLimit(limit + 50)}>
              Show more words
            </button>
          )}
        </>
      )}
    </section>
  );
}
