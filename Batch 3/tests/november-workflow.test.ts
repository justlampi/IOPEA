import 'fake-indexeddb/auto';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshEntry,builtinLists,defaultSettings,type Entry} from '../lib/model.ts';
import {agendaOnDay,agendaCarried,sortAgenda,completeAgenda} from '../lib/daily.ts';
import {notesInScope,reviewChanges,reviewDestinations,listAsText} from '../lib/collection-tools.ts';
import {getLocalData,localRequest,exportLocalData,recoveryBackup} from '../lib/local-store.ts';
import {prepareBackup} from '../lib/backup-import.ts';
import {inferList} from '../lib/bulk-import.ts';
Object.assign(globalThis,{window:new EventTarget()});

test('manual inbox review changes only chosen notes and offers top-level destinations',()=>{
 const notes=Array.from({length:8},(_,i)=>({...freshEntry(),title:`Need to call person ${i}`}));
 const lists=[...builtinLists,{id:'uni-test',name:'ADL',folder:'University',kind:'note' as const,icon:'folder',color:'#123456'}];
 const choices=Object.fromEntries(notes.slice(0,3).map(n=>[n.id,'idk']));
 const changes=reviewChanges(notes,choices,false,inferList,lists);
 assert.deepEqual(changes.map(n=>n.id),notes.slice(0,3).map(n=>n.id));assert(changes.every(n=>n.listId==='idk'));
 assert(notes.every(n=>n.listId==='inbox'));assert(!reviewDestinations(lists).some(l=>l.folder));
 assert.equal(reviewChanges(notes,{},true,inferList,lists).length,8);
 assert.equal(reviewChanges(notes,{[notes[0].id]:'inbox'},true,inferList,lists).length,7);
 assert.equal(reviewChanges(notes,{},false,inferList,lists).length,0);
});

test('agenda history includes original and carried days; importance sorts without changing dates',()=>{
 const task={...freshEntry('daily-agenda'),title:'Priority',agendaDate:'2026-10-30',dueDate:'2026-10-30',agendaPriority:'high' as const};
 assert(agendaOnDay(task,'2026-11-05','2026-11-05'));assert(agendaCarried(task,'2026-11-05'));
 assert(agendaOnDay(task,'2026-10-30','2026-11-05'));assert(agendaOnDay(task,'2026-11-01','2026-11-05'));
 assert(!agendaOnDay(task,'2026-10-29','2026-11-05'));assert(!agendaOnDay(task,'2026-11-06','2026-11-05'));
 const done=completeAgenda(task,true,'2026-11-02');assert(agendaOnDay(done,'2026-11-01','2026-11-05'));assert(agendaOnDay(done,'2026-11-02','2026-11-05'));assert(!agendaOnDay(done,'2026-11-03','2026-11-05'));
 const normal={...task,id:'normal',agendaPriority:undefined,agendaDate:'2026-10-29'},low={...task,id:'low',agendaPriority:'low' as const};
 assert.deepEqual(sortAgenda([low,normal,task]).map(n=>n.id),[task.id,'normal','low']);assert.equal(sortAgenda([task,normal],'planned')[0].id,'normal');assert.equal(task.agendaDate,'2026-10-30');
 assert(!agendaOnDay({...task,deletedAt:'2026-11-02T12:00:00Z'},'2026-11-01','2026-11-05'));
});

test('folder clearing is scoped, recoverable and rejects stale confirmations; backups preserve priorities and dates',async()=>{
 await localRequest('initialize-workspace',{});let data=await getLocalData();
 const university=data.lists.filter(l=>l.folder==='University');
 const originals=[{...freshEntry(university[0].id),title:'First',createdAt:'2020-02-03T12:00:00Z'}, {...freshEntry(university[1].id),title:'Second',createdAt:null}, {...freshEntry('idk'),title:'Random'}, {...freshEntry('daily-agenda'),title:'Important',agendaDate:'2026-10-30',agendaPriority:'high'}];
 await localRequest('import',{entries:originals,preserveBackup:true});data=await getLocalData();
 const scope='folder:University',items=notesInScope(data.entries,data.lists,scope).map(n=>({id:n.id,version:n.version}));
 await assert.rejects(localRequest('clear-scope',{scope,items,confirm:false}));
 await assert.rejects(localRequest('clear-scope',{scope,items:items.slice(0,1),confirm:true}));
 assert.equal((await getLocalData()).entries.filter(n=>n.deletedAt).length,0);
 const saved=(await localRequest('save',{entry:{...data.entries.find(n=>n.id===items[0].id)!,content:'Updated elsewhere'}})).entry;
 await assert.rejects(localRequest('clear-scope',{scope,items,confirm:true}));
 const result=await localRequest('clear-scope',{scope,items:items.map(n=>n.id===saved.id?{id:n.id,version:saved.version}:n),confirm:true});assert.equal(result.changed,2);
 data=await getLocalData();assert.equal(data.entries.filter(n=>n.deletedAt).length,2);assert.equal(data.lists.filter(l=>l.folder==='University').length,6);assert.equal(data.entries.find(n=>n.id===originals[0].id)?.createdAt,originals[0].createdAt);assert.equal(data.entries.find(n=>n.id===originals[1].id)?.createdAt,null);
 assert.equal(data.entries.find(n=>n.listId==='idk')?.deletedAt,null);
 const snapshot=data.recovery.find(r=>r.reason==='clear-scope')!;assert((await recoveryBackup(snapshot.id)).entries.every((n:Entry)=>!n.deletedAt));
 const backup=await exportLocalData();await localRequest('restore-data',{value:{entries:[],lists:[],settings:defaultSettings},confirm:true});const staged=prepareBackup(backup,[],builtinLists);await localRequest('import',{entries:staged.rows.map(r=>r.entry),lists:staged.lists,preserveBackup:true});data=await getLocalData();assert.equal(data.entries.find(n=>n.listId==='daily-agenda')?.agendaPriority,'high');assert.equal(data.entries.find(n=>n.listId==='daily-agenda')?.agendaDate,'2026-10-30');assert.equal(data.entries.find(n=>n.id===originals[1].id)?.createdAt,null);
 const deleted=data.entries.filter(n=>n.deletedAt);await localRequest('bulk',{operation:'restore',items:deleted.map(n=>({id:n.id,version:n.version}))});assert.equal((await getLocalData()).entries.filter(n=>n.deletedAt).length,0);
});

test('plain text list export preserves internal paragraphs and excludes other lists and deleted notes',()=>{
 const notes=[{...freshEntry('idk'),title:'One',rawText:'This\n\nBut this still belongs'}, {...freshEntry('idk'),title:'Two',rawText:'This is another note'}, {...freshEntry('inbox'),title:'Outside'}, {...freshEntry('idk'),title:'Deleted',deletedAt:'2026-11-05T12:00:00Z'}];
 assert.equal(listAsText(notes,'idk'),'This\n\nBut this still belongs\n\n\nThis is another note');assert.equal(listAsText(notes,'facts'),'');
});
