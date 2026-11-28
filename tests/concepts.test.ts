import {test} from 'node:test';
import assert from 'node:assert/strict';
import {concepts} from '../lib/concepts.ts';
import {markedList} from '../lib/markers.ts';
import {searchNotes,textPatch} from '../lib/note-features.ts';
import {freshEntry,builtinLists} from '../lib/model.ts';
test('concepts group exact tags across lists and ignore email addresses',()=>{
 const notes=['@Geschenke @geschenke','Keep (@geschenke).','@geschenkewelt','mail@geschenke.de'].map((text,i)=>({...freshEntry(i?'diary':'inbox'),...textPatch(text)}));
 assert.deepEqual(concepts('@München @MÜNCHEN'),['@münchen']);
 assert.deepEqual(searchNotes(notes,'@GESCHENKE',builtinLists).map(n=>n.id),notes.slice(0,2).map(n=>n.id));
});
test('Lena marker accepts a space before the colon only at the start',()=>{
 for(const text of ['lena: buy flowers','  Lena : buy flowers'])assert.equal(markedList(text,builtinLists),'tell-lena');
 assert.equal(markedList('Ask Lena : buy flowers',builtinLists),undefined);
});
