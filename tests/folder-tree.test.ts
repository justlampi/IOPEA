import 'fake-indexeddb/auto';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {builtinLists,defaultSettings,freshEntry,type List} from '../lib/model.ts';
import {getLocalData,localRequest,exportLocalData} from '../lib/local-store.ts';
import {prepareBackup} from '../lib/backup-import.ts';
import {collectionCounts,subtreeIds,listPath,orderedCollections,DELETED_DESTINATION} from '../lib/list-tree.ts';
import {reviewChanges,reviewDestinations,notesInScope} from '../lib/collection-tools.ts';
Object.assign(globalThis,{window:new EventTarget()});
const fields={kind:'note' as const,icon:'folder',color:'#123456'};
async function reset(){await localRequest('restore-data',{confirm:true,value:{entries:[],lists:[],settings:defaultSettings}})}

test('legacy University becomes a writable parent without changing existing note IDs, text or dates',async()=>{
 await reset();await localRequest('initialize-workspace',{});
 const source={...freshEntry('university-adl'),title:'Original lecture',createdAt:null,updatedAt:'2020-02-03T12:00:00Z'};
 await localRequest('import',{entries:[source],preserveBackup:true});const before=(await getLocalData()).entries;
 await localRequest('initialize-folders',{});let data=await getLocalData();const university=data.lists.find(l=>l.name==='University'&&!l.parentId)!;assert(university);
 assert.equal(data.lists.filter(l=>l.parentId===university.id).length,6);assert.deepEqual(data.entries,before);assert.equal(listPath(data.lists.find(l=>l.id==='university-adl')!,data.lists),'University / ADL');
 await localRequest('initialize-folders',{});assert.equal((await getLocalData()).lists.length,data.lists.length);
 const direct=(await localRequest('save',{entry:{...freshEntry(university.id),title:'Sort this later'}})).entry;
 await localRequest('list',{list:{id:'nested',name:'Exam prep',parentId:'university-adl',...fields}});
 data=await getLocalData();assert(subtreeIds(data.lists,university.id).has('nested'));
 await assert.rejects(localRequest('list',{list:{...university,parentId:'nested'}}),/cannot contain/);
 await assert.rejects(localRequest('list',{list:{id:'missing',name:'Invalid',parentId:'not-there',...fields}}),/missing/);
 assert.equal((await getLocalData()).entries.find(n=>n.id===direct.id)?.listId,university.id);
 assert(reviewDestinations(data.lists).some(l=>l.id===university.id));assert(reviewDestinations(data.lists,university.id).some(l=>l.id==='university-adl'));
 const moved=reviewChanges([direct],{[direct.id]:'university-adl'},false,()=>'',data.lists,university.id);assert.equal(moved.length,1);
 await localRequest('sort-review',{items:moved.map(n=>({id:n.id,version:n.version,listId:n.listId}))});assert.equal((await getLocalData()).entries.find(n=>n.id===direct.id)?.listId,'university-adl');
});

test('sort review stages Deleted without writes, applies mixed actions atomically and keeps untouched notes',async()=>{
 await reset();const notes=Array.from({length:5},(_,i)=>({...freshEntry(),title:'Note '+i}));await localRequest('import',{entries:notes,preserveBackup:true});let data=await getLocalData();const original=data.entries;
 const choices={[notes[0].id]:DELETED_DESTINATION,[notes[1].id]:'app',[notes[2].id]:'tell-lena'};
 const changes=reviewChanges(data.entries,choices,false,()=>'',data.lists);assert.equal(changes.length,3);assert.deepEqual((await getLocalData()).entries,original);
 await assert.rejects(localRequest('sort-review',{items:[{...changes[0],version:999},changes[1]]}));assert.deepEqual((await getLocalData()).entries,original);
 await localRequest('sort-review',{items:changes});data=await getLocalData();assert(data.entries.find(n=>n.id===notes[0].id)?.deletedAt);assert.equal(data.entries.find(n=>n.id===notes[0].id)?.listId,'inbox');assert.equal(data.entries.find(n=>n.id===notes[1].id)?.listId,'app');assert.equal(data.entries.filter(n=>!n.deletedAt&&n.listId==='inbox').length,2);
});

test('clear subtree preserves folders; deleting and restoring a folder keeps independent trash and survives backup',async()=>{
 await reset();const root={id:'root',name:'Root',...fields},child={id:'child',name:'Child',parentId:'root',...fields},deep={id:'deep',name:'Deep',parentId:'child',...fields};
 for(const list of [root,child,deep])await localRequest('list',{list});
 const notes=[{...freshEntry('root'),title:'Direct',createdAt:null},{...freshEntry('deep'),title:'Nested'},{...freshEntry('child'),title:'Previously deleted',deletedAt:'2020-02-03T12:00:00Z'},{...freshEntry('app'),title:'Outside'}];await localRequest('import',{entries:notes,preserveBackup:true});let data=await getLocalData();
 const scoped=notesInScope(data.entries,data.lists,'tree:root');assert.equal(scoped.length,2);
 await localRequest('clear-scope',{scope:'tree:root',confirm:true,items:scoped});data=await getLocalData();assert.equal(data.lists.filter(l=>l.deletedAt).length,0);assert.equal(data.entries.filter(n=>n.deletedAt).length,3);
 await localRequest('bulk',{operation:'restore',items:data.entries.filter(n=>scoped.some(x=>x.id===n.id))});data=await getLocalData();
 await assert.rejects(localRequest('delete-folder',{id:'root',confirm:true,listIds:['root'],items:notesInScope(data.entries,data.lists,'tree:root')}));assert(!(await getLocalData()).lists.find(l=>l.id==='root')?.deletedAt);
 await localRequest('delete-folder',{id:'root',confirm:true,listIds:['root','child','deep'],items:notesInScope(data.entries,data.lists,'tree:root')});data=await getLocalData();assert.equal(data.lists.filter(l=>l.deletedAt).length,3);assert(!data.entries.find(n=>n.listId==='app')?.deletedAt);
 await assert.rejects(localRequest('save',{entry:{...freshEntry('child'),title:'Should reject'}}));
 const backup=await exportLocalData();await reset();const staged=prepareBackup(backup,[],builtinLists);await localRequest('import',{entries:staged.rows.map(r=>r.entry),lists:staged.lists,settings:staged.settings,preserveBackup:true});
 await localRequest('restore-folder',{id:'root'});data=await getLocalData();assert(data.lists.filter(l=>['root','child','deep'].includes(l.id)).every(l=>!l.deletedAt));assert.equal(data.entries.filter(n=>n.deletedAt).length,1);assert.equal(data.entries.find(n=>n.id===notes[0].id)?.createdAt,null);assert.equal(data.entries.find(n=>n.id===notes[1].id)?.createdAt,notes[1].createdAt);
});

test('built-in lists can be deleted/restored and nested backup conflicts remap parent IDs',async()=>{
 await reset();await localRequest('delete-folder',{id:'app',confirm:true,listIds:['app'],items:[]});const backup=await exportLocalData();assert(backup.lists.some(l=>l.id==='app'&&l.deletedAt));await reset();let staged=prepareBackup(backup,[],builtinLists);await localRequest('import',{entries:[],lists:staged.lists,preserveBackup:true});assert((await getLocalData()).lists.find(l=>l.id==='app')?.deletedAt);await localRequest('restore-folder',{id:'app'});assert(!(await getLocalData()).lists.find(l=>l.id==='app')?.deletedAt);
 await localRequest('list',{list:{id:'parent',name:'Existing',...fields}});const data=await getLocalData();
 staged=prepareBackup({version:2,entries:[{...freshEntry('child'),title:'Backup note'}],lists:[{id:'parent',name:'Incoming',...fields},{id:'child',name:'Child',parentId:'parent',...fields}]},data.entries,data.lists);
 const newParent=staged.lists.find(l=>l.name==='Incoming')!;assert.notEqual(newParent.id,'parent');assert.equal(staged.lists.find(l=>l.name==='Child')?.parentId,newParent.id);
 await localRequest('import',{entries:staged.rows.map(r=>r.entry),lists:staged.lists,preserveBackup:true});assert((await getLocalData()).lists.some(l=>l.name==='Existing'));
});

test('most-written view counts nested notes and switching back recovers the exact manual order',()=>{
 const lists:List[]=[{id:'a',name:'A',...fields},{id:'b',name:'B',...fields},{id:'c',name:'C',parentId:'b',...fields}];
 const entries=[{...freshEntry('c'),title:'One'},{...freshEntry('c'),title:'Two'}],order=['a','b','c'];
 assert.equal(orderedCollections(lists,entries,order,'most')[0].id,'b');assert.deepEqual(order,['a','b','c']);assert.deepEqual(orderedCollections(lists,entries,order,'manual').map(l=>l.id),order);
});

test('an archived built-in folder backup never hides live notes already in that folder',async()=>{
 await reset();const live=(await localRequest('save',{entry:{...freshEntry('app'),title:'Existing app note'}})).entry;
 const raw={version:2,entries:[{...freshEntry('app'),title:'Archived backup note',deletedAt:'2026-11-05T12:00:00Z'}],lists:[{...builtinLists.find(l=>l.id==='app')!,deletedAt:'2026-11-05T12:00:00Z'}]};
 let data=await getLocalData();const staged=prepareBackup(raw,data.entries,data.lists);const copied=staged.lists.find(l=>l.name==='App')!;assert.notEqual(copied.id,'app');
 await localRequest('import',{entries:staged.rows.map(r=>r.entry),lists:staged.lists,preserveBackup:true});data=await getLocalData();assert(!data.lists.find(l=>l.id==='app')?.deletedAt);assert.equal(data.entries.find(n=>n.id===live.id)?.listId,'app');assert.equal(data.entries.find(n=>n.id===live.id)?.deletedAt,null);
});

test('merging same-named subfolders preserves notes, links, dates and descendants',async()=>{
 await reset();
 const lists=[
  {id:'left',name:'First',...fields},{id:'right',name:'Second',...fields},
  {id:'one',name:'Ideas',parentId:'left',...fields},
  {id:'two',name:' IDEAS ',parentId:'right',linkedListIds:['right'],...fields},
  {id:'child',name:'Nested ideas',parentId:'two',...fields}
 ];
 const note={...freshEntry('two'),title:'Original',alsoIn:['one','left']};
 await localRequest('import',{entries:[note],lists,preserveBackup:true});
 await localRequest('initialize-folders',{});
 const data=await getLocalData(),saved=data.entries.find(n=>n.id===note.id)!;
 assert(!data.lists.some(l=>l.id==='two'));
 assert.equal(data.lists.find(l=>l.id==='child')?.parentId,'one');
 assert.deepEqual(data.lists.find(l=>l.id==='one')?.linkedListIds,['right']);
 assert.equal(saved.listId,'one');assert.deepEqual(saved.alsoIn,['left']);
 assert.equal(saved.createdAt,note.createdAt);assert.equal(saved.updatedAt,note.updatedAt);
 await assert.rejects(localRequest('list',{list:{id:'third',name:'ideas',parentId:'right',...fields}}),/already exists/);
});

test('task counts track unfinished work across nested lists and multiple memberships',()=>{
 const root={id:'project',name:'Project',...fields};
 const tasks={id:'tasks',name:'Tasks',...fields,parentId:root.id,kind:'task' as const};
 const lists=[root,tasks,...builtinLists];
 const open={...freshEntry(tasks.id),alsoIn:['short-term']};
 const done={...freshEntry(tasks.id),completed:true,alsoIn:['short-term']};
 const counts=collectionCounts(lists,[open,done,{...open,deletedAt:new Date().toISOString()}]);
 assert.equal(counts.direct.tasks,1);assert.equal(counts.direct['short-term'],1);assert.equal(counts.total.project,1);
 assert.equal(collectionCounts(lists,[open,{...done,completed:false}]).total.project,2);
});
