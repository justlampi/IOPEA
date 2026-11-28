import 'fake-indexeddb/auto';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshEntry,defaultSettings} from '../lib/model.ts';
import {getLocalData,recoveryBackup,localRequest} from '../lib/local-store.ts';
Object.assign(globalThis,{window:new EventTarget()});
test('version-one databases retain all notes, original dates and full recovery snapshots during upgrade',async()=>{
 const original={...freshEntry(),id:'legacy',title:'Legacy note',createdAt:'2025-02-03T13:14:15Z',updatedAt:'2025-03-04T12:13:14Z',version:4};
 const state={entries:[original],lists:[],settings:defaultSettings,revision:8,lastExportAt:null};
 await new Promise<void>((resolve,reject)=>{const request=indexedDB.open('commonplace-local-v1',1);request.onupgradeneeded=()=>{request.result.createObjectStore('data');request.result.createObjectStore('recovery',{keyPath:'id'})};request.onerror=()=>reject(request.error);request.onsuccess=()=>{const db=request.result,tx=db.transaction(['data','recovery'],'readwrite');tx.objectStore('data').put(state,'main');tx.objectStore('recovery').put({id:'old-recovery',date:'2025-03-04T12:13:14Z',reason:'save',count:1,state});tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error)}});
 const data=await getLocalData();assert.deepEqual(data.entries,[original]);assert.equal(data.revision,8);assert.deepEqual(data.recovery,[{id:'old-recovery',date:'2025-03-04T12:13:14Z',reason:'save',count:1}]);assert.deepEqual((await recoveryBackup('old-recovery')).entries,[original]);
 await localRequest('save',{entry:{...data.entries[0],content:'Edited safely'}});const next=await getLocalData();assert.equal(next.entries[0].createdAt,original.createdAt);assert.equal(next.entries[0].version,5);assert.equal(next.recovery.length,2);
});
