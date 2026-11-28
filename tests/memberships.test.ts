import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {freshEntry,builtinLists} from '../lib/model.ts';
import {memberships,finishedIn,setFinished,removeMembership} from '../lib/memberships.ts';
import {moveToList} from '../lib/organization.ts';
import {agendaOnDay,completeAgenda} from '../lib/daily.ts';
import {getLocalData,localRequest,exportLocalData} from '../lib/local-store.ts';
import {prepareBackup} from '../lib/backup-import.ts';
Object.assign(globalThis,{window:new EventTarget()});

test('completion is local to a membership and agenda completion finishes the shared note',()=>{
 const note={...freshEntry('philosophy'),title:'Read again',alsoIn:['app']};
 const partly=setFinished(note,'philosophy',true,'2026-11-25T09:00:00Z');
 assert(finishedIn(partly,'philosophy'));assert(!finishedIn(partly,'app'));
 const agenda=moveToList(partly,builtinLists.find(l=>l.id==='daily-agenda')!);
 assert.deepEqual(memberships(agenda),['daily-agenda','app','philosophy']);
 assert(agendaOnDay(agenda,agenda.agendaDate!,agenda.agendaDate!));
 const finished=completeAgenda(agenda,true,agenda.agendaDate!);
 assert(memberships(finished).every(id=>finishedIn(finished,id)));
 const reopened=setFinished(finished,'app',false);
 assert(!finishedIn(reopened,'app'));assert(finishedIn(reopened,'philosophy'));
});
test('removing one membership preserves note identity, dates and archive history through backup',async()=>{
 const n={...freshEntry('app'),alsoIn:['philosophy'],title:'Shared writing'};
 const saved=(await localRequest('save',{entry:n})).entry;
 await localRequest('bulk',{operation:'delete',items:[{id:n.id,version:saved.version,removeFrom:'app'}]});
 const archived=(await getLocalData()).entries.find(e=>e.id===n.id)!;
 assert.deepEqual(memberships(archived),['philosophy']);assert(!archived.deletedAt);
 assert(archived.removedFrom?.app);assert.equal(archived.createdAt,n.createdAt);
 const staged=prepareBackup(await exportLocalData(),[],builtinLists);
 assert.deepEqual(staged.rows.find(row=>row.entry.id===n.id)?.entry.removedFrom,archived.removedFrom);
 assert(removeMembership(archived,'philosophy','2026-11-25T10:00:00Z').deletedAt);
});

test('bulk completion keeps notes out of trash and respects the selected list and habit day',async()=>{
 const shared=(await localRequest('save',{entry:{...freshEntry('philosophy'),title:'Shared idea',alsoIn:['app']}})).entry;
 const habit=(await localRequest('save',{entry:{...freshEntry('daily-habits'),title:'Practice'}})).entry;
 const {entries}=await localRequest('bulk',{operation:'complete',day:'2026-11-25',items:[
  {id:shared.id,version:shared.version,listId:'app'},
  {id:habit.id,version:habit.version,listId:'daily-habits'}
 ]});
 assert(finishedIn(entries[0],'app'));assert(!finishedIn(entries[0],'philosophy'));assert.equal(entries[0].deletedAt,null);
 assert.deepEqual(entries[1].completionDates,['2026-11-25']);assert.equal(entries[1].deletedAt,null);
});
