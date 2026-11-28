import {test} from 'node:test';
import assert from 'node:assert/strict';
import {journalDate} from '../lib/journal-date.ts';
import {prepareBulk} from '../lib/bulk-import.ts';
import {builtinLists} from '../lib/model.ts';
import {prepareBackup} from '../lib/backup-import.ts';
test('journal labels preserve night ranges, missing years and uncertain punctuation',()=>{
 assert.equal(journalDate('23.5./24.5.26 i dreamt','',true).entryDate,'2026-05-24');
 assert.equal(journalDate('Night 11/12.12.25 dream','',true).entryDate,'2025-12-12');
 assert.equal(journalDate('31.12/1.1.26 dream','',true).nightStartedDate,'2025-12-31');
 assert.equal(journalDate('8.5/9.5: dream','2026',true).entryDate,'2026-05-09');
 for(const label of ['8.5/9.5: dream','20.1/21.2: dream','31.2.26 diary','15/12.16/12 dream'])assert.equal(journalDate(label,'',true).entryDate,'');
 assert.equal(journalDate('28.6.26 yesterday','').entryDate,'2026-06-28');
});
test('dated journal paragraphs stay together and round trip without invented timestamps',()=>{
 const text='23.5./24.5.26 first dream\n\nMore of the same dream.\n24.5/25.5.26 next dream';
 const result=prepareBulk(text,{destination:'dream-journal',split:'auto',year:'',existing:[],lists:builtinLists});
 assert.equal(result.rows.length,2);assert(result.rows[0].entry.content.includes('More of the same'));
 const entries=result.rows.map(r=>r.entry);const restored=prepareBackup({format:'commonplace',version:2,entries,lists:[]},[],builtinLists);
 assert.deepEqual(restored.rows.map(r=>r.entry.sourceDate),entries.map(e=>e.sourceDate));
 for(const n of restored.rows){assert.equal(n.entry.createdAt,null);assert.equal(n.entry.updatedAt,null)}
});
