import {noteText,entryDetails} from './note-features.ts';
import {builtinLists,localDate,type Entry,type List,type Settings} from './model.ts';
export type ArchiveData={format:string;version:number;exportedAt:string;entries:Entry[];lists:List[];settings:Settings};
function base64(value:string){const bytes=new TextEncoder().encode(value);let binary='';for(const b of bytes)binary+=String.fromCharCode(b);return btoa(binary).match(/.{1,76}/g)?.join('\r\n')||''}
export function buildEmailArchive(data:ArchiveData,to:string){
 const recipient=to.trim();if(!/^[^\s@<>;,]+@[^\s@<>;,]+\.[^\s@<>;,]+$/.test(recipient)||recipient.length>254)throw Error('Enter your email address.');
 const allLists=[...new Map([...builtinLists,...data.lists].map(l=>[l.id,l])).values()],names=new Map(allLists.map(l=>[l.id,l.name]));
 const active=data.entries.filter(n=>!n.deletedAt),deleted=data.entries.length-active.length;
 const date=localDate(new Date(data.exportedAt)),subject=`My iopea backup — ${date}`;
 const summary=allLists.map(l=>({name:l.name,count:active.filter(n=>n.listId===l.id).length})).filter(l=>l.count);
 const body=`My iopea backup\n\nCreated: ${data.exportedAt}\n${active.length} notes${deleted?` and ${deleted} recently deleted entries`:''}.\n\n${summary.map(l=>`${l.name}: ${l.count}`).join('\n')}\n\nTwo files are attached:\n• A readable copy of all exported entries.\n• A complete JSON backup for importing into iopea, including lists and settings.\n\nThese files contain my private notes. Keep this email and its attachments somewhere safe.\n`;
 const text=['IOPEA — MY NOTES',`Exported: ${data.exportedAt}`,`Entries: ${data.entries.length}`,'',...data.entries.slice().sort((a,b)=>(names.get(a.listId)||a.listId).localeCompare(names.get(b.listId)||b.listId)).flatMap(n=>[
  '='.repeat(60),`List: ${names.get(n.listId)||n.listId}`,...entryDetails(n),'',noteText(n),'',
 ])].join('\n');
 const json=JSON.stringify(data,null,2),stem=`commonplace-${date}`,boundary=`commonplace-${crypto.randomUUID()}`;
 const encodedSubject=base64(subject).replace(/\r\n/g,'');
 const part=(type:string,value:string,name?:string)=>[`--${boundary}`,`Content-Type: ${type}; charset=UTF-8${name?`; name="${name}"`:''}`,...(name?[`Content-Disposition: attachment; filename="${name}"`]:[]),'Content-Transfer-Encoding: base64','',base64(value)].join('\r\n');
 const eml=[`To: ${recipient}`,`Subject: =?UTF-8?B?${encodedSubject}?=`,`Date: ${new Date(data.exportedAt).toUTCString()}`,'X-Unsent: 1','MIME-Version: 1.0',`Content-Type: multipart/mixed; boundary="${boundary}"`,'',part('text/plain',body),part('text/plain',text,`${stem}-notes.txt`),part('application/json',json,`${stem}-backup.json`),`--${boundary}--`,''].join('\r\n');
 return {recipient,subject,body,text,json,eml,stem,count:data.entries.length,activeCount:active.length,deletedCount:deleted};
}
