import {test} from 'node:test';
import assert from 'node:assert/strict';
import {builtinLists,defaultSettings,freshEntry,localDate} from '../lib/model.ts';
import {dayPlan,finishTask,toggleToday} from '../lib/today.ts';
import {calendarDays} from '../lib/calendar-index.ts';
import {finishedIn} from '../lib/memberships.ts';
import {settingsSchema} from '../lib/validation.ts';
import {listColorsForTheme} from '../lib/colorways.ts';

const today='2026-12-25';

test('Today orders overdue, due, priority and undated tasks and leaves future or closed work alone',()=>{
 const overdue={...freshEntry('daily-agenda'),agendaDate:'2026-12-23'};
 const due={...freshEntry('long-term'),dueDate:today};
 const urgent={...freshEntry('short-term'),taskPriority:'high' as const};
 const normal=freshEntry('short-term');
 const items=[normal,urgent,due,overdue,{...urgent,id:'later',dueDate:'2026-12-29'},
  {...normal,id:'removed',deletedAt:new Date().toISOString()},
  {...due,id:'done',completed:true},freshEntry('long-term')];
 const {tasks}=dayPlan(items,builtinLists,today);
 assert.deepEqual(tasks.map(t=>t.note),[overdue,due,urgent,normal]);
 assert.equal(finishTask(tasks[0],today).agendaCompletedDate,today);
 assert.equal(overdue.completed,false);
});

test('Today treats a cross-filed agenda task as one item and respects list completion elsewhere',()=>{
 const task={...freshEntry('short-term'),alsoIn:['daily-agenda'],agendaDate:today};
 const another={...freshEntry('inbox'),alsoIn:['short-term'],dueDate:today};
 const plan=dayPlan([task],builtinLists,today);
 assert.equal(plan.tasks.length,1);
 const done=finishTask(plan.tasks[0],today);
 assert(done.completed&&finishedIn(done,'daily-agenda'));
 const [second]=dayPlan([another,done],builtinLists,today).tasks;
 const saved=finishTask(second,today);
 assert(finishedIn(saved,'short-term')&&!finishedIn(saved,'inbox'));
 assert.deepEqual(dayPlan([saved],builtinLists,today).tasks,[]);
});

test('Habit toggles preserve other dates and completed reflections stay out of the rotation',()=>{
 const habit={...freshEntry('daily-habits'),completionDates:['2026-12-10']};
 const prompt=freshEntry('philosophy');
 const plan=dayPlan([habit,{...habit,id:'hidden',habitHidden:true},prompt,
  {...prompt,id:'written',reflectionCheckedAt:new Date().toISOString()}],builtinLists,today);
 assert.deepEqual(plan.prompts,[prompt]);
 assert.deepEqual(plan.habits,[habit]);
 assert.deepEqual(toggleToday(habit,today).completionDates,['2026-12-10',today]);
 assert.deepEqual(toggleToday(toggleToday(habit,today),today),habit);
 assert.equal(plan.tasks.length,0);
});

test('Calendar ranges cover whole weeks, including leap day and month boundaries',()=>{
 const feb=calendarDays('2024-02-29','monday').map(d=>localDate(d));
 assert.equal(feb[0],'2024-01-29');
 assert.equal(feb.at(-1),'2024-03-03');
 assert(feb.includes('2024-02-29'));
 assert.equal(calendarDays('2026-02-14','sunday').length,28);
 assert.equal(calendarDays('2026-08-01','monday').length,42);
 const week=calendarDays('2026-01-01','sunday',true);
 assert.equal(week.length,7);
 assert.equal(localDate(week[0]),'2025-12-28');
 assert.equal(localDate(week[6]),'2026-01-03');
});

test('Clean 3.8 can restore Tillmann variants with the original keys and custom colors',()=>{
 for(const theme of ['tillman','tillman-dark','tillman-forest','tillman-sunset','tillman-ocean']){
  const settings=settingsSchema.parse({...defaultSettings,clean38:true,cleanPalette:'Tillmann',theme,listColors:{diary:'#123456'}});
  const colors=listColorsForTheme(builtinLists,settings.theme,settings.listColors);
  assert.equal(colors.get('diary'),'#123456');
  assert.equal(new Set(colors.values()).size,builtinLists.length);
 }
});
