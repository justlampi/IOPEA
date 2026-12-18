import {useEffect,useState} from 'react';
import {Mail,Download,FileText,ShieldCheck} from 'lucide-react';
import {Dialog,DialogContent,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {Checkbox} from '@/components/ui/checkbox';
import {exportLocalData,getLocalData,localRequest} from '@/lib/local-store';
import {buildEmailArchive} from '@/lib/email-backup';

type Prepared=ReturnType<typeof buildEmailArchive>;
function files(value:Prepared){return [new File([value.text],value.stem+'-notes.txt',{type:'text/plain'}),new File([value.json],value.stem+'-backup.json',{type:'application/json'})]}
function download(file:File){const url=URL.createObjectURL(file),link=document.createElement('a');link.href=url;link.download=file.name;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),10000)}
export function EmailBackup({open,onOpenChange}:{open:boolean;onOpenChange:(value:boolean)=>void}){
 const [email,setEmail]=useState(''),[includeDeleted,setIncludeDeleted]=useState(true),[prepared,setPrepared]=useState<Prepared|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState(''),[shareable,setShareable]=useState(false);
 useEffect(()=>{if(!open)return;let active=true;getLocalData().then(data=>{if(active){setPrepared(null);setMessage('');setError('');setEmail(data.settings.backupEmail||'')}}).catch(()=>{if(active)setError('Couldn’t read your device storage. Please try again.')});return()=>{active=false;setPrepared(null)}},[open]);
 async function prepare(){setBusy(true);setError('');setMessage('');try{const data=await exportLocalData();const settings={...data.settings,backupEmail:email.trim()};const archive=buildEmailArchive({...data,settings,entries:includeDeleted?data.entries:data.entries.filter(n=>!n.deletedAt)},email);await localRequest('backup-email',{email:archive.recipient});setPrepared(archive);setShareable(!!navigator.canShare?.({files:files(archive)}))}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 async function share(){if(!prepared)return;setBusy(true);setError('');setMessage('');try{await navigator.share({title:prepared.subject,text:prepared.body,files:files(prepared)});await localRequest('exported',{});setMessage('Handed to your chosen app. Check the recipient and finish sending in Mail; iopea cannot confirm delivery.')}catch(e){if((e as Error).name==='AbortError')setMessage('Sharing cancelled. Your notes are still saved here.');else setError('Couldn’t open sharing. Download the email draft or the two files below instead.')}finally{setBusy(false)}}
 return <Dialog open={open} onOpenChange={v=>{if(!busy)onOpenChange(v)}}><DialogContent className="app-dialog email-dialog"><DialogTitle>Email my notes.</DialogTitle><DialogDescription>Generate a complete backup and a readable copy, then send them to yourself with your email app.</DialogDescription>
 <label>My email address<input className="field" aria-label="My backup email address" type="email" inputMode="email" autoComplete="email" value={email} placeholder="you@example.com" disabled={busy} onChange={e=>{setEmail(e.target.value);setPrepared(null);setMessage('');setError('')}}/></label>
 <label className="email-checkbox"><Checkbox checked={includeDeleted} disabled={busy} onCheckedChange={v=>{setIncludeDeleted(v===true);setPrepared(null)}}/>Include recently deleted entries</label>
 <button className="primary" disabled={busy||!email.trim()} onClick={prepare}><Mail size={17}/>{busy?'Preparing…':prepared?'Regenerate with latest notes':'Generate email backup'}</button>
 {error&&<p className="error-banner" role="alert">{error}</p>}
 {prepared&&<div className="email-preview"><div className="email-summary"><FileText size={22}/><div><strong>{prepared.count} entries ready</strong><p>All lists, dates, ratings and settings included{includeDeleted?'.':'; recently deleted entries excluded.'}</p></div></div><dl><dt>To</dt><dd>{prepared.recipient}</dd><dt>Subject</dt><dd>{prepared.subject}</dd></dl><p className="helper-copy">{shareable?`Tap below, choose Mail, and address it to ${prepared.recipient}. You review and send the email there.`:'This browser cannot share attachments directly. Download the email draft, or attach both files in your email app.'}</p>
 {shareable&&<button className="primary" disabled={busy} onClick={share}><Mail size={17}/>Choose Mail & send</button>}
 <div className="email-downloads"><button className="secondary" disabled={busy} onClick={()=>{download(new File([prepared.eml],prepared.stem+'.eml',{type:'message/rfc822'}));setMessage('Email draft prepared with recipient and both attachments. Open it in a compatible email app; it has not been sent.')}}><Download size={16}/>Download email draft</button><button className="textbutton" onClick={()=>download(files(prepared)[0])}>Download readable notes</button><button className="textbutton" onClick={()=>download(files(prepared)[1])}>Download backup file</button></div>
 <details><summary>Preview the email</summary><pre>{prepared.body}</pre></details></div>}
 {message&&<p role="status" className="helper-copy">{message}</p>}<p className="helper-copy email-privacy"><ShieldCheck size={16}/>Generated on your device. Nothing is emailed automatically. Sending shares the exported notes with your chosen email provider.</p>
 </DialogContent></Dialog>
}
