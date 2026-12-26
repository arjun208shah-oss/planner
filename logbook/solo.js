// Logbook as a standalone home-screen app (outside Claude).
// Loaded after the shared app code: it swaps cloud sync for on-phone storage,
// and Claude calls for a copy-to-Claude / paste-back step.
const SOLO=true;
document.documentElement.classList.add('solo');

// ---------- storage: everything stays on this phone ----------
mark=function(){};flush=function(){};
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
const SOLO_LB='logbook.lastBackup';
let soloLastBackup=()=>{try{return +localStorage.getItem(SOLO_LB)||0}catch(e){return 0}};
function soloMarkBackup(){try{localStorage.setItem(SOLO_LB,String(now()))}catch(e){}}
const soloAgo=t=>{const d=Math.floor((now()-t)/864e5);return d<1?'today':d===1?'yesterday':d+' days ago'};
syncText=function(){const lb=soloLastBackup();
  return 'Saved on this phone, and it works with no signal. If you delete the app or clear Safari’s website data, a backup is how you get your log back. '+(lb?'Last backup: '+soloAgo(lb)+'.':'No backup yet.')};

// Progress photos from older versions live in IndexedDB. They're no longer shown, but stay in saved backups.
const SOLO_DB=new Promise(res=>{try{const r=indexedDB.open('logbook',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>res(r.result);r.onerror=()=>res(null)}catch(e){res(null)}});
async function soloGet(k){const db=await SOLO_DB;if(!db)return null;
  return new Promise(res=>{try{const q=db.transaction('kv').objectStore('kv').get(k);q.onsuccess=()=>res(q.result||null);q.onerror=()=>res(null)}catch(e){res(null)}})}
let soloPhT=0;
function soloSavePhotos(){clearTimeout(soloPhT);soloPhT=setTimeout(async()=>{const db=await SOLO_DB;
  if(!db){toast('Photos can’t be saved in this browser');return}
  try{const tx=db.transaction('kv','readwrite');tx.objectStore('kv').put(S.ph,'ph');tx.onerror=()=>toast('Couldn’t save the photo. Your phone may be low on space.')}catch(e){toast('Couldn’t save the photo')}},150)}
const soloSaveItem=saveItem;
saveItem=function(k,id){soloSaveItem(k,id);if(k==='ph')soloSavePhotos()};
soloGet('ph').then(v=>{if(v&&typeof v==='object'){S.ph=v;refresh()}});

// ---------- backups ----------
function soloFullBackup(){const o=JSON.parse(backupJson());o.ph=S.ph;return JSON.stringify(o)}
ACT.export=async()=>{const fn='logbook-backup-'+today()+'.json',file=new File([soloFullBackup()],fn,{type:'application/json'});
  if(navigator.canShare&&navigator.share){let ok=false;try{ok=navigator.canShare({files:[file]})}catch(e){}
    if(ok){try{await navigator.share({files:[file],title:'Logbook backup'});soloMarkBackup();render();toast('Backup saved');return}catch(e){if(e&&e.name==='AbortError')return}}}
  const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=fn;document.body.appendChild(a);a.click();
  setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000);soloMarkBackup();render();toast('Backup saved')};
const soloImport=CHG.import;
CHG.import=async t=>{const f=t.files&&t.files[0];let ph=null;
  if(f){try{const d=JSON.parse(await f.text());if(d&&(d.app==='logbook'||d.app==='redline')&&d.ph&&typeof d.ph==='object')ph=d.ph}catch(e){}}
  await soloImport(t);
  if(ph){let n=0;for(const id in ph){const r=ph[id],l=S.ph[id];if(r&&typeof r==='object'&&(r.deleted||okImg(r.img))&&(!l||(r.updatedAt||0)>(l.updatedAt||0))){S.ph[id]=r;n++}}if(n){soloSavePhotos();render()}}};
ACT['imp-paste']=()=>openSheet(shHead('Paste a backup')+`<p class="meta">In Logbook inside Claude, open Settings and tap <b>Copy backup</b>. Then paste it here.</p><textarea class="in mono" id="impTxt" rows="6" placeholder="Paste backup text"></textarea><button class="btn primary wide" data-a="imp-paste-go">Restore</button>`);
ACT['imp-paste-go']=async()=>{const v=($('#impTxt').value||'').trim();if(!v){toast('Paste your backup first');return}
  let d=null;try{d=JSON.parse(v)}catch(e){}if(!d||(d.app!=='logbook'&&d.app!=='redline')){toast('That isn’t a Logbook backup. Copy it again and paste the whole thing.');return}
  closeSheet();try{localStorage.setItem('logbook.welcomed','1')}catch(e){}
  await CHG.import({files:[new File([v],'backup.json',{type:'application/json'})],value:''})};

// ---------- screens ----------
const soloSettings=vSettings;
vSettings=function(){let h=soloSettings();
  h=h.replace(/<div class="card"><h2>Share or open on another device<\/h2>[\s\S]*?<\/div>/,'');
  h=h.replace('<button class="btn sm" data-a="export">Download backup</button>','<button class="btn sm primary" data-a="export">Save backup</button>');
  h=h.replace('<button class="btn sm" data-a="import">Restore backup</button>','<button class="btn sm" data-a="import">Restore from file</button><button class="btn sm" data-a="imp-paste">Paste backup</button>');
  h=h.replace('Entries from the old Wellness tab are hidden, not deleted. Backups include them, except photos.','Entries from the old Wellness tab are hidden, not deleted. Save backup includes them, photos too. Copy backup leaves the photos out.');
  return h};
const soloTrain=vTrain;
vTrain=function(){const h=soloTrain(),i=h.indexOf('</div>')+6;return h.slice(0,i)+soloBanner()+h.slice(i)};
function soloBanner(){const n=sessions().length,lb=soloLastBackup();let hi=false;try{hi=!!localStorage.getItem('logbook.welcomed')}catch(e){}
  if(!n&&!hi)return `<div class="banner sb"><span class="grow"><b>Moving over from Claude?</b><br><small>In Logbook inside Claude, open Settings and tap Copy backup. Then paste it here.</small></span><span class="sbb"><button class="btn sm primary" data-a="imp-paste">Paste</button><button class="lnk" data-a="solo-hi">Not now</button></span></div>`;
  if(n&&now()-lb>7*864e5)return `<button class="banner" data-a="export"><span class="grow"><b>Back up your log</b><br><small>It lives only on this phone. ${lb?'Last backup '+soloAgo(lb):'No backup yet'}.</small></span>${ICON.chev}</button>`;
  return ''}
ACT['solo-hi']=()=>{try{localStorage.setItem('logbook.welcomed','1')}catch(e){}render()};

// ---------- Claude features: copy the request to Claude, paste the reply back ----------
let SOLO_BR=null;
function soloAsk(prompt){return new Promise((resolve,reject)=>{
  const prevOpen=!$('#sw').hidden,prevHTML=$('#sheet').innerHTML,prevClose=onSheetClose;
  const finish=(ok,val)=>{SOLO_BR=null;onSheetClose=prevClose;if(prevOpen)$('#sheet').innerHTML=prevHTML;else{onSheetClose=null;closeSheet()}ok?resolve(val):reject(val)};
  SOLO_BR={prompt,finish};
  openSheet(shHead('Ask Claude')+`<ol class="brs"><li>Copy the request.</li><li>Open a Claude chat and paste it.</li><li>Copy Claude’s whole reply and paste it below.</li></ol>
  <div class="row wrap"><button class="btn primary" data-a="br-copy">Copy request</button><a class="btn" href="https://claude.ai/new" target="_blank" rel="noopener">Open Claude</a></div>
  <textarea class="in mono" id="brReq" rows="4" readonly hidden>${esc(prompt)}</textarea>
  <label class="fl">Claude’s reply<textarea class="in" id="brIn" data-in="br" rows="6" placeholder="Paste the reply here"></textarea></label>
  <p class="meta brerr" id="brErr" hidden></p>
  <div class="col"><button class="btn primary" data-a="br-save">Save reply</button><button class="btn ghost" data-a="br-cancel">Cancel</button></div>`);
  onSheetClose=()=>{const b=SOLO_BR;SOLO_BR=null;if(typeof prevClose==='function')try{prevClose()}catch(e){}if(b)reject({code:'cancelled'})};
})}
ACT['br-copy']=()=>{const b=SOLO_BR;if(!b)return;
  const show=()=>{const r=$('#brReq');if(r){r.hidden=false;r.focus();r.select()}toast('Copy the request text, then paste it into Claude')};
  try{navigator.clipboard.writeText(b.prompt).then(()=>toast('Copied. Paste it into a Claude chat.'),show)}catch(e){show()}};
INP.br=()=>{const e=$('#brErr');if(e)e.hidden=true};
ACT['br-save']=()=>{const b=SOLO_BR;if(!b)return;const v=($('#brIn').value||'').trim(),er=$('#brErr');
  const bad=m=>{er.textContent=m;er.hidden=false};
  if(!v)return bad('Paste Claude’s reply first.');
  b.finish(true,{text:v})};
ACT['br-cancel']=()=>{const b=SOLO_BR;if(b)b.finish(false,{code:'cancelled'})};
SAMPLE=function(prompt,o){if(o&&o.signal&&o.signal.aborted)return Promise.reject({code:'cancelled'});return soloAsk(prompt)};

// ---------- offline: cache the app itself ----------
// Updates: iPhone resumes a home-screen app without reloading it, so check for a new version
// every time the app comes back to the front, and switch to it right away if you just opened it.
let SOLO_REG=null,soloShown=now(),soloLastCheck=0,soloReloading=false;
if('serviceWorker' in navigator){
  const hadCtl=!!navigator.serviceWorker.controller;let firstClaim=!hadCtl;
  addEventListener('load',()=>{navigator.serviceWorker.register('sw.js').then(r=>{SOLO_REG=r}).catch(()=>{})});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)return;soloShown=now();
    if(SOLO_REG&&now()-soloLastCheck>30e3){soloLastCheck=now();SOLO_REG.update().catch(()=>{})}});
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(firstClaim){firstClaim=false;return}if(soloReloading)return;
    const a=document.activeElement,typing=a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
    if(now()-soloShown<10000&&!typing&&$('#sw').hidden){soloReloading=true;location.reload();return}
    soloUpdateBar()})}
function soloUpdateBar(){if($('#updBar'))return;const b=document.createElement('button');b.id='updBar';b.className='updbar';
  b.textContent='New version ready · Tap to update';b.onclick=()=>{soloReloading=true;location.reload()};document.body.appendChild(b)}
setSync('local');render();
