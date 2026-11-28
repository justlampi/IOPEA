import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
async function worker(blockScanner=false){
 const listeners={},stores=new Map();let networkCalls=0,activation=0,failDownload=false;
 const caches={open:async name=>{if(!stores.has(name))stores.set(name,new Map());const store=stores.get(name);return {addAll:async urls=>{if(failDownload||(blockScanner&&urls.some(url=>url.startsWith("/ocr/"))))throw Error('Download failed');const values=await Promise.all(urls.map(url=>readFile(new URL('../dist-local'+url,import.meta.url))));urls.forEach((url,i)=>store.set(url,values[i]))},match:async req=>store.get(typeof req==='string'?req:new URL(req.url).pathname)}},keys:async()=>[...stores.keys()],delete:async key=>stores.delete(key)};
 const self={location:{origin:'https://example.test'},addEventListener:(name,handler)=>listeners[name]=handler,skipWaiting:async()=>{activation++},clients:{claim:async()=>{}}};
 vm.runInNewContext(await readFile(new URL('../dist-local/sw.js',import.meta.url),'utf8'),{self,caches,URL,Response,fetch:async()=>{networkCalls++;throw Error('No network')}});
 const event=async name=>{let promise;listeners[name]({waitUntil:value=>promise=value});await promise};
 const fetch=async(url,mode='cors',method='GET')=>{let promise;listeners.fetch({request:{url,method,mode},respondWith:value=>promise=value});return promise};
 const message=async type=>{let promise,result;listeners.message({data:{type},ports:[{postMessage:r=>result=r}],waitUntil:value=>promise=value});await promise;return result};
 return {event,fetch,message,stores,get networkCalls(){return networkCalls},get activation(){return activation},fail(){failDownload=true}};
}
test('installed navigation, scripts and scan assets make zero network requests; external requests are blocked',async()=>{
 const w=await worker();await w.event('install');await w.event('activate');
 assert.equal(w.activation,0,'updates must wait for the user');
 const status=await w.message('OFFLINE_STATUS');assert.equal(status.ready,true);assert.equal(status.scanReady,true);assert(![...w.stores.values()][0].has('/_headers'));assert(status.files>15);
 for(let i=0;i<3;i++){const html=await w.fetch('https://example.test/?reopen='+i,'navigate');assert(html.toString().includes('<div id="root">'));const script=html.toString().match(/src="([^"]+\.js)"/)[1];assert((await w.fetch('https://example.test'+script)).length>100)}
 for(const asset of ['/ocr/worker.min.js','/ocr/eng.traineddata','/ocr/deu.traineddata','/ocr/tesseract-core-lstm.wasm.js'])assert((await w.fetch('https://example.test'+asset)).length>100);
 assert.equal((await w.fetch('https://remote.example/track')).status,503);assert.equal((await w.fetch('https://example.test/missing')).status,503);assert.equal(w.networkCalls,0);
 await w.message('ACTIVATE_UPDATE');assert.equal(w.activation,1);
});
test('readiness detects missing files and failed installation or repair does not destroy cached notes or shell',async()=>{
 const w=await worker();await w.event('install');const store=[...w.stores.values()][0];store.delete('/ocr/eng.traineddata');assert.equal((await w.message('OFFLINE_STATUS')).ready,true);assert.equal((await w.message('OFFLINE_STATUS')).scanReady,false);
 await w.message('REPAIR_OFFLINE');assert.equal((await w.message('OFFLINE_STATUS')).ready,true);
 w.fail();assert.equal((await w.message('REPAIR_OFFLINE')).ok,false);assert((await w.fetch('https://example.test/','navigate')).toString().includes('root'));await assert.rejects(w.event('install'));
});

test('notes launch offline even when every scanner download fails',async()=>{
 const w=await worker(true);await w.event('install');await w.event('activate');
 const status=await w.message('OFFLINE_STATUS');
 assert(status.ready);assert.equal(status.scanReady,false);
 assert((await w.fetch('https://example.test/','navigate')).toString().includes('id="root"'));
 assert.equal(w.networkCalls,0);
});
