import 'fake-indexeddb/auto';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshEntry,defaultSettings,builtinLists} from '../lib/model.ts';
import {completeAgenda,agendaDay,agendaOnDay} from '../lib/daily.ts';
import {toggleHabit,isDoneToday} from '../lib/note-features.ts';
import {localRequest,getLocalData,exportLocalData} from '../lib/local-store.ts';
import {prepareBackup} from '../lib/backup-import.ts';
Object.assign(globalThis,{window:new EventTarget()});
test('backfilling and correcting a past habit changes only that date, and survives a backup round trip',async()=>{
 let habit=(await localRequest('save',{entry:{...freshEntry('daily-habits'),title:'Read',completionDates:['2026-11-04','2026-11-06']}})).entry;
 const created=habit.createdAt;
 habit=(await localRequest('save',{entry:toggleHabit(habit,'2026-11-05',true)})).entry;
 assert.deepEqual(habit.completionDates,['2026-11-04','2026-11-05','2026-11-06']);assert(isDoneToday(habit,'2026-11-05'));
 habit=(await localRequest('save',{entry:toggleHabit(habit,'2026-11-05',false)})).entry;
 assert.deepEqual(habit.completionDates,['2026-11-04','2026-11-06']);assert(!isDoneToday(habit,'2026-11-05'));assert(isDoneToday(habit,'2026-11-06'));
 const backup=await exportLocalData();await localRequest('restore-data',{confirm:true,value:{entries:[],lists:[],settings:defaultSettings}});const staged=prepareBackup(backup,[],builtinLists);await localRequest('import',{entries:staged.rows.map(r=>r.entry),lists:staged.lists,preserveBackup:true});
 const restored=(await getLocalData()).entries.find(n=>n.id===habit.id)!;assert.deepEqual(restored.completionDates,['2026-11-04','2026-11-06']);assert.equal(restored.createdAt,created);
});
test('past agenda completion records the selected date; undo carries forward, including undated tasks',()=>{
 const task={...freshEntry('daily-agenda'),title:'Finish exercise',agendaDate:'2026-11-04',dueDate:'2026-11-04'};
 const done=completeAgenda(task,true,'2026-11-05');assert.equal(done.agendaCompletedDate,'2026-11-05');assert(agendaOnDay(done,'2026-11-05','2026-11-06'));assert(!agendaOnDay(done,'2026-11-06','2026-11-06'));assert.equal(done.agendaDate,task.agendaDate);assert.equal(done.createdAt,task.createdAt);
 const undone=completeAgenda(done,false,'2026-11-05');assert.equal(undone.agendaCompletedDate,'');assert.equal(agendaDay(undone,'2026-11-06'),'2026-11-06');
 const undated=completeAgenda({...task,agendaDate:'',dueDate:''},true,'2026-11-05');assert(agendaOnDay(undated,'2026-11-05','2026-11-06'));assert(!agendaOnDay(undated,'2026-11-04','2026-11-06'));
});
