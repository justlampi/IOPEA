import 'fake-indexeddb/auto';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {builtinLists,freshEntry} from '../lib/model.ts';
import {habitStreaks} from '../lib/note-features.ts';
import {moveToList} from '../lib/organization.ts';
import {entrySchema,settingsSchema} from '../lib/validation.ts';

test('habit streaks expose current, longest and total runs',()=>{
 const habit={...freshEntry('daily-habits'),completionDates:['2026-12-01','2026-12-02','2026-12-05','2026-12-06','2026-12-07']};
 assert.deepEqual(habitStreaks(habit,'2026-12-08'),{current:3,longest:3,total:5});
});

test('moving an inbox note to Daily Agenda removes Inbox membership',()=>{
 const agenda=builtinLists.find(list=>list.id==='daily-agenda')!;
 const moved=moveToList(freshEntry('inbox'),agenda);
 assert.equal(moved.listId,'daily-agenda');
 assert(!moved.alsoIn?.includes('inbox'));
});

test('new philosophy metadata and appearance settings validate',()=>{
 const checked=entrySchema.parse({...freshEntry('philosophy'),title:'Write about courage',reflectionCheckedAt:'2026-12-09T12:00:00.000Z'});
 assert.equal(checked.reflectionCheckedAt,'2026-12-09T12:00:00.000Z');
 const settings=settingsSchema.parse({theme:'tillman-ocean',font:'system',textSize:'18',autoSort:true,previews:true,density:'comfortable',weekStart:'monday',scanLanguage:'eng',backupEmail:'',listCardFill:true,glassStrength:80,glassTint:'#aabbcc'});
 assert.equal(settings.theme,'tillman-ocean');
});
