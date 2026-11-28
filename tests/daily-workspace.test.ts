import 'fake-indexeddb/auto';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshEntry,builtinLists,defaultSettings} from '../lib/model.ts';
import {agendaDay,completeAgenda,writtenDay,importedDay} from '../lib/daily.ts';
import {bookMatches,searchNotes} from '../lib/note-features.ts';
import {getLocalData,localRequest,exportLocalData,recoveryBackup} from '../lib/local-store.ts';
import {moveToList,listDefaults} from '../lib/organization.ts';
import {prepareBackup} from '../lib/backup-import.ts';
Object.assign(globalThis,{window:new EventTarget()});
test('agenda carries across skipped days and year boundaries without altering planned dates, stops on completion and can reopen',()=>{
 const n={...freshEntry('daily-agenda'),title:'Finish essay',agendaDate:'2026-12-30',dueDate:'2026-12-30'};
 assert.equal(agendaDay(n,'2027-01-03'),'2027-01-03');assert.equal(n.agendaDate,'2026-12-30');assert.equal(agendaDay({...n,agendaDate:'2027-02-01'},'2027-01-03'),'2027-02-01');
 assert.equal(agendaDay({...n,agendaDate:'',dueDate:''},'2027-01-03'),'');assert.equal(agendaDay(completeAgenda({...n,agendaDate:'',dueDate:''},true,'2027-01-03'),'2027-01-04'),'2027-01-03');
 const agendaList=builtinLists.find(l=>l.id==='daily-agenda')!;assert(moveToList(freshEntry(),agendaList).agendaDate);assert(listDefaults(agendaList).agendaDate);
 const done=completeAgenda(n,true,'2027-01-03');assert.equal(agendaDay(done,'2027-01-04'),'2027-01-03');assert.equal(agendaDay(completeAgenda(done,false),'2027-01-05'),'2027-01-05');
});
test('written day includes deleted notes by creation, never replaces an unknown date with import date',()=>{
 const n={...freshEntry(),title:'History',createdAt:'2026-10-23T12:00:00Z',deletedAt:'2026-10-24T12:00:00Z'};assert.equal(writtenDay(n),'2026-10-23');assert.equal(writtenDay({...n,createdAt:null,importedAt:'2026-10-25T12:00:00Z'}),'');assert.equal(importedDay({...n,importedAt:'2026-10-25T12:00:00Z'}),'2026-10-25');
});
test('folders, atomic multi-move, removal with notes retained, book filters and history survive backup',async()=>{
 await localRequest('initialize-workspace',{});await localRequest('initialize-workspace',{});let data=await getLocalData();assert.equal(data.lists.filter(l=>l.folder==='University').length,6);assert.equal(data.lists.filter(l=>l.folder==='Work').length,1);
 const university=data.lists.find(l=>l.folder==='University'&&l.name==='ADL')!;
 const notes=[{...freshEntry(university.id),title:'Learning topic'}, {...freshEntry('books'),title:'An owned book',creator:'Writer',bookShelf:'inventory',status:'Reading',startedDate:'2026-10-10'}, {...freshEntry('books'),title:'A wish',bookShelf:'wish',status:'Want to read'}, {...freshEntry('books'),title:'Read book',status:'Read',finishedDate:'2026-10-20'}];
 await localRequest('import',{entries:notes,preserveBackup:true});data=await getLocalData();assert.equal(searchNotes(data.entries,'University',data.lists).length,1);assert.equal(bookMatches(data.entries.find(n=>n.title==='An owned book')!,'inventory'),true);assert.equal(data.entries.filter(n=>bookMatches(n,'read')).length,1);assert.equal(data.entries.filter(n=>bookMatches(n,'wish')).length,1);
 const move=data.entries.filter(n=>n.listId==='books').slice(0,2),list={id:'new-group',name:'Seminar books',kind:'book',icon:'book',color:'#123456',folder:'University'};
 await assert.rejects(localRequest('bulk',{operation:'move',newList:list,items:[{id:move[0].id,version:999}]}));assert(!(await getLocalData()).lists.some(l=>l.id===list.id));
 await localRequest('bulk',{operation:'move',newList:list,items:move.map(n=>({id:n.id,version:n.version}))});data=await getLocalData();assert.equal(data.entries.filter(n=>n.listId===list.id).length,2);
 await localRequest('remove-list',{id:university.id,confirm:true});data=await getLocalData();assert.equal(data.entries.find(n=>n.title==='Learning topic')?.listId,'inbox');await localRequest('initialize-workspace',{});assert(!(await getLocalData()).lists.some(l=>l.id===university.id));
 const agenda={...freshEntry('daily-agenda'),title:'Daily task',agendaDate:'2026-10-24',agendaCompletedDate:'2026-10-25',completed:true};await localRequest('import',{entries:[agenda],preserveBackup:true});
 const backup=await exportLocalData();await localRequest('restore-data',{value:{entries:[],lists:[],settings:defaultSettings},confirm:true});const restored=prepareBackup(backup,[],builtinLists);await localRequest('import',{entries:restored.rows.map(r=>r.entry),lists:restored.lists,settings:restored.settings,preserveBackup:true});data=await getLocalData();assert.equal(data.lists.find(l=>l.id===list.id)?.folder,'University');assert.equal(data.entries.find(n=>n.id===agenda.id)?.agendaCompletedDate,'2026-10-25');assert.equal(data.settings.workspaceInitialized,true);
});
test('250-note storage stress test keeps recovery bounded and requires explicit irreversible deletion',async()=>{
 const notes=Array.from({length:250},(_,i)=>({...freshEntry(),id:'load-'+i,title:'Load '+i,content:'A sample paragraph. '.repeat(100)}));await localRequest('import',{entries:notes,preserveBackup:true});let note=(await getLocalData()).entries.find(n=>n.id==='load-0')!;
 const start=performance.now();for(let i=0;i<24;i++)note=(await localRequest('save',{entry:{...note,content:note.content+'!'}})).entry;
 const data=await getLocalData();assert(data.entries.length>=250);assert.equal(data.recovery.length,20);assert((await recoveryBackup(data.recovery[0].id)).entries.length>=250);console.log(`250-note database: 24 saves + metadata read in ${Math.round(performance.now()-start)} ms`);
 await assert.rejects(localRequest('erase-notes',{confirm:'yes'}));assert.equal((await getLocalData()).entries.length,data.entries.length);await localRequest('erase-notes',{confirm:'DELETE ALL NOTES'});const cleared=await getLocalData();assert.equal(cleared.entries.length,0);assert.equal(cleared.recovery.length,0);assert.equal(cleared.lists.length,data.lists.length);
});
