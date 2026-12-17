"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createWorker, type Worker } from "tesseract.js";
import { ArrowLeft, BookOpen, Check, ChevronDown, FileImage, Languages, LoaderCircle, Plus, ScanLine, Trash2, Upload, X } from "lucide-react";
import Link from "next/link";
import "./wrytten.css";

type WordReview = { id: string; original: string; corrected: string; confidence: number };
type Note = { id: string; name: string; date: string; language: "eng" | "deu" | "eng+deu"; image: string; text: string; words: WordReview[]; created: number };
const KEY = "wrytten-notes-v1";
function readNotes(): Note[] { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; } }
function id() { return crypto.randomUUID(); }
function makeWords(text: string, confidence: number): WordReview[] {
  return text.split(/(\s+)/).filter(Boolean).map((token) => ({ id: id(), original: token, corrected: token, confidence: /\s+/.test(token) ? 100 : confidence }));
}

export default function WryttenPage() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const [status, setStatus] = useState("");
  const [language, setLanguage] = useState<Note["language"]>("eng+deu");
  const [filter, setFilter] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const current = notes.find(n => n.id === active) || null;
  const visible = useMemo(() => notes.filter(n => n.name.toLowerCase().includes(filter.toLowerCase())), [notes, filter]);
  useEffect(() => { setNotes(readNotes()); setHydrated(true); }, []);
  useEffect(() => { if (hydrated) localStorage.setItem(KEY, JSON.stringify(notes)); }, [hydrated, notes]);
  useEffect(() => () => { void workerRef.current?.terminate(); }, []);

  async function addFiles(files: FileList | null) {
    if (!files?.length) return;
    setWorking(true); setStatus("Preparing handwriting recognition…");
    try {
      const { createWorker: makeWorker } = await import("tesseract.js");
      const worker = await makeWorker(language, 1, { workerPath: "/ocr/worker.min.js", corePath: "/ocr", langPath: "/ocr", gzip: false, logger: p => setStatus(p.status === "recognizing text" ? "Reading the page…" : `${p.status} ${Math.round(p.progress * 100)}%`) });
      workerRef.current = worker;
      for (const file of Array.from(files)) {
        if (!file.type.startsWith("image/")) continue;
        const image = await new Promise<string>((resolve, reject) => { const r = new FileReader(); r.onload = () => { const img = new Image(); img.onload = () => { const scale = Math.min(1, 1800 / Math.max(img.naturalWidth, img.naturalHeight)); const canvas = document.createElement("canvas"); canvas.width = Math.round(img.naturalWidth * scale); canvas.height = Math.round(img.naturalHeight * scale); canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height); resolve(canvas.toDataURL("image/jpeg", .78)); }; img.onerror = () => reject(new Error("Could not open this image.")); img.src = String(r.result); }; r.onerror = () => reject(new Error("Could not read this image.")); r.readAsDataURL(file); });
        const { data } = await worker.recognize(image);
        const note: Note = { id: id(), name: file.name.replace(/\.[^.]+$/, "") || "Untitled page", date: new Date().toISOString().slice(0, 10), language, image, text: data.text, words: makeWords(data.text, data.confidence), created: Date.now() };
        setNotes(old => [note, ...old]); setActive(note.id);
      }
      setStatus("Page added. Review the recognized words and corrections.");
    } catch (e) { setStatus(e instanceof Error ? e.message : "Could not scan this page."); }
    finally { await workerRef.current?.terminate(); workerRef.current = null; setWorking(false); }
  }
  function updateWord(wordId: string, corrected: string) { if (!current) return; setNotes(old => old.map(n => n.id === current.id ? { ...n, words: n.words.map(w => w.id === wordId ? { ...w, corrected } : w), text: n.words.map(w => w.id === wordId ? corrected : w.corrected).join("") } : n)); }
  function remove(noteId: string) { setNotes(old => old.filter(n => n.id !== noteId)); if (active === noteId) setActive(null); }
  const words = current?.words.filter(w => !/^\s+$/.test(w.original)) || [];

  return <main className="wrytten-shell">
    <aside className="wrytten-sidebar">
      <Link href="/" className="wrytten-back"><ArrowLeft size={16}/> Commonplace</Link>
      <div className="wrytten-brand"><span className="wrytten-mark">w.</span><div><strong>Wrytten</strong><small>handwritten notes</small></div></div>
      <button className="wrytten-new" onClick={() => inputRef.current?.click()} disabled={working}><Plus size={17}/> Add pages</button>
      <div className="wrytten-side-label"><span>YOUR NOTEBOOK</span><span>{notes.length}</span></div>
      <input className="wrytten-search" value={filter} onChange={e => setFilter(e.target.value)} placeholder="Find a page…" aria-label="Find a page"/>
      <div className="wrytten-notes">{visible.map(n => <button key={n.id} className={`wrytten-note-link ${n.id === active ? "selected" : ""}`} onClick={() => setActive(n.id)}><FileImage size={16}/><span><b>{n.name}</b><small>{new Date(n.date + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" })} · {n.language === "eng+deu" ? "EN + DE" : n.language.toUpperCase()}</small></span></button>)}</div>
      <div className="wrytten-private"><span className="private-dot"/> Stored in this browser on this device</div>
    </aside>
    <section className="wrytten-main">
      <header className="wrytten-header"><div><div className="eyebrow">PERSONAL HANDWRITING ARCHIVE</div><h1>{current?.name || "A place for your pages."}</h1></div><div className="header-actions"><label className="lang-choice"><Languages size={15}/><select aria-label="Recognition languages" value={language} onChange={e => setLanguage(e.target.value as Note["language"])}><option value="eng+deu">English + Deutsch</option><option value="eng">English</option><option value="deu">Deutsch</option></select><ChevronDown size={13}/></label><button className="wrytten-upload" onClick={() => inputRef.current?.click()} disabled={working}><Upload size={15}/>{working ? "Reading…" : "Upload page"}</button></div></header>
      <input ref={inputRef} className="sr-only" type="file" accept="image/*" multiple onChange={e => { void addFiles(e.target.files); e.target.value = ""; }}/>
      {status && <div className="wrytten-status" role="status">{working && <LoaderCircle size={15} className="spin"/>}{status}</div>}
      {!current ? <div className="wrytten-welcome"><div className="welcome-art"><div className="paper-shadow"/><div className="paper"><span>Notes from today</span><i>Ideas take shape<br/>one line at a time.</i><small>17 Dec</small></div><div className="scan-spark"><ScanLine size={20}/></div></div><div className="welcome-copy"><div className="eyebrow">YOUR NOTES, IN YOUR WORDS</div><h2>Bring your handwritten<br/>thoughts into focus.</h2><p>Upload a photo of a notebook page. Wrytten reads it, keeps the original beside the transcription, and gives you a place to correct each word.</p><div className="welcome-steps"><span><b>01</b> Photograph a page</span><span><b>02</b> Review the words</span><span><b>03</b> Keep your corrections</span></div><button className="wrytten-upload large" onClick={() => inputRef.current?.click()} disabled={working}><Upload size={16}/> Choose a page to begin</button><small className="local-caption">Your page images and notes stay in this browser.</small></div></div>
        : <div className="review-layout"><div className="review-image-card"><div className="card-heading"><span>ORIGINAL PAGE</span><button aria-label="Delete page" title="Delete page" onClick={() => remove(current.id)}><Trash2 size={15}/></button></div><div className="image-wrap"><img src={current.image} alt={`Original handwritten page: ${current.name}`}/></div><div className="image-foot"><span><FileImage size={14}/>{current.name}</span><time>{new Date(current.date + "T12:00:00").toLocaleDateString()}</time></div><p className="image-note">Recognition works best with one full page in focus. You can crop the photo before uploading to leave out nearby writing.</p></div>
        <div className="review-workspace"><div className="transcript-card"><div className="card-heading"><span>TRANSCRIPTION</span><span className="confidence"><i/> {current.words.length ? Math.round(current.words.reduce((a,w)=>a+w.confidence,0)/current.words.length) : 0}% average confidence</span></div><textarea className="transcript-text" aria-label="Editable transcription" value={current.words.map(w=>w.corrected).join("")} onChange={e=>setNotes(old=>old.map(n=>n.id===current.id?{...n,text:e.target.value,words:makeWords(e.target.value,0)}:n))} placeholder="Recognized words will appear here."/><div className="transcript-foot"><span>Language: {current.language === "eng+deu" ? "English + Deutsch" : current.language.toUpperCase()}</span><span>Saved automatically</span></div></div>
          <div className="word-card"><div className="word-card-heading"><div><span className="eyebrow">WORD BY WORD</span><h2>Check the tricky bits.</h2></div><span className="word-count">{words.length} words</span></div><p className="word-help">Original reading is preserved. Edit the correction when you spot a spelling or grammar change.</p><div className="word-list">{words.map(w=><div className="word-row" key={w.id}><div className="word-source"><small>AS READ</small><span>{w.original}</span></div><span className="word-arrow">→</span><label className="word-correction"><small>YOUR CORRECTION</small><input aria-label={`Correction for ${w.original}`} value={w.corrected} onChange={e=>updateWord(w.id,e.target.value)}/></label>{w.original===w.corrected?<span className="word-ok" title="Unchanged"><Check size={14}/></span>:<span className="word-edited" title="Corrected">EDITED</span>}</div>)}</div><div className="word-foot"><BookOpen size={15}/> Corrections are saved locally and can become training examples later.</div></div>
        </div></div>}
      <footer className="wrytten-footer"><span>Wrytten <i>·</i> built for the words on your page</span><span><span className="private-dot"/> Private by default</span></footer>
    </section>
  </main>;
}
