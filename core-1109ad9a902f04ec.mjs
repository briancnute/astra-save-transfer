// Full-fidelity web save transfer. Raw strings preserve photos and old schemas.
export const FORMAT='astra-origin-transfer';
export const LIMIT=128*1024*1024;
export function playerKey(key){
 return (/^(astra\.|lander\.|CapacitorStorage\.lander\.save$)/.test(key)||['deckStorm','golfTune'].includes(key))&&!/^lander\.devjump\./.test(key)&&!/^astra\.(review|devicePreview)/.test(key);
}
export function snapshot(storage){
 const entries=Object.create(null);
 if(storage.getItem('lander.devjump.stash')!==null)throw Error('Close practice and return to the main game before transferring saves.');
 for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key&&playerKey(key)){const raw=storage.getItem(key);if(raw!==null)entries[key]=raw;}}
 return entries;
}
export const same=(a,b)=>JSON.stringify(Object.entries(a).sort())===JSON.stringify(Object.entries(b).sort());
const plain=value=>value&&typeof value==='object'&&!Array.isArray(value);
async function checksum(backup){
 const bytes=new TextEncoder().encode(JSON.stringify([backup.format,backup.schemaVersion,backup.sourceOrigin,backup.createdAt,Object.entries(backup.entries).sort(),backup.photos]));
 return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(n=>n.toString(16).padStart(2,'0')).join('');
}
export async function exportTransfer(storage,sourceOrigin,photos=[],now=new Date().toISOString()){
 const backup={format:FORMAT,schemaVersion:1,sourceOrigin,createdAt:now,entries:snapshot(storage),photos};
 backup.checksum=await checksum(backup);
 if(new TextEncoder().encode(JSON.stringify(backup)).length>LIMIT)throw Error('Save transfer exceeds the 128 MB file limit. Nothing was changed.');
 return backup;
}
export async function readTransfer(text){
 if(new TextEncoder().encode(text).length>LIMIT)throw Error('Save transfer exceeds the 128 MB file limit.');
 const b=JSON.parse(text);
 if(b?.format!==FORMAT||b.schemaVersion!==1||!plain(b.entries)||typeof b.sourceOrigin!=='string'||typeof b.createdAt!=='string'||typeof b.checksum!=='string'||!Array.isArray(b.photos))throw Error('Choose a full ASTRA transfer file. The ordinary text backup is a different format.');
 if(b.photos.length>100||b.photos.some(p=>!plain(p)||typeof p.id!=='string'||typeof p.dataURL!=='string'||!p.dataURL.startsWith('data:image/'))||new Set(b.photos.map(p=>p.id)).size!==b.photos.length)throw Error('Unsupported photo album. Nothing was imported.');
 const url=new URL(b.sourceOrigin);
 if(url.origin!==b.sourceOrigin||!['https:','http:'].includes(url.protocol))throw Error('Invalid backup origin.');
 for(const [key,value] of Object.entries(b.entries))if(!playerKey(key)||typeof value!=='string')throw Error('Unsupported save entry. Nothing was imported.');
 if(await checksum(b)!==b.checksum)throw Error('The file failed its integrity check. Nothing was imported.');
 return b;
}
export function planTransfer(storage,backup){
 const before=snapshot(storage),changes=[];let identical=0,conflicts=0;
 for(const [key,after] of Object.entries(backup.entries)){
  if(!playerKey(key)||typeof after!=='string')throw Error('Unsupported save entry.');
  const prior=Object.hasOwn(before,key)?before[key]:null;
  if(prior===after){identical++;continue;}
  if(prior!==null)conflicts++;
  changes.push({key,before:prior,after});
 }
 return {before,changes,identical,conflicts,entries:backup.entries};
}
export function applyTransfer(storage,plan){
 if(!same(snapshot(storage),plan.before))throw Error('Saves changed after the preview. Close other ASTRA tabs and choose the file again.');
 const written=[];
 try{
  for(const change of plan.changes){written.push(change);storage.setItem(change.key,change.after);}
  for(const [key,value] of Object.entries(plan.entries))if(storage.getItem(key)!==value)throw Error('Saved values did not match the transfer.');
 }catch(error){
  let failed=false;
  for(const change of written.reverse())try{if(change.before===null)storage.removeItem(change.key);else storage.setItem(change.key,change.before);}catch{failed=true;}
  if(!same(snapshot(storage),plan.before))failed=true;
  if(failed)throw Error('Transfer stopped and rollback was incomplete. Keep both backup files and the original site; do not start the game here yet.');
  throw Error('Transfer stopped; this site was restored. Keep the file and the original site. '+(error?.name==='QuotaExceededError'?'This browser has insufficient save space.':error.message));
 }
 return {verified:Object.keys(plan.entries).length,changed:plan.changes.length};
}
