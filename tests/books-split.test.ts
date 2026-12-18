import 'fake-indexeddb/auto';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {zipSync,strToU8} from 'fflate';
import {convertBookImport} from '../lib/book-import.ts';
import {builtinLists,freshEntry,defaultSettings} from '../lib/model.ts';
import {bookMatches,noteText,textPatch} from '../lib/note-features.ts';
import {splitNoteText,initialSplitMode,makeSplitEntries} from '../lib/split-note.ts';
import {prepareBulk} from '../lib/bulk-import.ts';
import {prepareBackup,readBackupZip} from '../lib/backup-import.ts';
import {localRequest,getLocalData,exportLocalData,recoveryBackup} from '../lib/local-store.ts';
Object.assign(globalThis,{window:new EventTarget()});
const books={schema_version:'1.0',books:[
 {id:'read',title:'A finished book',author:'Writer',status:'finished',date_started:'2024-04-02',date_finished:'2024-05-01',owned_physical:true,rating:'',notes:'Uncertain edition',source:'history',alternate_titles:'Alternate title',tags:'literature',extra:{keep:'everything'}},
 {id:'reading',title:'A current book',status:'reading_or_unfinished',owned_physical:false},
 {id:'owned',title:'An unread book',status:'owned_unread',owned_physical:true},
 {id:'wish',title:'A wanted book',status:'wishlist',rating:'0'},
]};
const opts={destination:'auto',split:'auto',year:'',existing:[],lists:builtinLists};
test('book conversion maps shelves and status, leaves original timestamps unknown, and keeps every source field',()=>{
 const backup=convertBookImport(books);assert.equal(backup.entries.length,4);const [read,reading,owned,wish]=backup.entries;
 assert.equal(read.creator,'Writer');assert.equal(read.startedDate,'2024-04-02');assert.equal(read.finishedDate,'2024-05-01');assert(read.comments?.includes('Uncertain edition'));assert(read.comments?.includes('Alternate title'));assert.equal(read.ratingSet,false);assert.equal(wish.ratingSet,true);
 assert.equal(read.status,'Read');assert.equal(reading.status,'Reading');assert(bookMatches(owned,'inventory'));assert(bookMatches(wish,'wish'));assert(bookMatches(read,'inventory'));
 for(const [i,n] of backup.entries.entries()){assert.equal(n.createdAt,null);assert.equal(n.updatedAt,null);assert.equal(n.importedAt,null);assert.deepEqual((n as typeof n & {bookImportSource:{record:unknown}}).bookImportSource.record,books.books[i])}
 assert.equal('settings' in backup,false);assert.deepEqual(convertBookImport(books),backup);
 assert.throws(()=>convertBookImport({books:[{title:'Bad date',date_started:'2025-02-30'}]}));assert.throws(()=>convertBookImport({books:[{title:'Bad rating',rating:'11'}]}));
});
test('original book JSON and ZIP import, export and repeat imports preserve the library without duplicates',async()=>{
 const original=prepareBulk(JSON.stringify(books),opts);assert.equal(original.rows.length,4);
 const zipped=readBackupZip(zipSync({'library.json':strToU8(JSON.stringify(books))}));assert.equal(zipped.choices.length,1);assert.equal(prepareBulk(zipped.choices[0].text,opts).rows.length,4);
 await localRequest('import',{entries:original.rows.map(r=>r.entry),preserveBackup:true});const saved=await exportLocalData();const imported=(await getLocalData()).entries;assert.equal(prepareBulk(JSON.stringify(books),{...opts,existing:imported}).rows.filter(r=>r.included).length,0);
 await localRequest('restore-data',{value:{entries:[],lists:[],settings:defaultSettings},confirm:true});const restored=prepareBackup(saved,[],builtinLists);await localRequest('import',{entries:restored.rows.map(r=>r.entry),preserveBackup:true});assert.deepEqual((await exportLocalData()).entries,saved.entries.map(n=>({...n,version:1})));
});
test('splitting supports the supplied example, wrapped bullets, blank lines and punctuation without losing whole words',()=>{
 const text='List sorting by size, followed by manual reordering. Long-press selection and moving/deleting multiple notes.\nStorage estimates and deletion controls deep in Settings.\nSearch results that include shortcuts to matching lists.';
 assert.equal(initialSplitMode({...freshEntry(),...textPatch(text)}),'sentences');assert.equal(splitNoteText(text,'sentences').length,4);assert.equal(splitNoteText(text,'lines').length,3);
 assert.deepEqual(splitNoteText('- First item\n  with a continuation\n- Second item','bullets'),['First item\n  with a continuation','Second item']);
 assert.equal(makeSplitEntries({...freshEntry('books'),status:'Reading'},['A','B'],builtinLists.find(l=>l.id==='books')!,new Date().toISOString())[0].status,'Reading');
 assert.deepEqual(splitNoteText('One\r\n\r\nTwo','paragraphs'),['One','Two']);assert.deepEqual(splitNoteText('Rating 8.5 out of 10. Next item!','sentences'),['Rating 8.5 out of 10.','Next item!']);
});
test('split saves atomically into one list, preserves dates and original, rejects stale writes, and round-trips',async()=>{
 const source=(await localRequest('save',{entry:{...freshEntry(),...textPatch('One\nTwo\nThree'),createdAt:'2024-01-02T12:00:00Z',entryDate:'2023-12-31'}})).entry;
 const before=await getLocalData();for(const patch of [{version:999},{listId:'missing'},{parts:['only one']},{parts:['Fine',' ']}])await assert.rejects(localRequest('split-note',{id:source.id,version:source.version,listId:'facts',parts:['One','Two'],trashOriginal:false,...patch}));assert.equal((await getLocalData()).entries.length,before.entries.length);
 const result=await localRequest('split-note',{id:source.id,version:source.version,listId:'facts',parts:['One','Two'],trashOriginal:false});assert.equal(result.entries.length,2);assert.equal(result.original.deletedAt,null);assert.equal(noteText(result.original),noteText(source));
 for(const n of result.entries){assert.equal(n.listId,'facts');assert.equal(n.createdAt,source.createdAt);assert.equal(n.entryDate,'2023-12-31');assert.equal(n.splitFromId,source.id);assert.notEqual(n.id,source.id)}
 await assert.rejects(localRequest('split-note',{id:source.id,version:source.version,listId:'facts',parts:['One','Two'],trashOriginal:false}));
 const unknown=(await localRequest('save',{entry:{...freshEntry(),...textPatch('A\nB'),createdAt:null,updatedAt:null}})).entry;
 const archived=await localRequest('split-note',{id:unknown.id,version:unknown.version,listId:'facts',parts:['A','B'],trashOriginal:true});assert(archived.original.deletedAt);assert(archived.entries.every((n)=>n.createdAt===null));
 const history=(await getLocalData()).recovery;assert((await recoveryBackup(history[0].id)).entries.some(n=>n.id===unknown.id&&!n.deletedAt));
 const backup=await exportLocalData();const round=prepareBackup(backup,[],builtinLists);assert.deepEqual((round.rows.find(r=>r.entry.id===result.entries[0].id)!.entry as Record<string,unknown>).splitFromId,source.id);
});
