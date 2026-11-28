import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildEmailArchive} from '../lib/email-backup.ts';
import {freshEntry,defaultSettings} from '../lib/model.ts';
import {settingsSchema} from '../lib/validation.ts';
test('email draft preserves complete UTF-8 notes and attaches a restorable backup',()=>{
 const data={format:'commonplace',version:2,exportedAt:'2026-10-04T10:00:00Z',entries:[{...freshEntry('albums'),title:'Ocean 🌊',content:'Äpfel & music.\nA second line.\n'+('long text '.repeat(10000)),creator:'Artist',rating:8.65,sourceDate:'3.10.26'},{...freshEntry('diary'),title:'Deleted diary',content:'Still recoverable',deletedAt:'2026-10-04T09:00:00Z'}],lists:[],settings:defaultSettings};
 const built=buildEmailArchive(data,'me@example.com');assert.equal(built.count,2);assert.equal(built.deletedCount,1);assert(built.text.includes('Rating: 8.65/10'));assert(built.text.includes(data.entries[0].content));assert(built.text.includes('RECENTLY DELETED'));
 const boundary=built.eml.match(/boundary="([^"]+)"/)![1];const parts=built.eml.split('--'+boundary).slice(1,-1);
 assert.equal(parts.length,3);
 const decoded=parts.map(part=>Buffer.from(part.split('\r\n\r\n')[1].trim(),'base64').toString('utf8'));
 assert.equal(decoded[0],built.body);assert.equal(decoded[1],built.text);assert.deepEqual(JSON.parse(decoded[2]),data);assert(built.eml.includes('To: me@example.com\r\n'));assert(built.eml.includes('X-Unsent: 1'));assert(built.eml.includes('commonplace-2026-10-04-backup.json'));
 for(const email of ['','bad','a@example.com\r\nBcc: other@example.com','a@example.com,b@example.com'])assert.throws(()=>buildEmailArchive(data,email));
 assert.equal(settingsSchema.parse(defaultSettings).backupEmail,'');assert.throws(()=>settingsSchema.parse({...defaultSettings,backupEmail:'not-an-email'}));
});

test('readable and JSON exports retain single-field text and collection details',()=>{
 const entry={...freshEntry('books'),rawText:'  A book\n\nMy exact notes  ',title:'A book',content:'My exact notes',bookShelf:'inventory' as const,startedDate:'2026-10-20',comments:'A note about the ending',vibeMood:0,vibeEnergy:90,completionDates:['2026-10-24']};
 const built=buildEmailArchive({format:'commonplace',version:2,exportedAt:'2026-10-24T10:00:00Z',entries:[entry],lists:[],settings:defaultSettings},'test@example.com');
 assert(built.text.includes(entry.rawText));assert(built.text.includes('Started reading: 2026-10-20'));assert(built.text.includes('Daily check-ins: 2026-10-24'));assert(built.text.includes('Mood: 0/100'));assert(built.text.includes('A note about the ending'));assert.deepEqual(JSON.parse(built.json).entries,[entry]);
});
