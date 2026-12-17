"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createWorker, type Worker } from "tesseract.js";
import { ArrowLeft, BookOpen, Check, ChevronDown, Download, FileImage, Languages, LoaderCircle, Plus, ScanLine, Trash2, Upload, X } from "lucide-react";
import "./wrytten.css";

type WordReview = { id: string; original: string; corrected: string; confidence: number };
type Note = { id: string; name: string; date: string; language: "eng" | "deu" | "eng+deu"; image: string; originalText: string; text: string; words: WordReview[]; created: number };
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
  const [language, setLanguage] = useState<Note["language"]>("eng");
  const [filter, setFilter] = useState("");
  const [cropImage, setCropImage] = useState("");
  const [cropName, setCropName] = useState("");
  const [crop, setCrop] = useState({ left: 10, top: 5, width: 80, height: 90 });
  const inputRef = useRef<HTMLInputElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const current = notes.find(n => n.id === active) || null;
  const visible = useMemo(() => notes.filter(n => n.name.toLowerCase().includes(filter.toLowerCase())), [notes, filter]);
  useEffect(() => { setNotes(readNotes()); setHydrated(true); }, []);
  useEffect(() => { if (hydrated) localStorage.setItem(KEY, JSON.stringify(notes)); }, [hydrated, notes]);
  useEffect(() => () => { void workerRef.current?.terminate(); }, []);

  async function chooseFile(files: FileList | null) {
    if (!files?.length) return;
    const file = Array.from(files).find(f => f.type.startsWith("image/"));
    if (!file) return;
    const image = await new Promise<string>((resolve, reject) => { const r = new FileReader(); r.onload = () => { const img = new Image(); img.onload = () => { const scale = Math.min(1, 1800 / Math.max(img.naturalWidth, img.naturalHeight)); const canvas = document.createElement("canvas"); canvas.width = Math.round(img.naturalWidth * scale); canvas.height = Math.round(img.naturalHeight * scale); canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height); resolve(canvas.toDataURL("image/jpeg", .82)); }; img.onerror = () => reject(new Error("Could not open this image.")); img.src = String(r.result); }; r.onerror = () => reject(new Error("Could not read this image.")); r.readAsDataURL(file); });
    setCropName(file.name.replace(/\.[^.]+$/, "") || "Untitled page"); setCropImage(image); setCrop({ left: 10, top: 5, width: 80, height: 90 }); setStatus("Adjust the crop so it includes one page only.");
  }
  async function recognizePage() {
    if (!cropImage || working) return;
    setWorking(true); setStatus("Loading page reader…");
    let worker: Worker | null = null;
    try {
      const source = await new Promise<HTMLImageElement>((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = () => reject(new Error("Could not open this image.")); img.src = cropImage; });
      const canvas = document.createElement("canvas"); canvas.width = Math.round(source.naturalWidth * crop.width / 100); canvas.height = Math.round(source.naturalHeight * crop.height / 100);
      const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("This browser cannot prepare the crop.");
      ctx.filter = "grayscale(1) contrast(1.12)";
      ctx.drawImage(source, Math.round(source.naturalWidth * crop.left / 100), Math.round(source.naturalHeight * crop.top / 100), canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
      const page = canvas.toDataURL("image/jpeg", .94);
      const { createWorker: makeWorker } = await import("tesseract.js");
      worker = await makeWorker(language === "eng" ? "eng" : language, 1, { workerPath: "/ocr/worker.min.js", corePath: "/ocr", langPath: "/ocr", gzip: false, logger: p => setStatus(p.status === "recognizing text" ? "Finding handwritten lines…" : `${p.status} ${Math.round(p.progress * 100)}%`) });
      workerRef.current = worker;
      const located = await worker.recognize(page, {}, { blocks: true });
      let text = located.data.text;
      if (language === "eng") {
        setStatus("Loading the local TrOCR handwriting model… (first run may take a little while)");
        const { pipeline, env } = await import("@huggingface/transformers");
        env.localModelPath = "/models/"; env.allowRemoteModels = false; if (env.backends.onnx.wasm) env.backends.onnx.wasm.numThreads = 1;
        const readLine = await pipeline("image-to-text", "trocr-small-handwritten", { dtype: "q8" });
        const lines = (located.data.blocks || []).flatMap(block => block.paragraphs.flatMap(p => p.lines)).sort((a,b) => a.bbox.y0 - b.bbox.y0);
        if (lines.length) {
          const output: string[] = [];
          for (const line of lines) {
            const pad = 5, x = Math.max(0, line.bbox.x0 - pad), y = Math.max(0, line.bbox.y0 - pad), w = Math.min(canvas.width - x, line.bbox.x1 - line.bbox.x0 + pad * 2), h = Math.min(canvas.height - y, line.bbox.y1 - line.bbox.y0 + pad * 2);
            const row = document.createElement("canvas"); row.width = w; row.height = h; row.getContext("2d")?.drawImage(canvas, x, y, w, h, 0, 0, w, h);
            const result = await readLine(row.toDataURL("image/jpeg", .95));
            if (result[0]?.generated_text?.trim()) output.push(result[0].generated_text.trim());
          }
          if (output.length) text = output.join("\n");
        }
      }
      const note: Note = { id: id(), name: cropName, date: new Date().toISOString().slice(0, 10), language, image: cropImage, originalText: text, text, words: makeWords(text, located.data.confidence), created: Date.now() };
      setNotes(old => [note, ...old]); setActive(note.id); setCropImage(""); setStatus("Page read. Review the transcription and corrections.");
    } catch (e) { setStatus(e instanceof Error ? e.message : "Could not scan this page."); }
    finally { await worker?.terminate(); workerRef.current = null; setWorking(false); }
  }
  function updateWord(wordId: string, corrected: string) { if (!current) return; setNotes(old => old.map(n => n.id === current.id ? { ...n, words: n.words.map(w => w.id === wordId ? { ...w, corrected } : w), text: n.words.map(w => w.id === wordId ? corrected : w.corrected).join("") } : n)); }
  function exportCorrections() { const blob = new Blob([JSON.stringify({ format: "wrytten-annotations-v1", exportedAt: new Date().toISOString(), notes: notes.map(n => ({ name: n.name, date: n.date, language: n.language, image: n.image, originalText: n.originalText, correctedText: n.text, words: n.words.map(w => ({ original: w.original, corrected: w.corrected, confidence: w.confidence })) })) }, null, 2)], { type: "application/json" }); const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = "wrytten-annotations.json"; link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 1500); }
  function remove(noteId: string) { setNotes(old => old.filter(n => n.id !== noteId)); if (active === noteId) setActive(null); }
  const words = current?.words.filter(w => !/^\s+$/.test(w.original)) || [];

  return <main className="wrytten-shell">
    <aside className="wrytten-sidebar">
      <a href="#top" className="wrytten-back"><ArrowLeft size={16}/> Wrytten</a>
      <div className="wrytten-brand"><span className="wrytten-mark">w.</span><div><strong>Wrytten</strong><small>handwritten notes</small></div></div>
      <button className="wrytten-new" onClick={() => inputRef.current?.click()} disabled={working}><Plus size={17}/> Add pages</button>
      <div className="wrytten-side-label"><span>YOUR NOTEBOOK</span><span>{notes.length}</span></div>
      <input className="wrytten-search" value={filter} onChange={e => setFilter(e.target.value)} placeholder="Find a page…" aria-label="Find a page"/>
      <div className="wrytten-notes">{visible.map(n => <button key={n.id} className={`wrytten-note-link ${n.id === active ? "selected" : ""}`} onClick={() => setActive(n.id)}><FileImage size={16}/><span><b>{n.name}</b><small>{new Date(n.date + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" })} · {n.language === "eng+deu" ? "EN + DE" : n.language.toUpperCase()}</small></span></button>)}</div>
      <div className="wrytten-private"><span className="private-dot"/> Stored in this browser on this device</div>
    </aside>
    <section className="wrytten-main">
      <header className="wrytten-header"><div><div className="eyebrow">PERSONAL HANDWRITING ARCHIVE</div><h1>{current?.name || "A place for your pages."}</h1></div><div className="header-actions"><label className="lang-choice"><Languages size={15}/><select aria-label="Recognition languages" value={language} onChange={e => setLanguage(e.target.value as Note["language"])}><option value="eng+deu">English + Deutsch</option><option value="eng">English</option><option value="deu">Deutsch</option></select><ChevronDown size={13}/></label><button className="wrytten-export" onClick={exportCorrections} disabled={!notes.length}><Download size={14}/> Export corrections</button><button className="wrytten-upload" onClick={() => inputRef.current?.click()} disabled={working}><Upload size={15}/>{working ? "Reading…" : "Upload page"}</button></div></header>
      <input ref={inputRef} className="sr-only" type="file" accept="image/*" onChange={e => { void chooseFile(e.target.files); e.target.value = ""; }}/>
      {status && <div className="wrytten-status" role="status">{working && <LoaderCircle size={15} className="spin"/>}{status}</div>}
      {cropImage ? <div className="crop-workflow"><div className="crop-panel"><div className="crop-photo"><img src={cropImage} alt="Page photo to crop"/><div className="crop-window" style={{left:`${crop.left}%`,top:`${crop.top}%`,width:`${crop.width}%`,height:`${crop.height}%`}}/></div><div className="crop-caption"><b>Keep one page inside the box</b><span>Move the sliders to leave out the facing page, desk, or fingers.</span></div></div><div className="crop-controls"><div className="eyebrow">STEP 1 · SELECT MAIN PAGE</div><h2>Frame one page.</h2><p>Your notebook is open in the photo. Adjust the frame to keep the writing you want and leave the opposite page outside.</p>{([["Left edge", "left", 0, 70],["Top edge", "top", 0, 35],["Page width", "width", 25, 100-crop.left],["Page height", "height", 40, 100-crop.top]] as const).map(([label,key,min,max])=><label className="crop-range" key={key}><span>{label}<b>{crop[key]}%</b></span><input type="range" min={min} max={Math.max(min,crop[key],max)} value={crop[key]} onChange={e=>setCrop(old=>{const value=Number(e.target.value);return key==="left"?{...old,left:value,width:Math.min(old.width,100-value)}:key==="top"?{...old,top:value,height:Math.min(old.height,100-value)}:{...old,[key]:value}})}/></label>)}<div className="crop-actions"><button className="secondary" onClick={()=>{setCropImage("");setStatus("")}}><X size={15}/> Cancel</button><button className="wrytten-upload" onClick={()=>void recognizePage()} disabled={working}><ScanLine size={15}/>{working?"Reading…":"Crop & read page"}</button></div><small>The crop is sent only to your local browser model. English uses TrOCR; German uses Tesseract.</small></div></div>
      : !current ? <div className="wrytten-welcome"><div className="welcome-art"><div className="paper-shadow"/><div className="paper"><span>Notes from today</span><i>Ideas take shape<br/>one line at a time.</i><small>17 Dec</small></div><div className="scan-spark"><ScanLine size={20}/></div></div><div className="welcome-copy"><div className="eyebrow">YOUR NOTES, IN YOUR WORDS</div><h2>Bring your handwritten<br/>thoughts into focus.</h2><p>Upload a photo of a notebook page. Frame the page to exclude nearby writing, then review the transcription alongside the original.</p><div className="welcome-steps"><span><b>01</b> Choose one page photo</span><span><b>02</b> Frame the page</span><span><b>03</b> Review each word</span></div><button className="wrytten-upload large" onClick={() => inputRef.current?.click()} disabled={working}><Upload size={16}/> Choose a page to begin</button><small className="local-caption">Your page images and notes stay in this browser.</small></div></div>
        : <div className="review-layout"><div className="review-image-card"><div className="card-heading"><span>ORIGINAL PAGE</span><button aria-label="Delete page" title="Delete page" onClick={() => remove(current.id)}><Trash2 size={15}/></button></div><div className="image-wrap"><img src={current.image} alt={`Original handwritten page: ${current.name}`}/></div><div className="image-foot"><span><FileImage size={14}/>{current.name}</span><time>{new Date(current.date + "T12:00:00").toLocaleDateString()}</time></div><p className="image-note">The full photo stays here for comparison. The crop excludes neighboring writing during recognition.</p></div>
        <div className="review-workspace"><div className="transcript-card"><div className="card-heading"><span>CORRECTED TRANSCRIPTION</span><span className="confidence"><i/> {current.words.length ? Math.round(current.words.reduce((a,w)=>a+w.confidence,0)/current.words.length) : 0}% confidence</span></div><textarea className="transcript-text" aria-label="Corrected transcription" value={current.text} readOnly placeholder="Recognized words will appear here."/><div className="transcript-foot"><span>Use the word fields below to correct text</span><span>Saved automatically</span></div></div>
          <div className="word-card"><div className="word-card-heading"><div><span className="eyebrow">WORD BY WORD</span><h2>Check the tricky bits.</h2></div><span className="word-count">{words.length} words</span></div><p className="word-help">Original reading is preserved. Edit the correction when you spot a spelling or grammar change.</p><div className="word-list">{words.map(w=><div className="word-row" key={w.id}><div className="word-source"><small>AS READ</small><span>{w.original}</span></div><span className="word-arrow">→</span><label className="word-correction"><small>YOUR CORRECTION</small><input aria-label={`Correction for ${w.original}`} value={w.corrected} onChange={e=>updateWord(w.id,e.target.value)}/></label>{w.original===w.corrected?<span className="word-ok" title="Unchanged"><Check size={14}/></span>:<span className="word-edited" title="Corrected">EDITED</span>}</div>)}</div><div className="word-foot"><BookOpen size={15}/> Corrections are saved locally and can become training examples later.</div></div>
        </div></div>}
      <footer className="wrytten-footer"><span>Wrytten <i>·</i> built for the words on your page</span><span><span className="private-dot"/> Private by default</span></footer>
    </section>
  </main>;
}
