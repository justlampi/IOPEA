import 'fake-indexeddb/auto';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshEntry,builtinLists,type List} from '../lib/model.ts';
import {listLayout,relatedLists,taskGroups,dateShortcuts} from '../lib/organization.ts';
import {localRequest,getLocalData,exportLocalData} from '../lib/local-store.ts';
import {prepareBulk} from '../lib/bulk-import.ts';
Object.assign(globalThis,{window:new EventTarget()});
test('date groups partition tasks across month/year boundaries and honor week starts',()=>{
 const now=new Date(2026,11,29,12),dates=['2026-12-28','2026-12-29','2026-12-30','2027-01-02','2027-01-06','2027-01-20','2027-02-01',''];
 const notes=dates.map((dueDate,i)=>({...freshEntry('short-term'),title:'Task '+i,dueDate}));notes.push({...freshEntry('short-term'),title:'Done',completed:true,dueDate:'2026-12-01'});
 const groups=taskGroups(notes,now);assert.deepEqual(groups.map(g=>g.label),['Overdue','Today','Tomorrow','This week','Next week','Next month','Later','No date','Completed']);assert.equal(new Set(groups.flatMap(g=>g.entries.map(n=>n.id))).size,notes.length);
 assert.equal(dateShortcuts(new Date(2026,9,6,12),'monday')[2].date,'2026-10-12');assert.equal(dateShortcuts(new Date(2026,9,6,12),'sunday')[2].date,'2026-10-11');assert.equal(dateShortcuts(now)[3].date,'2027-01-01');
 const march=taskGroups([{...freshEntry(),dueDate:'2026-03-30'}],new Date(2026,2,28,12));assert.equal(march[0].label,'Next week');
});
test('linked custom layouts persist, move entries without duplication, and survive export/import',async()=>{
 const want:List={id:'want-books',name:'Books I want to read',kind:'book',layout:'book',icon:'book',color:'#759180',defaultStatus:'Want to read',linkedListIds:['books']};
 await localRequest('list',{list:want});let data=await getLocalData();assert.equal(relatedLists('books',data.lists)[0].id,want.id);
 const read:List={...want,id:'read-books',name:'Books I read',defaultStatus:'Read',linkedListIds:[want.id]};await localRequest('list',{list:read});
 const note={...freshEntry(want.id),title:'A book',status:'Want to read',creator:'An author',content:'Keep this text.',rating:8.65};const saved=await localRequest('save',{entry:note});
 await localRequest('bulk',{operation:'move',listId:read.id,items:[{id:note.id,version:saved.entry.version}]});data=await getLocalData();assert.equal(data.entries.length,1);assert.equal(data.entries[0].status,'Read');assert.equal(data.entries[0].rating,8.65);assert.equal(data.entries[0].content,note.content);
 const backup=await exportLocalData(),preview=prepareBulk(JSON.stringify(backup),{destination:'auto',split:'auto',year:'',existing:[],lists:builtinLists});assert.deepEqual(preview.lists.find(l=>l.id===read.id)?.linkedListIds,[want.id]);assert.equal(preview.lists.find(l=>l.id===read.id)?.layout,'book');
 await localRequest('list',{list:{...want,linkedListIds:[]}});data=await getLocalData();assert.equal(relatedLists(want.id,data.lists).length,0);
 await assert.rejects(localRequest('list',{list:{...want,linkedListIds:['missing']}}));await assert.rejects(localRequest('list',{list:{...want,linkedListIds:[want.id]}}));
 const diary:List={...want,id:'travel-diary',name:'Travel diary',kind:'note',layout:'diary',linkedListIds:[]};await localRequest('list',{list:diary});assert.equal(listLayout(diary),'diary');assert.equal(listLayout(builtinLists.find(l=>l.id==='dream-journal')),'dream');
 const imported=prepareBulk('Artist - Ocean\n- My review\n- 8.65/10',{destination:read.id,split:'auto',year:'',existing:[],lists:[...builtinLists,read]});assert.equal(imported.rows[0].entry.creator,'Artist');assert.equal(imported.rows[0].entry.rating,8.65);
});
test('custom colors and order persist for built-in and custom lists in a backup',async()=>{const data=await getLocalData();const settings={...data.settings,listColors:{diary:'#5588dd',books:'#9977cc'},listOrder:['books','diary','inbox']};await localRequest('settings',{settings});const saved=await getLocalData();assert.deepEqual(saved.settings.listColors,settings.listColors);const exported=await exportLocalData();assert.deepEqual(exported.settings.listColors,settings.listColors);assert.deepEqual(exported.settings.listOrder,settings.listOrder);await assert.rejects(localRequest('settings',{settings:{...settings,listColors:{diary:'invalid'}}}));assert.deepEqual((await getLocalData()).settings.listColors,settings.listColors)});
