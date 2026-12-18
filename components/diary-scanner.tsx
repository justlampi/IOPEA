"use client";
import {useEffect,useRef,useState} from "react";
import type {Worker} from "tesseract.js";
import {Dialog,DialogContent,DialogTitle,DialogDescription} from "@/components/ui/dialog";
import {freshEntry,type Entry} from "@/lib/model";
export function DiaryScanner({open,onOpenChange,language,onDraft}:{open:boolean;onOpenChange:(v:boolean)=>void;language:string;onDraft:(n:Entry)=>void}){
 const [preview,setPreview]=useState(""),[file,setFile]=useState<File|null>(null),[text,setText]=useState(""),[status,setStatus]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false),[date,setDate]=useState(""),[list,setList]=useState("diary");
 const worker=useRef<Worker|null>(null),cancelled=useRef(false);
 useEffect(()=>()=>{void worker.current?.terminate()},[]);
 function chooseFile(value:File|null){setFile(value);setPreview(value?URL.createObjectURL(value):"")}
 useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview)},[preview]);
 async function scan(){
  if(!file||busy)return;setBusy(true);setError("");cancelled.current=false;setStatus("Preparing text recognition…");
  try{
   const {createWorker}=await import("tesseract.js");
   const w=await createWorker(language,1,{workerPath:"/ocr/worker.min.js",corePath:"/ocr",langPath:"/ocr",gzip:false,logger:p=>setStatus(p.status+" "+Math.round(p.progress*100)+"%")});
   worker.current=w;if(cancelled.current){await w.terminate();return}
   const result=await w.recognize(file);if(!cancelled.current){setText(old=>old+(old.trim()?"\n\n":"")+result.data.text);setStatus("Page added. Check the text below before saving.");if(!result.data.text.trim())setError("No readable text found. Try a sharper photo, or paste text copied with iPhone Live Text.")}
  }catch(e){if(!cancelled.current)setError(e instanceof Error?e.message:"Couldn’t read this image.")}
  finally{await worker.current?.terminate();worker.current=null;setBusy(false)}
 }
 function draft(){const n=freshEntry(list);n.createdAt=null;n.importedAt=new Date().toISOString();n.entryDate=date;n.title=(list==="diary"?"Diary":"Dream")+(date?" · "+date:" · scanned page");n.content=text;n.dateNote=date?"Date supplied while scanning.":"Original date unknown.";onDraft(n);onOpenChange(false);setText("");chooseFile(null);setStatus("");setDate("")}
 return <Dialog open={open} onOpenChange={v=>{if(!busy)onOpenChange(v)}}><DialogContent className="app-dialog scan-dialog"><DialogTitle>From paper to your journal.</DialogTitle><DialogDescription>Photograph a page or choose an image. Recognition happens on this device; the photo is never uploaded.</DialogDescription><p className="helper-copy">Best with printed text and clear lettering. Handwriting may need substantial correction. You can also paste text copied using your iPhone’s Live Text.</p>
 <div className="data-buttons"><label className="secondary">Take a photo<input aria-label="Photograph diary page" className="sr-only" type="file" accept="image/*" capture="environment" disabled={busy} onChange={e=>{chooseFile(e.target.files?.[0]||null);setError("")}}/></label><label className="secondary">Choose image<input aria-label="Choose diary image" className="sr-only" type="file" accept="image/*" disabled={busy} onChange={e=>{chooseFile(e.target.files?.[0]||null);setError("")}}/></label></div>
 {preview&&<img className="scan-preview" src={preview} alt="Selected diary page"/>}
 {file&&<button className="primary" disabled={busy} onClick={scan}>{busy?"Reading the page…":text?"Read & append this page":"Read this page"}</button>}
 {status&&<p role="status" className="helper-copy">{status}</p>}{error&&<p className="error-banner" role="alert">{error}</p>}
 <label>Review the text<textarea aria-label="Scanned diary text" className="field scan-text" value={text} onChange={e=>setText(e.target.value)} placeholder="Recognized text appears here. You can also paste or write it yourself." disabled={busy}/></label>
 <div className="editor-fields"><label>Journal<select className="field" aria-label="Scanned note journal" value={list} onChange={e=>setList(e.target.value)}><option value="diary">Diary</option><option value="dream-journal">Dream journal</option></select></label><label>Entry date, if known<input aria-label="Scanned entry date" className="field" type="date" value={date} onChange={e=>setDate(e.target.value)}/></label></div>
 <button className="primary" disabled={busy||!text.trim()} onClick={draft}>Continue to note editor</button><p className="helper-copy">Review the text here first. Continuing opens a note that saves automatically. Add more pages above to combine them into one entry.</p>
 </DialogContent></Dialog>
}
