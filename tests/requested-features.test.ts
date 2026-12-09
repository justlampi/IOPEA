import 'fake-indexeddb/auto';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {builtinLists,freshEntry} from '../lib/model.ts';
import {habitStreaks} from '../lib/note-features.ts';
import {moveToList} from '../lib/organization.ts';
import {entrySchema,settingsSchema} from '../lib/validation.ts';
import {listColorsForTheme,suggestedListColors} from '../lib/colorways.ts';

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

test('Tillmann list colors avoid automatic repeats and preserve chosen overrides',()=>{
 const customLists=['study','work','ideas'].map(id=>({...builtinLists[0],id,color:'#B49AFF'}));
 const customColor=suggestedListColors('tillman-dark')[0].toLowerCase();
 const overrides={study:customColor};
 const colors=listColorsForTheme([...builtinLists,...customLists],'tillman-dark',overrides);
 assert.equal(colors.get('study'),customColor);
 assert.equal(new Set([...colors.values()].map(color=>color.toLowerCase())).size,colors.size);
 assert.notEqual(colors.get('diary'),colors.get('philosophy'));
 assert.equal(colors.get('books'),listColorsForTheme(builtinLists,'tillman-dark').get('books'));
 const manyLists=Array.from({length:60},(_,index)=>({...customLists[0],id:`extra-${index}`}));
 const expanded=listColorsForTheme([...builtinLists,...manyLists],'tillman-dark');
 assert.equal(new Set([...expanded.values()].map(color=>color.toLowerCase())).size,expanded.size);
});
