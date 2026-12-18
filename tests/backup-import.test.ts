import 'fake-indexeddb/auto';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {zipSync,strToU8} from 'fflate';
import {readBackupZip,prepareBackup} from '../lib/backup-import.ts';
import {prepareBulk} from '../lib/bulk-import.ts';
import {builtinLists,defaultSettings,freshEntry,type List} from '../lib/model.ts';
import {localRequest,getLocalData,exportLocalData} from '../lib/local-store.ts';
Object.assign(globalThis,{window:new EventTarget()});
const legacy={...freshEntry('albums'),id:'older-album',title:'An old record',content:'Original review 🌊\n\nAll the details.',createdAt:'2025-01-02T10:00:00Z',updatedAt:'2025-02-03T11:12:00Z',importedAt:null,finishedDate:'2025-02-02',rating:8.65,creator:'Sample musician',deletedAt:'2025-03-01T12:00:00Z',version:7,extraLegacyField:{tags:['quiet','bright']}};
const backup={format:'commonplace',version:1,entries:[legacy],lists:[],settings:{...defaultSettings,theme:'night',legacyPreference:'keep this'}};
test('ZIP finds nested backups and ignores readable copies and app code',()=>{
 for(const level of [0,6] as const){const bytes=zipSync({'old/notes.json':strToU8(JSON.stringify(backup)),'notes.txt':strToU8('Readable duplicate'),'index.html':strToU8('<h1>Old app</h1>')},{level});const result=readBackupZip(bytes);assert.equal(result.choices.length,1);assert.equal(result.choices[0].count,1);assert.equal(result.documents.length,0);assert.deepEqual(JSON.parse(result.choices[0].text),backup)}
 assert.throws(()=>readBackupZip(zipSync({'index.html':strToU8('app'),'README.md':strToU8('not a note')})),/contains the app, but no notes backup/);
 assert.throws(()=>readBackupZip(strToU8('not a zip')),/could not be read/);
 assert.throws(()=>readBackupZip(zipSync({'backup.json':strToU8('{broken')})),/not valid JSON/);
 const many=readBackupZip(zipSync({'first.json':strToU8(JSON.stringify(backup)),'second.json':strToU8(JSON.stringify(backup))}));assert.equal(many.choices.length,2);
 const text=readBackupZip(zipSync({'diary.md':strToU8('Diary:\nAn entry')}));assert.equal(text.documents.length,1);
 assert.throws(()=>readBackupZip(zipSync({'huge.txt':new Uint8Array(12_000_001)})),/too large/);
});
test('older JSON and ZIP backups keep dates, deleted state, extra fields and preferences through storage and export',async()=>{
 const result=prepareBulk(JSON.stringify(backup),{destination:'auto',split:'auto',year:'',existing:[],lists:builtinLists});
 assert.equal(result.preserveBackup,true);assert.equal(result.rows[0].entry.updatedAt,legacy.updatedAt);
 await localRequest('import',{entries:result.rows.map(r=>r.entry),lists:result.lists,settings:result.settings,preserveBackup:true});
 const saved=await exportLocalData(),n=saved.entries.find(n=>n.id===legacy.id)!;
 const {version:oldVersion,...old}=legacy;const {version:internalVersion,...restored}=n;
 for(const [key,value] of Object.entries(old))assert.deepEqual((restored as Record<string,unknown>)[key],value);assert.equal(saved.settings.theme,'night');assert.equal((saved.settings as Record<string,unknown>).legacyPreference,'keep this');
 const repeated=prepareBackup(backup,(await getLocalData()).entries,builtinLists);assert.equal(repeated.rows[0].included,false);
 const changed=prepareBackup({...backup,entries:[{...legacy,content:'Another original version'}]},saved.entries,builtinLists);
 assert.notEqual(changed.rows[0].entry.id,legacy.id);assert.match(changed.rows[0].reason,/separate note/);
 await localRequest('import',{entries:changed.rows.map(r=>r.entry),preserveBackup:true});assert.equal((await getLocalData()).entries.length,2);
 const identicalTextDifferentDate=prepareBackup({...backup,entries:[{...legacy,id:'another-day',createdAt:'2025-01-03T10:00:00Z'}]},(await getLocalData()).entries,builtinLists);
 assert.equal(identicalTextDifferentDate.rows[0].included,true);
});
test('conflicting custom lists are copied with links, colors and note destinations preserved',async()=>{
 const a:List={id:'bookshelf-test',name:'My reading',kind:'book',icon:'book',color:'#112233',linkedListIds:['wish-test'],defaultStatus:'Read'},b:List={id:'wish-test',name:'Wish list',kind:'book',icon:'book',color:'#445566',linkedListIds:['bookshelf-test'],defaultStatus:'Want to read'};
 const current={...a,name:'My current reading',linkedListIds:[]};
 await localRequest('list',{list:current});
 const value={entries:[{...freshEntry(a.id),title:'Old reading note'}],lists:[a,b],settings:{...defaultSettings,listOrder:[a.id,b.id],listColors:{[a.id]:'#abcdef'}}};
 const parsed=prepareBackup(value,[],[...builtinLists,current]);const moved=parsed.rows[0].entry.listId;
 assert.notEqual(moved,a.id);assert.equal(parsed.lists[1].linkedListIds?.[0],moved);assert.equal(parsed.settings?.listOrder?.[0],moved);assert.equal(parsed.settings?.listColors?.[moved],'#abcdef');
 await localRequest('import',{entries:parsed.rows.map(r=>r.entry),lists:parsed.lists,preserveBackup:true});
 const state=await getLocalData();assert.equal(state.lists.find(l=>l.id===a.id)?.name,current.name);assert.equal(state.lists.find(l=>l.id===moved)?.name,a.name);
 assert.equal(prepareBackup(value,state.entries,state.lists).rows[0].included,false);
 await assert.rejects(localRequest('import',{entries:[{...freshEntry('missing-list'),title:'Invalid destination'}],preserveBackup:true}));
 assert.equal((await getLocalData()).entries.length,state.entries.length);
});

test('current version backups round-trip newer book, vibe and habit fields',async()=>{
 const n={...freshEntry('books'),id:'new-schema-backup',title:'A saved book',rating:0,ratingSet:true,content:'Body',rawText:'A saved book\n\nBody  ',bookShelf:'inventory',startedDate:'2026-01-02',comments:'Keep all comments',vibeMood:0,vibeEnergy:100,completionDates:['2026-01-02'],pinned:true};
 const parsed=prepareBackup({format:'commonplace',version:2,entries:[n]},[],builtinLists);
 await localRequest('import',{entries:parsed.rows.map(r=>r.entry),preserveBackup:true});
 const saved=(await exportLocalData()).entries.find(e=>e.id===n.id)!;
 for(const [key,value] of Object.entries(n))if(key!=='version')assert.deepEqual((saved as Record<string,unknown>)[key],value);
});
