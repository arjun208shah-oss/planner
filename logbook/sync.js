// Sync with a private GitHub repo: the app keeps log.json and requests.json there,
// Claude answers requests in answers.json (on its Sunday run, or when asked in a chat).
const GH_DOC=`# Logbook data

This private repo is written by the Logbook app. It holds one person's training and health log, so keep it private and never copy it anywhere else.

## Files
- \`log.json\`: the whole log. The app owns it: never edit it. Each collection (sessions, bw, sp, vt, lab, so, sx, ck, jr, st, rv, ins, sk) is an object of items keyed by id. Items with \`deleted: true\` are removed. Weights are in lbs and times are ms since epoch. A session is \`{type, start, end, gym, ex: [{id, name, m, skip, sets: [{w, r, rpe}]}]}\`, where \`m\` is a machine id. One-arm exercises log \`{L: {w, r, rpe}, R: {...}}\` per set. Exercises, machines and gyms are in \`config.ex\`, \`config.mach\` and \`config.gyms\`.
- \`requests.json\`: things the app wants Claude to write. The app owns it: never edit it.
- \`answers.json\`: Claude's answers. Claude owns it.

## "Answer my Logbook requests" (and the Sunday run)
1. Read \`requests.json\`. A request is pending if its \`id\` is not yet a key in \`answers.json\`.
2. Each request's \`prompt\` is complete. Follow it exactly: format, length, and cite only the evidence it lists.
3. Write \`answers.json\` as \`{"answers": {"<request id>": {"text": "<answer in Markdown>", "at": <ms since epoch>}}}\`, keeping earlier answers. It must stay valid JSON.
4. Commit only \`answers.json\`, then \`git pull --rebase\` and push. The app picks the answers up the next time it syncs.

## Questions in a chat
Read \`log.json\` with code and answer from the real numbers. Say when data is missing rather than guessing. Training and health notes are general information, not medical advice.
`;
const GHK='logbook.gh';
let GH=null;try{GH=JSON.parse(localStorage.getItem(GHK)||'null')}catch(e){GH=null}
let GHS={busy:false,err:'',again:false};
function ghSave(){try{GH?localStorage.setItem(GHK,JSON.stringify(GH)):localStorage.removeItem(GHK)}catch(e){}}
const ghOn=()=>!!(GH&&GH.repo&&GH.token);
let REQ=[];try{REQ=JSON.parse(localStorage.getItem('logbook.requests')||'[]')||[]}catch(e){REQ=[]}
function reqSave(){try{localStorage.setItem('logbook.requests',JSON.stringify(REQ))}catch(e){}}

const b64enc=t=>{const u=new TextEncoder().encode(t);let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)};
const b64dec=b=>{const s=atob(b.replace(/\s/g,'')),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return new TextDecoder().decode(u)};
function ghErr(status){return status===401?'GitHub didn’t accept the key. It may have expired: make a new one and paste it in.':status===403?'The key can’t write to this repo. Give it Contents: Read and write.':status===404?'Repo not found. Check the name, and that the key includes this repo.':'GitHub sync failed ('+status+'). It will try again.'}
async function ghApi(path,opt={}){const r=await fetch('https://api.github.com/repos/'+GH.repo+path,Object.assign({},opt,{cache:'no-store',headers:Object.assign({Authorization:'Bearer '+GH.token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},opt.headers||{})}));return r}
async function ghGet(name){const r=await ghApi('/contents/'+name);if(r.status===404)return {sha:null,text:null};if(!r.ok)throw {status:r.status};
  const j=await r.json();let text=null;if(j.encoding==='base64'&&j.content)text=b64dec(j.content);
  else{const r2=await ghApi('/contents/'+name,{headers:{Accept:'application/vnd.github.raw+json'}});if(!r2.ok)throw {status:r2.status};text=await r2.text()}
  return {sha:j.sha,text}}
async function ghPut(name,text,sha,msg){const r=await ghApi('/contents/'+name,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.assign({message:msg,content:b64enc(text)},sha?{sha}:{}))});
  if(!r.ok)throw {status:r.status};return (await r.json()).content.sha}
const hashOf=t=>{let h=5381;for(let i=0;i<t.length;i++)h=(h*33^t.charCodeAt(i))>>>0;return h.toString(36)+':'+t.length};

function logBody(){const o=JSON.parse(backupJson());delete o.exported;return JSON.stringify(o)}
// Merge a log from another device: the newer copy of each item wins (same rule as restoring a backup).
function ghMerge(d){if(!d||(d.app!=='logbook'&&d.app!=='redline'))return 0;let n=0;
  if(d.config&&(d.config.updatedAt||0)>(S.config.updatedAt||0)){S.config=migrate(d.config);saveLocal();n++}
  for(const k in COLS){if(NOLOCAL[k]||!d[k]||typeof d[k]!=='object')continue;
    for(const id in d[k]){const r=d[k][id],l=S[k][id];if(r&&typeof r==='object'&&(!l||(r.updatedAt||0)>(l.updatedAt||0))){S[k][id]=r;n++}}}
  if(n)saveLocal();return n}

// Requests for Claude. The weekly review for the current week is always queued and refreshed with the latest data.
function reqWeekly(){const ws=weekStart(new Date()),key=ymd(ws),id='rv-'+key;
  if(S.rv[key]&&!S.rv[key].deleted){REQ=REQ.filter(r=>r.id!==id);return}
  let prompt='';try{prompt=reviewPrompt(ws)}catch(e){return}
  const r=REQ.find(x=>x.id===id);if(r){if(r.prompt!==prompt){r.prompt=prompt;r.at=now()}}else REQ.push({id,kind:'rv',key,prompt,at:now()})}
function reqAdd(kind,key,prompt){const id=kind+'-'+(key||'x')+'-'+rid();REQ=REQ.filter(r=>!(r.kind===kind&&r.key===key&&kind!=='rv'));REQ.push({id,kind,key,prompt,at:now()});reqSave();ghSoon(1500)}
function reqApply(ans){const done=[];
  for(const r of REQ){const a=ans&&ans[r.id];if(!a||typeof a.text!=='string'||!a.text.trim())continue;const text=a.text.slice(0,20000),at=+a.at||now();
    if(r.kind==='rv'){upsert('rv',{id:r.key,text,at});toast('Claude’s weekly review is ready')}
    else if(r.kind==='ins'){upsert('ins',{id:'patterns',text,at});toast('Claude’s journal insights are ready')}
    else if(r.kind==='take'){const L=S.lab[r.key];if(L&&!L.deleted){const LL=clone(L);LL.take={text,at};upsert('lab',LL);toast('Claude’s lab takeaways are ready')}}
    done.push(r.id)}
  if(done.length){REQ=REQ.filter(r=>!done.includes(r.id));reqSave();refresh()}return done.length}

async function ghSync(manual){if(!ghOn())return;if(GHS.busy){GHS.again=true;return}if(isOff()){if(manual)toast('You’re offline. It will sync when you’re back online.');return}
  GHS.busy=true;ghUI();let ok=false;
  for(let tries=0;tries<2&&!ok;tries++){
    try{const L=await ghGet('log.json');if(L.text){try{if(ghMerge(JSON.parse(L.text)))refresh()}catch(e){}}
      const A=await ghGet('answers.json');if(A.text){try{const j=JSON.parse(A.text);reqApply(j&&j.answers)}catch(e){}}
      reqWeekly();reqSave();
      const body=logBody(),h=hashOf(body);
      if(!L.sha||h!==GH.logHash||hashOf(L.text||'')!==h){await ghPut('log.json',body,L.sha,'Logbook sync');GH.logHash=h}
      const rq=JSON.stringify({app:'logbook',note:'Requests for Claude. Answer each one in answers.json under its id. See CLAUDE.md.',requests:REQ},null,1),rh=hashOf(rq);
      if(rh!==GH.reqHash){const R=await ghGet('requests.json');if(hashOf(R.text||'')!==rh)await ghPut('requests.json',rq,R.sha,'Logbook requests');GH.reqHash=rh}
      if(!GH.docs){const D=await ghGet('CLAUDE.md');if(!D.sha)await ghPut('CLAUDE.md',GH_DOC,null,'How Claude uses this repo');GH.docs=true}
      GH.last=now();GHS.err='';ok=true}
    catch(e){const st=e&&e.status;if(st===409||st===422){continue}GHS.err=st?ghErr(st):'Couldn’t reach GitHub. It will try again.';break}}
  ghSave();GHS.busy=false;ghUI();if(manual&&ok)toast('Synced');if(manual&&!ok&&GHS.err)toast(GHS.err);
  if(GHS.again){GHS.again=false;ghSoon(2000)}}
let ghT=0;function ghSoon(ms){if(!ghOn())return;clearTimeout(ghT);ghT=setTimeout(()=>ghSync(false),ms)}
const syncSaveItem=saveItem;saveItem=function(k,id){syncSaveItem(k,id);if(k!=='ph')ghSoon(15000)};
const syncSaveConfig=saveConfig;saveConfig=function(){syncSaveConfig();ghSoon(15000)};
addEventListener('online',()=>ghSoon(1000));
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&ghOn()&&now()-(GH.last||0)>3*60e3)ghSoon(500)});
setTimeout(()=>ghSync(false),1500);

// ---------- settings card ----------
function ghCard(){const q=REQ.length;
  if(!ghOn())return `<div class="card" id="ghc"><h2>Claude sync</h2><p class="meta">Keep your log in a private GitHub repo. It’s backed up and works across devices, Claude can read it in a chat, and Claude writes your weekly review every Sunday night.</p>
  <label class="fl">Repo<input class="in" id="ghRepo" value="${esc((GH&&GH.repo)||'arjun208shah-oss/logbook-data')}" autocapitalize="off" autocorrect="off" spellcheck="false"></label>
  <label class="fl">GitHub key<input class="in" id="ghTok" type="password" autocomplete="off" placeholder="github_pat_…"></label>
  <button class="btn primary wide" data-a="gh-connect">Connect</button><p class="meta" id="ghMsg"></p><p class="meta">The key stays on this phone and only works for that one repo.</p></div>`;
  return `<div class="card" id="ghc"><h2>Claude sync</h2><p class="meta" id="ghSt">${esc(ghStatus())}</p>${q?`<p class="meta">${q} request${q>1?'s':''} waiting for Claude${REQ.some(r=>r.kind!=='rv')?'':' (this week’s review)'}. Claude answers on Sunday night, or right away if you tell it “answer my Logbook requests” in a chat.</p>`:''}
  <div class="row wrap"><button class="btn sm primary" data-a="gh-sync">Sync now</button><button class="btn sm" data-a="gh-off">Disconnect</button></div><p class="meta">${esc(GH.repo)} · private</p></div>`}
function ghStatus(){if(GHS.busy)return 'Syncing…';if(GHS.err)return GHS.err;return GH&&GH.last?'Synced '+soloAgo2(GH.last)+'. Your log is backed up to GitHub.':'Not synced yet.'}
const soloAgo2=t=>{const m=Math.round((now()-t)/60e3);return m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' h ago':soloAgo(t)};
function ghUI(){const s=$('#ghSt');if(s)s.textContent=ghStatus()}
const syncSettings=vSettings;
vSettings=function(){const h=syncSettings(),i=h.indexOf('<div class="card"><h2>Your data</h2>');return i<0?h+ghCard():h.slice(0,i)+ghCard()+h.slice(i)};
ACT['gh-connect']=async()=>{const repo=($('#ghRepo').value||'').trim().replace(/^https?:\/\/github\.com\//,'').replace(/\.git$/,'').replace(/\/$/,''),token=($('#ghTok').value||'').trim(),msg=$('#ghMsg');
  const say=t=>{if(msg)msg.textContent=t};
  if(!/^[\w.-]+\/[\w.-]+$/.test(repo))return say('Enter the repo as owner/name, like arjun208shah-oss/logbook-data.');
  if(!token)return say('Paste your GitHub key.');if(isOff())return say('You’re offline. Connect when you have signal.');
  say('Checking…');GH={repo,token};
  try{const r=await ghApi('');if(!r.ok){GH=null;return say(ghErr(r.status))}const j=await r.json();
    if(!j.private){GH=null;return say('That repo is public. Your log has health info, so make the repo private first (Settings → Change visibility).')}
    if(j.permissions&&j.permissions.push===false){GH=null;return say(ghErr(403))}}
  catch(e){GH=null;return say('Couldn’t reach GitHub. Check your connection and try again.')}
  ghSave();render();await ghSync(true)};
ACT['gh-sync']=()=>ghSync(true);
ACT['gh-off']=()=>ask('Disconnect Claude sync?','Your log stays on this phone and in the GitHub repo. The app stops syncing until you connect again.','Disconnect',()=>{GH=null;ghSave();render()});

// Last sync counts as a backup for the weekly reminder.
const syncLastBackup=soloLastBackup;
soloLastBackup=()=>Math.max(syncLastBackup(),ghOn()&&!GHS.err&&GH.last?GH.last:0);
const syncText2=syncText;
syncText=function(){return ghOn()?'Saved on this phone and synced to your private GitHub repo, so it’s backed up. It works with no signal and catches up when you’re back online.':syncText2()};

// "Send to Claude" in the Ask Claude screen: queue the request instead of copying it.
let SOLO_CTX=null;
for(const [a,kind,key] of [['lab-take','take',b=>b.dataset.id],['ins-go','ins',()=>'patterns'],['rv-go','rv',()=>ymd(RVW)]]){const f=ACT[a];ACT[a]=b=>{SOLO_CTX={kind,key:key(b)};const p=f(b);Promise.resolve(p).finally(()=>{SOLO_CTX=null});return p}}
const syncErrText=errText;errText=e=>e&&e.code==='queued'?'Sent to Claude. The answer shows up here after Claude’s Sunday run, or right away if you tell Claude “answer my Logbook requests” in a chat.':syncErrText(e);
ACT['br-send']=()=>{const b=SOLO_BR,c=SOLO_CTX;if(!b||!c)return;
  if(c.kind==='rv'){const r=REQ.find(x=>x.id==='rv-'+c.key);if(r){r.prompt=b.prompt;r.at=now();reqSave();ghSoon(1500)}else{REQ.push({id:'rv-'+c.key,kind:'rv',key:c.key,prompt:b.prompt,at:now()});reqSave();ghSoon(1500)}}
  else reqAdd(c.kind,c.key,b.prompt);
  b.finish(false,{code:'queued'})};
const syncAsk=soloAsk;
soloAsk=function(prompt,json){const p=syncAsk(prompt,json);
  if(!json&&ghOn()&&SOLO_CTX){const ol=$('#sheet ol.brs');if(ol)ol.insertAdjacentHTML('beforebegin',`<div class="brq"><button class="btn primary wide" data-a="br-send">Send to Claude</button><p class="meta">Claude answers on Sunday night, or right away if you tell it “answer my Logbook requests” in a chat.</p><h3>Or do it now in a chat</h3></div>`)}
  return p};
