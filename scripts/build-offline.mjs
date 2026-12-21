import {readdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
async function files(dir){const out=[];for(const e of await readdir(dir,{withFileTypes:true})){const p=dir+'/'+e.name;if(e.isDirectory())out.push(...await files(p));else if(!['sw.js','_headers','_redirects'].includes(e.name))out.push(p)}return out}
const paths=(await files('dist-local')).sort(),hash=createHash('sha256');for(const p of paths)hash.update(await readFile(p));
const urls=paths.map(p=>'/'+p.slice('dist-local/'.length));
await writeFile('dist-local/sw.js',`const CACHE='commonplace-shell-${hash.digest('hex').slice(0,12)}';const FILES=${JSON.stringify(urls)};
const CORE=FILES.filter(path=>!path.startsWith('/ocr/'));
const SCAN=FILES.filter(path=>path.startsWith('/ocr/'));
// A failed download never replaces the working installation. Updates wait for the user.
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(CORE))));
self.addEventListener('activate',event=>event.waitUntil(Promise.all([caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('commonplace-shell-')&&k!==CACHE).slice(0,-1).map(k=>caches.delete(k)))),self.clients.claim(),caches.open(CACHE).then(cache=>cache.addAll(SCAN)).catch(()=>{})])));
self.addEventListener('message',event=>{
 if(event.data?.type==='REPAIR_OFFLINE')event.waitUntil(caches.open(CACHE).then(async cache=>{await cache.addAll(CORE);await cache.addAll(SCAN)}).then(()=>event.ports[0]?.postMessage({ok:true})).catch(()=>event.ports[0]?.postMessage({ok:false})));
 if(event.data?.type==='ACTIVATE_UPDATE')event.waitUntil(self.skipWaiting());
 if(event.data?.type==='OFFLINE_STATUS')event.waitUntil(caches.open(CACHE).then(async cache=>{const present=async urls=>(await Promise.all(urls.map(url=>cache.match(url)))).every(Boolean);const complete=await present(CORE);event.ports[0]?.postMessage({ready:complete,scanReady:await present(SCAN),version:CACHE.slice(-12),files:FILES.length})}));
});
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 // Only user-initiated weather and calendar requests bypass the offline cache.
 if(event.request.method==='GET'&&(
  (url.origin==='https://maps.dwd.de'&&url.pathname==='/geoserver/dwd/wms')||
  (url.origin==='https://api.rainviewer.com'&&url.pathname==='/public/weather-maps.json')||
  (url.origin==='https://tile.openstreetmap.org'&&/^\\/(?:8|9|10)\\/\\d+\\/\\d+\\.png$/.test(url.pathname))||
  (url.origin==='https://tilecache.rainviewer.com'&&url.pathname.startsWith('/v2/radar/'))||
  (url.origin==='https://api.open-meteo.com'&&url.pathname==='/v1/forecast')||
  (url.origin==='https://accounts.google.com'&&url.pathname.startsWith('/gsi/'))||
  (url.origin==='https://www.googleapis.com'&&url.pathname==='/calendar/v3/calendars/primary/events')
 ))return;
 event.respondWith((async()=>{
  if(event.request.method!=='GET'||url.origin!==self.location.origin)return new Response('Offline app: network request blocked',{status:503});
  const cache=await caches.open(CACHE);
  const key=event.request.mode==='navigate'?'/index.html':url.pathname;
  return await cache.match(key,{ignoreVary:true})||new Response('App file unavailable. Open Settings to repair the offline installation.',{status:503});
 })());
});
`);
console.log('Offline shell prepared: local notes, complete app + OCR cache, user-applied updates.');
