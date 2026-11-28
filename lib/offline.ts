export type OfflineStatus={ready:boolean;scanReady?:boolean;version?:string;files?:number};
export async function offlineStatus():Promise<OfflineStatus>{
 if(!('serviceWorker' in navigator))return {ready:false};
 const registration=await navigator.serviceWorker.getRegistration();
 const worker=navigator.serviceWorker.controller||registration?.active;
 if(!worker)return {ready:false};
 return new Promise(resolve=>{const channel=new MessageChannel(),timeout=setTimeout(()=>{channel.port1.close();resolve({ready:false})},3500);channel.port1.onmessage=e=>{clearTimeout(timeout);channel.port1.close();resolve(e.data)};worker.postMessage({type:'OFFLINE_STATUS'},[channel.port2])});
}
export async function installOffline(){
 if(!('serviceWorker' in navigator))return;
 try{
  // Do not call register/update on every launch. The browser may still perform its own lifecycle checks.
  const existing=await navigator.serviceWorker.getRegistration();
  if(!existing||(!existing.active&&!existing.installing&&!existing.waiting))await navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'});
  await navigator.serviceWorker.ready;
  window.dispatchEvent(new Event('commonplace-offline-ready'));
 }catch{window.dispatchEvent(new Event('commonplace-offline-failed'))}
}
export async function checkForUpdate(){
 if(!('serviceWorker' in navigator))throw Error('This browser does not support offline installation.');
 let registration=await navigator.serviceWorker.getRegistration();
 if(!registration)registration=await navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'});
 else await registration.update();
 const worker=registration.installing;
 if(worker)await new Promise<void>((resolve,reject)=>{const check=()=>{if(worker.state==='installed'||worker.state==='activated'){worker.removeEventListener('statechange',check);resolve()}else if(worker.state==='redundant'){worker.removeEventListener('statechange',check);reject(Error('The download did not finish. Your existing offline copy is still available.'))}};worker.addEventListener('statechange',check);check()});
 return !!registration.waiting;
}
export async function applyUpdate(){
 const registration=await navigator.serviceWorker.getRegistration();
 if(!registration?.waiting)return;
 // Drafts are stored locally, but avoid interrupting any ongoing writing.
 if(localStorage.getItem('commonplace-editor')||JSON.parse(localStorage.getItem('commonplace-quick')||'null'))throw Error('Save your current thought before applying the update.');
 navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload(),{once:true});
 registration.waiting.postMessage({type:'ACTIVATE_UPDATE'});
}
export async function repairOffline(){
 const registration=await navigator.serviceWorker.getRegistration(),worker=registration?.active;
 if(!worker)throw Error('Install the app while connected first.');
 return new Promise<void>((resolve,reject)=>{const channel=new MessageChannel(),timer=setTimeout(()=>{channel.port1.close();reject(Error('The download timed out. Try again while connected.'))},90000);channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();if(e.data.ok)resolve();else reject(Error('Could not download all offline files. Try again while connected.'))};worker.postMessage({type:'REPAIR_OFFLINE'},[channel.port2])});
}
