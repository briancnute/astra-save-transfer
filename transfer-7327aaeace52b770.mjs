import {exportTransfer,readTransfer,planTransfer,same,LIMIT} from './core-7327aaeace52b770.mjs';
// One canonical production origin: changing this later requires another transfer.
import {readPhotos,photoPlan,samePhotos,applyWithPhotos} from './photos-7327aaeace52b770.mjs';
const OLD='https://briancnute.github.io';
const PRODUCTION='https://astra.astra-briancnute.workers.dev';
const PRODUCTION_READY=false; // Enable only after the separate production cutover is verified.
const STAGING='https://astra-staging-full.astra-briancnute.workers.dev';
const $=id=>document.getElementById(id);
const status=text=>{$('status').textContent=text;};
const legacy=location.origin===OLD;
const allowed=[OLD,PRODUCTION,STAGING].includes(location.origin);
$('site').textContent=(location.origin===STAGING?'Transfer rehearsal · ':legacy?'Original save location · ':'Save destination · ')+location.origin;
if(legacy&&PRODUCTION_READY){$('next').href=PRODUCTION+'/transfer/';$('next').hidden=false;}
$('play').href=legacy?'/lander-play/':'/';
if(legacy&&!PRODUCTION_READY)status('The new address is being prepared. You can save a full copy now; keep playing at the original address for the moment.');
let plan=null,photos=null,busy=false;
function enable(){ $('file').disabled=busy;$('download').disabled=busy;$('protect').disabled=busy;$('apply').disabled=busy||!plan||!(plan.changes.length+photos.changes.length)||((plan.conflicts+photos.conflicts)>0&&!$('confirmed').checked); }
function download(backup,prefix){
 const url=URL.createObjectURL(new Blob([JSON.stringify(backup)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download=prefix+'-'+backup.createdAt.slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
async function save(protect=false){
 if(busy)return;busy=true;enable();
 try{
  if(!allowed)throw Error('Use the transfer page on an approved ASTRA address.');
  const backup=await exportTransfer(localStorage,location.origin,await readPhotos());download(backup,protect?'astra-before-import':'astra-full-save');
  status(`Download started: ${Object.keys(backup.entries).length} saved entries, including stored images and ${backup.photos.length} field photographs. Keep this file.`);
  if(protect&&plan){if(!same(backup.entries,plan.before)||!samePhotos(backup.photos,photos.before))throw Error('Saves changed. Choose the transfer file again.');$('confirmed').disabled=false;}
 }catch(e){status(e.message);$('confirmed').disabled=true;}finally{busy=false;enable();}
}
$('download').onclick=()=>save();$('protect').onclick=()=>save(true);$('confirmed').onchange=enable;
$('file').onchange=async()=>{
 plan=null;photos=null;$('play').hidden=true;$('confirmed').checked=false;$('confirmed').disabled=true;$('conflict').hidden=true;$('preview').textContent='';enable();
 const file=$('file').files[0];if(!file)return;
 busy=true;$('file').disabled=true;status('Reading the transfer file…');
 try{
  if(!allowed)throw Error('Use the transfer page on an approved ASTRA address.');
  if(file.size>LIMIT)throw Error('Save transfer exceeds the 128 MB file limit.');
  const backup=await readTransfer(await file.text());plan=planTransfer(localStorage,backup);photos=photoPlan(await readPhotos(),backup.photos);
  $('preview').textContent=`From ${backup.sourceOrigin}, saved ${backup.createdAt}. ${Object.keys(backup.entries).length} entries: ${plan.changes.length-plan.conflicts} new, ${plan.conflicts} different, ${plan.identical} already identical. ${photos.incoming.length} field photographs (${photos.conflicts} conflicting).`;
  $('conflict').hidden=!(plan.conflicts+photos.conflicts);
  status((plan.changes.length+photos.changes.length)?'Preview ready. Your saves have not changed.':'All imported entries are already identical. You can continue to ASTRA.');
  if(!(plan.changes.length+photos.changes.length))$('play').hidden=false;
 }catch(e){plan=null;status(e.message);}finally{busy=false;$('file').disabled=false;$('file').value='';enable();}
};
$('apply').onclick=async()=>{
 if(busy||!plan||$('apply').disabled)return;busy=true;enable();
 try{
  const result=await applyWithPhotos(localStorage,plan,photos);status(`Verified ${result.verified} entries and ${result.photos} field photographs. Your progress and saved images are ready here. Keep the original site and transfer file until you have checked the game.`);
  $('play').hidden=false;plan=null;
 }catch(e){status(e.message);plan=null;}finally{busy=false;enable();}
};
