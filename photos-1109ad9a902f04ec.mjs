import {applyTransfer,snapshot,same} from './core-1109ad9a902f04ec.mjs';
const NAME='astra-jezero-photographs';
const equivalent=(a,b)=>JSON.stringify([...a].sort((x,y)=>x.id.localeCompare(y.id)))===JSON.stringify([...b].sort((x,y)=>x.id.localeCompare(y.id)));
function open(){return new Promise((resolve,reject)=>{
 let blocked=false;const request=indexedDB.open(NAME);
 request.onupgradeneeded=()=>request.result.createObjectStore('photos',{keyPath:'id'});
 request.onerror=()=>reject(Error('The photo database is unavailable. Nothing can be verified.'));
 request.onblocked=()=>{blocked=true;reject(Error('Close other ASTRA tabs before transferring photographs.'));};
 request.onsuccess=()=>{const db=request.result;if(blocked){db.close();return;}if(db.version!==1||!db.objectStoreNames.contains('photos')){db.close();reject(Error('Unsupported photo database version. Keep the original site.'));}else resolve(db);};
});}
export async function readPhotos(){
 const db=await open();
 try{return await new Promise((resolve,reject)=>{const request=db.transaction('photos').objectStore('photos').getAll();request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(Error('Could not read all photographs. Keep the original site.'));});}
 finally{db.close();}
}
export function photoPlan(before,incoming){
 const byId=new Map(before.map(p=>[p.id,p]));
 if(new Set([...byId.keys(),...incoming.map(p=>p.id)]).size>100)throw Error('The combined album would exceed 100 photographs. No saves were changed.');
 return {before,incoming,changes:incoming.filter(p=>JSON.stringify(byId.get(p.id))!==JSON.stringify(p)),conflicts:incoming.filter(p=>byId.has(p.id)&&JSON.stringify(byId.get(p.id))!==JSON.stringify(p)).length};
}
export const samePhotos=equivalent;
export async function applyWithPhotos(storage,plan,photos){
 const db=await open();let localApplied=false;
 try{
  await new Promise((resolve,reject)=>{
   const tx=db.transaction('photos','readwrite'),store=tx.objectStore('photos'),request=store.getAll();let failure;
   request.onsuccess=()=>{
    try{
     if(!equivalent(request.result,photos.before))throw Error('Photographs changed after preview. Choose the file again.');
     applyTransfer(storage,plan);localApplied=true;
     for(const photo of photos.changes)store.put(photo);
    }catch(e){failure=e;tx.abort();}
   };
   tx.oncomplete=resolve;
   tx.onabort=()=>{
    let rollbackFailed=false;
    if(localApplied){
     for(const c of [...plan.changes].reverse())try{if(c.before===null)storage.removeItem(c.key);else storage.setItem(c.key,c.before);}catch{rollbackFailed=true;}
     try{if(!same(snapshot(storage),plan.before))rollbackFailed=true;}catch{rollbackFailed=true;}
    }
    reject(Error(rollbackFailed?'Transfer stopped and rollback was incomplete. Keep both backups and the original site.':(failure?.message||'Photograph import failed; this site was restored. Keep the original site and transfer file.')));
   };
  });
 }finally{db.close();}
 // Check durable values after the photo transaction commits. Never advertise
 // success if a storage read fails or another tab changes the imported values.
 try{
  const actual=new Map((await readPhotos()).map(p=>[p.id,p]));
  for(const p of photos.incoming)if(JSON.stringify(actual.get(p.id))!==JSON.stringify(p))throw Error('Photo verification mismatch');
  for(const [key,value] of Object.entries(plan.entries))if(storage.getItem(key)!==value)throw Error('Save verification mismatch');
 }catch{throw Error('Import finished but verification failed. Do not start the game yet; keep both backups and the original site.');}
 return {verified:Object.keys(plan.entries).length,photos:photos.incoming.length};
}
