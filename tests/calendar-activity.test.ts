import {test} from 'node:test';
import assert from 'node:assert/strict';
import {activityCounts,calendarActivity,monthDays} from '../lib/calendar-activity.ts';
import {freshEntry} from '../lib/model.ts';

test('calendar activity keeps distinct actions on their recorded days',()=>{
 const days=monthDays(new Date(2028,1,1));
 assert.equal(days.length,29);
 assert.equal(days.at(-1),'2028-02-29');
 const note={...freshEntry('books'),createdAt:'2028-02-02T12:00:00',deletedAt:'2028-02-04T12:00:00'};
 const imported={...freshEntry(),createdAt:null,importedAt:'2028-02-02T12:00:00',completed:true};
 const events=calendarActivity([note,imported],days);
 assert.deepEqual(activityCounts(events.get('2028-02-02')!),{written:1,imported:1,completed:0,deleted:0});
 assert.equal(events.get('2028-02-04')?.[0].kind,'deleted');
 assert.equal(events.get('2028-02-01')?.length,0);
});

test('activity counts habit check-ins and deduplicates shared and backdated completions',()=>{
 const days=monthDays(new Date(2028,0,1));
 const timestamp='2028-01-08T12:00:00';
 const habits={...freshEntry('daily-habits'),createdAt:null,completionDates:['2028-01-03','2028-01-04','2028-01-04']};
 const agenda={...freshEntry('daily-agenda'),createdAt:null,agendaCompletedDate:'2028-01-04',completedIn:{'daily-agenda':timestamp,'short-term':timestamp}};
 const shared={...freshEntry(),createdAt:null,completedIn:{inbox:timestamp,diary:timestamp}};
 const events=calendarActivity([habits,agenda,shared],days);
 assert.equal(activityCounts(events.get('2028-01-03')!).completed,1);
 assert.equal(activityCounts(events.get('2028-01-04')!).completed,2);
 assert.equal(activityCounts(events.get('2028-01-08')!).completed,1);
});
