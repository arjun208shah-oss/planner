// Logbook — core: state, sync, lifting logic, UI framework, Train / Progress / History / Settings, workout screen.
const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const now=()=>Date.now();
const clone=o=>o==null?o:JSON.parse(JSON.stringify(o));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const p2=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());
const today=()=>ymd(new Date());
const pY=s=>{const a=String(s||'').split('-').map(Number);return new Date(a[0]||1970,(a[1]||1)-1,a[2]||1)};
const DOW=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],DOWL=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const fD=ts=>{const d=new Date(ts);return DOW[d.getDay()]+', '+MON[d.getMonth()]+' '+d.getDate()};
const fS=ts=>{const d=new Date(ts);return MON[d.getMonth()]+' '+d.getDate()};
const fYd=s=>fD(pY(s).getTime());
const num=v=>{if(v==null||v==='')return null;const n=parseFloat(String(v).replace(',','.'));return isFinite(n)?n:null};
const fw=w=>w==null?'–':String(Math.round(w*100)/100);
const r1=v=>Math.round(v*10)/10;
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const dur=ms=>{const m=Math.max(0,Math.round(ms/60000));return m<60?m+' min':Math.floor(m/60)+' h '+(m%60)+' min'};
const clock=ms=>{const s=Math.max(0,Math.floor(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return (h?h+':'+p2(m):m)+':'+p2(x)};
const DAY=864e5;
const weekStart=d=>{const x=new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setDate(x.getDate()-((x.getDay()+6)%7));return x};
const sv='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
const ICON={x:sv+'<path d="M6 6l12 12M18 6L6 18"/></svg>',back:sv+'<path d="M15 5l-7 7 7 7"/></svg>',chev:sv+'<path d="M9 5l7 7-7 7"/></svg>',
  gear:sv+'<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>',check:sv+'<path d="M5 12l5 5 9-10"/></svg>',
  plus:sv+'<path d="M12 5v14M5 12h14"/></svg>'};

// ---------------- state ----------------
const LS='redline.v1';
const COLS={sessions:'sessions',bw:'bw',sp:'sports',vt:'vitals',lab:'labs',so:'soreness',sx:'supps',ck:'checkins',jr:'journal',st:'study',rv:'reviews',ins:'insights',ph:'photos',sk:'skips'};
const NOLOCAL={ph:1};
let S={config:defaults(),draft:null,draftAt:0};for(const k in COLS)S[k]={};
let TAB='train',W=null,WM='draft',ROOT=null,SYNC='start',DL=null,SAMPLE=null,SLIM=null;
const ACT={},CHG={},INP={};
let after=[],ROs=[];

let MERGED=0;
function migrate(c){const d=defaults();if(!c||typeof c!=='object')return d;
  c.settings=Object.assign({},d.settings,c.settings||{});c.profile=Object.assign({},d.profile,c.profile||{});
  if(!Array.isArray(c.gyms)||!c.gyms.length)c.gyms=d.gyms;if(!c.gyms.some(g=>g.id===c.gym))c.gym=c.gyms[0].id;
  c.days=c.days||d.days;c.days.upper=c.days.upper||[];c.days.lower=c.days.lower||[];c.ex=c.ex||d.ex;c.mach=c.mach||d.mach;
  if(!Array.isArray(c.supps))c.supps=d.supps;
  for(const id in c.ex){const e=c.ex[id];e.mach=(e.mach||[]).filter(m=>c.mach[m])}
  for(const k in c.mach){const m=c.mach[k];if(m&&m.name==='Main')m.name=''}
  // One-time fix: machines left under the default "Main gym" after a separate college gym was added move to the college gym.
  const col=c.gyms.find(g=>/college/i.test(g.name)),old=c.gyms.find(g=>g.id==='g1'&&g.name==='Main gym');
  if(col&&old&&col.id!==old.id){let n=0;for(const k in c.mach){const m=c.mach[k];if(m&&m.gym===old.id){m.gym=col.id;n++}}
    c.gyms=c.gyms.filter(g=>g.id!==old.id);if(c.gym===old.id)c.gym=col.id;c.updatedAt=Date.now();MERGED=n}
  ensureGym(c,c.gym);
  return c}
// Each gym keeps its own machine for every exercise, so weights from one gym never set targets at another.
// Bodyweight exercises keep one shared history: added weight on a pull-up means the same thing anywhere.
// Ids are built from the exercise and gym, so every device and every reload makes the same machine.
function ensureGym(c,gid){let n=0;
  for(const id in c.ex){const e=c.ex[id],live=(e.mach||[]).map(m=>c.mach[m]).filter(m=>m&&!m.gone);
    if(live.some(m=>m.gym===gid)||(e.bw&&live.length))continue;
    let mid='m_'+id+'_'+gid,k=2;while(c.mach[mid])mid='m_'+id+'_'+gid+'_'+(k++);
    c.mach[mid]={id:mid,ex:id,name:'',gym:gid,unit:'lbs',step:5,add:[],notes:''};e.mach=(e.mach||[]).concat(mid);n++}
  return n}
function loadLocal(){try{const raw=localStorage.getItem(LS);if(!raw)return;const d=JSON.parse(raw);S.config=migrate(d.config);
  for(const k in COLS)if(!NOLOCAL[k])S[k]=d[k]&&typeof d[k]==='object'?d[k]:{};S.draft=d.draft||null;S.draftAt=d.draftAt||0}catch(e){}}
function writeLocal(){try{const o={config:S.config,draft:S.draft,draftAt:S.draftAt};for(const k in COLS)if(!NOLOCAL[k])o[k]=S[k];localStorage.setItem(LS,JSON.stringify(o))}catch(e){}}
let lsT=0;function saveLocal(){clearTimeout(lsT);lsT=setTimeout(writeLocal,300)}
const items=k=>Object.values(S[k]||{}).filter(x=>x&&!x.deleted);

// ---------------- sync (private per-person store in the Claude account) ----------------
// Outbox: every change is saved on the phone first and remembered here until the cloud confirms it.
const LSQ='logbook.outbox';let OUT={};try{OUT=JSON.parse(localStorage.getItem(LSQ)||'{}')||{}}catch(e){OUT={}}
function saveOut(){try{localStorage.setItem(LSQ,JSON.stringify(OUT))}catch(e){}}
const pending=()=>Object.keys(OUT).length,isOff=()=>navigator.onLine===false;
function mark(key){OUT[key]=now();saveOut();netUI();setTimeout(netUI,9000)}
function unmark(key,at){if(OUT[key]&&OUT[key]<=at){delete OUT[key];saveOut();netUI()}}
const Q={};
const withTO=(p,ms)=>Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej({code:'timeout'}),ms))]);
async function put(ref,data,key){const k=ref.path,q=Q[k]||(Q[k]={busy:false,next:null});q.next={ref,data,key,at:now()};if(q.busy)return;q.busy=true;
  while(q.next){const j=q.next;q.next=null;let ok=false;
    for(let t=0;t<2&&!ok;t++){try{await withTO(j.ref.set(j.data),15000);ok=true}
      catch(e){const c=e&&e.code;if(t===0&&(c==='unavailable'||c==='timeout')&&!isOff()){await sleep(700+Math.random()*900);continue}dbErr(e);break}}
    if(ok){if(j.key)unmark(j.key,j.at);if(SYNC==='offline'&&!isOff())setSync('synced')}}
  q.busy=false}
function dbErr(e){const c=e&&e.code;if(c==='quota_exceeded')toast('Your cloud storage is full. Delete some photos or old entries.');
  else if(c==='revoked'||c==='not_granted'){ROOT=null;setSync('local')}else if(SYNC==='synced'||SYNC==='connecting')setSync('offline')}
function flush(){if(!ROOT||!pending()||isOff())return;
  for(const key of Object.keys(OUT)){
    if(key==='cfg')put(ROOT.cfg,clone(S.config),key);
    else if(key==='draft')put(ROOT.draft,{at:S.draftAt,d:clone(S.draft)},key);
    else{const i=key.indexOf('/'),k=key.slice(0,i),id=key.slice(i+1),v=S[k]&&S[k][id];if(!v||!ROOT[k]){delete OUT[key];continue}put(ROOT[k].doc(id),clone(v),key)}}
  saveOut();netUI()}
function saveItem(k,id){if(!NOLOCAL[k])saveLocal();if(S[k][id]){mark(k+'/'+id);if(ROOT)put(ROOT[k].doc(id),clone(S[k][id]),k+'/'+id)}}
function upsert(k,o){o.updatedAt=now();S[k][o.id]=o;saveItem(k,o.id);return o}
function removeItem(k,id){S[k][id]={id,deleted:true,updatedAt:now()};saveItem(k,id)}
function saveConfig(){S.config.updatedAt=now();saveLocal();mark('cfg');if(ROOT)put(ROOT.cfg,clone(S.config),'cfg')}
let dT=0;function saveDraft(immediate){S.draftAt=now();saveLocal();mark('draft');clearTimeout(dT);const go=()=>{if(ROOT)put(ROOT.draft,{at:S.draftAt,d:clone(S.draft)},'draft')};if(immediate)go();else dT=setTimeout(go,1200)}
// Small status pill: shows only when offline, or when changes have been waiting a while.
function netState(){if(SYNC==='local'||SYNC==='start')return '';if(isOff()||SYNC==='offline')return 'off';
  const old=Object.values(OUT).some(t=>now()-t>8000);return old?'wait':''}
function netUI(){const st=netState();for(const el of document.querySelectorAll('.net')){el.hidden=!st;el.className='net'+(st?' '+st:'');el.textContent=st==='off'?'Offline · saved':st==='wait'?'Syncing…':''}}
ACT.net=()=>toast(syncText())
addEventListener('online',()=>{if(SYNC==='offline'&&ROOT){setSync('synced')}flush();netUI()});
addEventListener('offline',()=>{if(ROOT)setSync('offline');netUI()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)flush()});
setInterval(()=>{if(pending()){flush();netUI()}},20000);

async function initDb(){const cl=window.claude;if(!cl||typeof cl.use!=='function'){setSync('local');return}
  cl.use('downloads').then(d=>{DL=d}).catch(()=>{});
  cl.use('sample').then(async s=>{SAMPLE=s;if(s){try{SLIM=await s.limits()}catch(e){SLIM=null}}}).catch(()=>{});
  setSync('connecting');
  let db=null,user=null;try{[db,user]=await Promise.all([cl.use('db'),cl.use('user')])}catch(e){}
  if(!db||!user){setSync('local');return}
  let id=null;try{id=await user.id()}catch(e){}
  if(!id){setSync('local');return}
  const base='data/users/'+id,cfg=db.doc(base+'/config');
  ROOT={cfg,draft:db.doc(base+'/draft')};for(const k in COLS)ROOT[k]=cfg.collection(COLS[k]);
  const got=new Set(),need=Object.keys(COLS).length+2;
  const timer=setTimeout(()=>{if(SYNC==='connecting')setSync('offline')},10000);
  const ok=k=>{got.add(k);if(got.size>=need&&SYNC!=='synced'){clearTimeout(timer);if(!isOff())setSync('synced');flush()}};
  const fail=e=>{dbErr(e)};
  let rc=false;
  cfg.onSnapshot(snap=>{const r=snap.exists?snap.data():null;
    if(r&&(r.updatedAt||0)>(S.config.updatedAt||0)){S.config=migrate(clone(r));saveLocal();if(MERGED){mark('cfg');put(cfg,clone(S.config),'cfg');toast(`Moved ${MERGED} machines to ${gymName(S.config.gym)}`);MERGED=0}refresh()}
    if(!snap.metadata.fromCache){if(!rc){rc=true;if((S.config.updatedAt||0)>((r&&r.updatedAt)||0))put(cfg,clone(S.config),'cfg')}ok('cfg')}},fail);
  for(const k in COLS){let rec=false;
    ROOT[k].onSnapshot(qs=>{let ch=false;const remote={};
      for(const d of qs.docs){const r=d.data();if(!r)continue;remote[d.id]=r;const l=S[k][d.id];if(!l||(r.updatedAt||0)>(l.updatedAt||0)){S[k][d.id]=clone(r);ch=true;if(OUT[k+'/'+d.id]){delete OUT[k+'/'+d.id];saveOut()}}}
      if(ch){if(!NOLOCAL[k])saveLocal();refresh()}
      if(!qs.metadata.fromCache){if(!rec){rec=true;for(const id2 in S[k]){const l=S[k][id2],r=remote[id2];if(!r||(l.updatedAt||0)>(r.updatedAt||0))put(ROOT[k].doc(id2),clone(l),k+'/'+id2)}}ok(k)}},fail)}
  let rd=false;
  ROOT.draft.onSnapshot(snap=>{const r=snap.exists?snap.data():null;
    if(r&&(r.at||0)>(S.draftAt||0)&&!(W&&WM==='draft')){S.draft=r.d?clone(r.d):null;S.draftAt=r.at;saveLocal();refresh()}
    if(!snap.metadata.fromCache){if(!rd){rd=true;if((S.draftAt||0)>((r&&r.at)||0))put(ROOT.draft,{at:S.draftAt,d:clone(S.draft)},'draft')}ok('draft')}},fail);
}
function syncText(){return {synced:'Synced privately to your Claude account. Your log follows you to any device where you’re signed in, and nobody else can read it, even if you share this page.',
  connecting:'Connecting to your Claude account…',local:'Saved on this device only. Open this page while signed in to Claude to sync and back it up.',
  offline:'No connection right now. Everything you log is saved on this phone'+(pending()?` (${pending()} change${pending()>1?'s':''} waiting)`:'')+' and syncs to your Claude account on its own when you’re back online.',start:''}[SYNC]||''}
function setSync(s){SYNC=s;const el=$('#sync');if(el){const m={connecting:['Connecting…',''],synced:['Synced','ok'],local:['This device only','warn'],offline:['Offline · saved here','warn']}[s]||['',''];el.textContent=m[0];el.className='sync '+m[1]}
  const i=$('#syncInfo');if(i)i.textContent=syncText();netUI()}
const typing=()=>{const a=document.activeElement;return !!a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA'||a.tagName==='SELECT')};
let pend=false;
function refresh(){if(typing()&&$('#view').contains(document.activeElement)){pend=true;return}render()}
document.addEventListener('focusout',()=>{if(pend)setTimeout(()=>{if(!typing()){pend=false;render()}},60)});

// ---------------- lifting logic ----------------
const C=()=>S.config,X=id=>C().ex[id],M=id=>C().mach[id];
const RR=ex=>({min:ex&&ex.repMin!=null?ex.repMin:C().settings.repMin,max:ex&&ex.repMax!=null?ex.repMax:C().settings.repMax});
const SIDES=e=>e.uni?['L','R']:[null];
// One arm or both can differ by gym: a machine may set its own way; otherwise the exercise's default applies.
// Each logged entry keeps the way it was done (e.uni), so past workouts never change.
const uniOf=(exId,mid)=>{const m=mid&&M(mid);return m&&typeof m.uni==='boolean'?m.uni:!!(X(exId)||{}).uni};
// An entry with nothing logged yet follows its machine: its sets are rebuilt as one-arm or both-arms.
function fitLayout(e,b){const u=uniOf(e.id,e.m);if(!!e.uni===u||e.sets.some(x=>isDone(e,x)))return false;e.uni=u;e.sets=e.sets.map(()=>blankSet(e));prefill(e,b);return true}
const pick=(set,sd)=>sd?set&&set[sd]:set;
const isDone=(e,set)=>SIDES(e).some(sd=>{const x=pick(set,sd);return x&&x.r>0});
const vis=x=>!!x&&(x.ok===true||(x.ok==null&&WM==='edit'&&!(W&&W.isNew)&&x.r>0));
const unitOf=m=>m&&m.unit==='pin'?'pin':'lbs';
const stepOf=m=>{const s=num(m&&m.step);return s>0?s:(unitOf(m)==='pin'?1:5)};
const jumpOf=m=>{if(unitOf(m)==='pin')return stepOf(m);return Math.min(stepOf(m),...((m&&m.add)||[]).map(num).filter(v=>v>0))};
const e1=(w,r)=>!(r>0)||w==null?null:(r===1?w:w*(1+r/30));
const loadOf=(e,s,w)=>e.bwx&&s&&s.bw?s.bw+w:w;
const gymName=id=>(C().gyms.find(g=>g.id===id)||{}).name||'Gym';
const mLabel=m=>!m?'Machine':(m.name||gymName(m.gym));
const hereFirst=(a,b)=>(a.gym===C().gym?0:1)-(b.gym===C().gym?0:1);
const sessions=()=>items('sessions').filter(s=>s.end).sort((a,b)=>b.start-a.start);
const bwList=()=>items('bw').sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:(b.updatedAt||0)-(a.updatedAt||0));
function latestBw(){const l=bwList();return l.length?l[0].lbs:(num(C().profile.bw0)||null)}
function bwAt(date){const l=bwList().find(x=>x.date<=date);return l?l.lbs:latestBw()}
function lastEntry(exId,mId,before=Infinity){for(const s of sessions()){if(s.start>=before)continue;
  const e=s.ex.find(e=>e.id===exId&&e.m===mId&&!e.skip&&e.sets.some(x=>isDone(e,x)));if(e)return {s,e}}return null}
function suggest(exId,mId,before=Infinity){const ex=X(exId),m=M(mId),{min,max}=RR(ex),rpeMax=C().settings.rpeMax;
  const L=lastEntry(exId,mId,before);if(!L)return {kind:'new',min,max};
  const res=[];
  for(const sd of SIDES(L.e)){const sets=L.e.sets.map(x=>pick(x,sd)).filter(x=>x&&x.r>0&&x.w!=null);if(!sets.length)continue;
    const top=Math.max(...sets.map(x=>x.w)),allTop=sets.every(x=>x.r>=max),anyLow=sets.some(x=>x.r<min);
    const rp=sets.map(x=>x.rpe).filter(v=>v!=null),missing=rp.length<sets.length,easy=rp.every(v=>v<=rpeMax);
    let kind,w;if(anyLow){kind='down';w=Math.max(0,top-stepOf(m))}else if(allTop&&easy){kind='up';w=top+jumpOf(m)}else if(allTop){kind='grind';w=top}else{kind='hold';w=top}
    res.push({sd,kind,w:Math.round(w*100)/100,top,sets,missing,e1:Math.max(...sets.map(x=>e1(loadOf(L.e,L.s,x.w),x.r)||0))})}
  if(!res.length)return {kind:'new',min,max};
  const weak=res.reduce((a,b)=>b.e1<a.e1?b:a);
  return Object.assign({},weak,{last:L,min,max,rpeMax,uni:!!L.e.uni,n:res.length})}
function pickMachine(exId){const ex=X(exId);if(!ex)return null;const ms=ex.mach.map(M).filter(m=>m&&!m.gone),gym=C().gym;
  for(const s of sessions()){const e=s.ex.find(e=>e.id===exId);if(e){const m=M(e.m);if(m&&!m.gone&&m.gym===gym)return m.id}}
  const here=ms.find(m=>m.gym===gym);if(here)return here.id;
  for(const s of sessions()){const e=s.ex.find(e=>e.id===exId);if(e&&M(e.m)&&!M(e.m).gone)return e.m}
  return ms[0]?ms[0].id:null}
function bestE1(e,s){const v=SIDES(e).map(sd=>Math.max(0,...e.sets.map(x=>pick(x,sd)).filter(x=>x&&x.r>0&&x.w!=null).map(x=>e1(loadOf(e,s,x.w),x.r)||0)));return Math.min(...v)}
function stall(exId,mId){const h=[];for(const s of sessions()){const e=s.ex.find(e=>e.id===exId&&e.m===mId&&!e.skip&&e.sets.some(x=>isDone(e,x)));if(e)h.push(bestE1(e,s));if(h.length>=4)break}
  if(h.length<4||!(h[3]>0))return false;return h.slice(0,3).every(v=>v<=h[3]*1.005)}
function weekSets(t0,t1){const out={};MUSCLES.forEach(m=>out[m]=0);
  for(const s of sessions()){if(s.start<t0||s.start>=t1)continue;for(const e of s.ex){if(e.skip)continue;const ex=X(e.id),n=e.sets.filter(x=>isDone(e,x)).length;if(!ex||!n)continue;
    if(ex.m1&&out[ex.m1]!=null)out[ex.m1]+=n;if(ex.m2&&ex.m2!==ex.m1&&out[ex.m2]!=null)out[ex.m2]+=n*.5}}return out}
function setsTxt(e){const one=x=>`${fw(x.w)}×${x.r}${x.rpe!=null?' @'+x.rpe:''}`;
  if(!e.uni)return e.sets.filter(x=>x&&x.r>0).map(one).join(', ');
  return ['L','R'].map(sd=>{const a=e.sets.map(x=>x[sd]).filter(x=>x&&x.r>0);return a.length?sd+' '+a.map(one).join(', '):''}).filter(Boolean).join(' · ')}
function chip(sg,m){if(!sg||sg.kind==='new')return '<span class="chip">New</span>';const u=unitOf(m)==='pin'?'pin ':'';
  return {up:`<span class="chip up">▲ ${u}${fw(sg.w)}</span>`,down:`<span class="chip">▼ ${u}${fw(sg.w)}</span>`}[sg.kind]||`<span class="chip">= ${u}${fw(sg.w)}</span>`}

// ---------------- UI framework ----------------
let tT=0;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>t.classList.remove('on'),2800)}
let ASK=null;
function openSheet(html){$('#sheet').innerHTML=html;$('#sw').hidden=false;$('#sheet').scrollTop=0}
function closeSheet(){$('#sw').hidden=true;$('#sheet').innerHTML='';ASK=null;if(typeof onSheetClose==='function'){const f=onSheetClose;onSheetClose=null;f()}}
let onSheetClose=null;
const shHead=t=>`<div class="sh-h"><h2>${t}</h2><button class="ib" data-a="close" aria-label="Close">${ICON.x}</button></div>`;
function ask(title,msg,yes,fn){openSheet(shHead(esc(title))+`<p class="meta">${esc(msg)}</p><div class="col"><button class="btn primary" data-a="yes">${esc(yes)}</button><button class="btn" data-a="close">Cancel</button></div>`);ASK=fn}
ACT.yes=()=>{const f=ASK;ASK=null;closeSheet();if(f)f()};
ACT.close=()=>closeSheet();
const seg=(a,cur,opts)=>`<div class="seg" role="group">${opts.map(([v,l])=>`<button data-a="${a}" data-v="${esc(v)}" class="${v===cur?'on':''}" aria-pressed="${v===cur}">${esc(l)}</button>`).join('')}</div>`;
const COLV=['var(--acc)','var(--ink)','var(--mut)','#F08C00','#0CA678','#D6336C'];
const cssv=n=>getComputedStyle(document.body).getPropertyValue(n).trim();
const colHex=k=>{const c=COLV[k%COLV.length];return c.startsWith('var(')?(cssv(c.slice(4,-1))||'#888'):c};
const figHtml=(id,h)=>`<div class="fig" id="${id}" style="height:${h||240}px"><svg aria-hidden="true"></svg><div class="tip" hidden></div></div>`;
function niceTicks(a,b,n){const raw=(b-a)/n,p=Math.pow(10,Math.floor(Math.log10(raw))),f=raw/p,st=(f<1.5?1:f<3?2:f<7?5:10)*p,out=[];for(let v=Math.ceil(a/st)*st;v<=b+1e-9;v+=st)out.push(+v.toFixed(6));return out}
function chart(id,arr,o){after.push(()=>{const fig=document.getElementById(id);if(fig)drawChart(fig,arr,o||{})})}
function drawChart(fig,arr,o){const svg=fig.querySelector('svg'),tip=fig.querySelector('.tip'),fmt=o.fmt||(v=>fw(r1(v)));
  const pts=arr.flatMap(a=>a.pts);if(!pts.length)return;let geo=[];
  const draw=()=>{const Wd=fig.clientWidth,H=fig.clientHeight;if(!Wd||!H)return;const pl=46,pr=14,pt=14,pb=26,nar=Wd<520,LN=cssv('--ln')||'#ddd',MU=cssv('--mut')||'#777',AC=colHex(0),CD=cssv('--card')||'#fff',IK=cssv('--ink')||'#111';
    let t0=Math.min(...pts.map(p=>p.t)),t1=Math.max(...pts.map(p=>p.t));if(t1-t0<DAY*2){t0-=DAY*2;t1+=DAY*2}
    let y0=Math.min(...pts.map(p=>p.v)),y1=Math.max(...pts.map(p=>p.v));if(o.zero){y0=Math.min(y0,0);y1=Math.max(y1,0)}
    (o.lines||[]).forEach(l=>{y0=Math.min(y0,l.v);y1=Math.max(y1,l.v)});if(o.y0!=null)y0=o.y0;if(o.y1!=null)y1=o.y1;
    if(y1-y0<1e-9){y0-=1;y1+=1}if(o.y0==null){const pd=(y1-y0)*.1;y0-=pd;y1+=pd}
    const XX=t=>pl+(t-t0)/(t1-t0)*(Wd-pl-pr),YY=v=>pt+(1-(v-y0)/(y1-y0))*(H-pt-pb);let g='';
    for(const v of niceTicks(y0,y1,nar?3:4)){const y=YY(v);g+=`<line x1="${pl}" x2="${Wd-pr}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${LN}"/><text x="${pl-8}" y="${(y+4).toFixed(1)}" text-anchor="end" fill="${MU}" font-size="12">${esc(fmt(v))}</text>`}
    (o.lines||[]).forEach(l=>{const y=YY(l.v).toFixed(1);g+=`<line x1="${pl}" x2="${Wd-pr}" y1="${y}" y2="${y}" stroke="${AC}" stroke-dasharray="4 4" stroke-width="1.5" opacity=".7"/><text x="${pl+4}" y="${(+y-5)}" text-anchor="start" fill="${AC}" font-size="12">${esc(l.label||'')}</text>`});
    const tk=nar?[t0,t1]:[t0,(t0+t1)/2,t1];tk.forEach((t,i)=>{g+=`<text x="${XX(t).toFixed(1)}" y="${H-6}" text-anchor="${i===0?'start':i===tk.length-1?'end':'middle'}" fill="${MU}" font-size="12">${esc(fS(t))}</text>`});
    geo=[];arr.forEach((a,k)=>{const col=colHex(k);const d=a.pts.map((p,j)=>(j?'L':'M')+XX(p.t).toFixed(1)+' '+YY(p.v).toFixed(1)).join(' ');
      g+=`<path d="${d}" fill="none" stroke="${col}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"${a.dash?' stroke-dasharray="6 5"':''}/>`;
      a.pts.forEach((p,j)=>{const x=XX(p.t),y=YY(p.v),last=j===a.pts.length-1;geo.push({x,y,p,a});
        g+=p.hollow?`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${last?4.5:3.2}" fill="${CD}" stroke="${col}" stroke-width="2"/>`:last?`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5" fill="${col}" stroke="${CD}" stroke-width="2"/>`:`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6" fill="${col}"/>`})});
    g+=`<circle class="hl" r="8" fill="none" stroke="${IK}" stroke-width="2" visibility="hidden"/>`;
    svg.setAttribute('viewBox',`0 0 ${Wd} ${H}`);svg.innerHTML=g;tip.hidden=true};
  const ro=new ResizeObserver(draw);ro.observe(fig);ROs.push(ro);draw();
  fig.onpointerdown=ev=>{const r=fig.getBoundingClientRect(),x=ev.clientX-r.left,y=ev.clientY-r.top;let b=null,bd=Infinity;
    for(const q of geo){const d=(q.x-x)**2+((q.y-y)**2)*.25;if(d<bd){bd=d;b=q}}if(!b)return;
    tip.hidden=false;tip.textContent=o.tip?o.tip(b.p,b.a):fS(b.p.t)+' · '+fmt(b.p.v);
    tip.style.left=Math.min(Math.max(b.x,90),r.width-90)+'px';tip.style.top=Math.max(b.y,34)+'px';
    const hl=svg.querySelector('.hl');if(hl){hl.setAttribute('cx',b.x);hl.setAttribute('cy',b.y);hl.setAttribute('visibility','visible')}}}
const legend=arr=>`<div class="leg">${arr.map((a,k)=>`<span><i style="background:${COLV[k%COLV.length]}"></i>${esc(a.name)}</span>`).join('')}</div>`;
const refLink=k=>{const r=REFS[k];if(!r)return '';return r.u?`<a class="ref" href="${esc(r.u)}" target="_blank" rel="noopener">${esc(r.c)}</a>`:`<span class="ref">${esc(r.c)}</span>`};
const pageHead=t=>`<div class="ph"><h1>${t}</h1></div>`;
const srcBtn=k=>REFS[k]?`<button class="src" data-a="ref" data-k="${k}">Source: ${esc(REFS[k].c.split(' \u00b7 ')[0])} \u203a</button>`:'';
// Every study cited passes the inclusion bar systematic reviews use (see the Research sheet); guidelines and notes are labeled as such.
const KIND={meta:'Meets study criteria',trial:'Meets study criteria',acute:'Meets study criteria',valid:'Meets study criteria',guide:'Official guideline, not a study',reg:'Regulator notice, not a study',ref:'Reference data, not a study',note:'Not a study'};
const refQual=k=>{const r=REFS[k];if(!r||!r.d)return '';const ok=['meta','trial','acute','valid'].includes(r.k);return `<p class="rq"><span class="rqk${ok?' ok':''}">${esc(KIND[r.k]||'')}</span> ${esc(r.d)}</p>`};
const refBox=k=>{const r=REFS[k];return r?`<div class="refbox"><b>${esc(r.t)}</b>${refQual(k)}<p>${esc(r.f)}</p>${refLink(k)}</div>`:''};

function render(){ROs.forEach(r=>r.disconnect());ROs=[];after=[];
  const V={train:vTrain,progress:vProgress,history:vHistory,settings:vSettings};let html='';
  try{html=(V[TAB]||vTrain)()}catch(e){console.error(e);html=`<div class="card"><h2>Something went wrong</h2><p class="meta">${esc(e&&e.message)}</p></div>`}
  $('#view').innerHTML=html;document.body.dataset.sec=TAB;
  $$('#tabs button').forEach(b=>b.setAttribute('aria-current',String(b.dataset.t===TAB)));
  const a=after;after=[];a.forEach(f=>{try{f()}catch(e){console.error(e)}});POST.forEach(f=>{try{f()}catch(e){console.error(e)}})}
const POST=[netUI];
ACT.tab=b=>{TAB=b.dataset.t;render();window.scrollTo(0,0)};

// ---------------- Train ----------------
// Workouts always alternate upper and lower, counted from the last one you actually did, so a bonus session, a swap,
// a rest day or a missed day shifts the days after it. No weekday is a planned rest: any day can be marked as one (S.sk).
// Only today and later days that aren't marked as rest are assumed to happen; a past day with nothing logged doesn't use up a turn.
const OPP={upper:'lower',lower:'upper'},PER_WK=3; // PER_WK: sessions of each type assumed for weekly set targets
const isRest=k=>!!(S.sk[k]&&!S.sk[k].deleted);
// Sundays were fixed rest days until this date, so older empty ones still read as rest.
const FREE_REST='2026-12-24',oldRest=k=>k<FREE_REST&&pY(k).getDay()===0;
function planFor(k){if(oldRest(k))return 'rest';const td=today();
  let lt=null,ld=null,bt=-Infinity;
  for(const s of sessions()){const d=ymd(new Date(s.start));if(d<k&&OPP[s.type]&&s.start>bt){bt=s.start;lt=s.type;ld=d}}
  if(S.draft&&OPP[S.draft.type]){const d=ymd(new Date(S.draft.start));if(d<k&&S.draft.start>bt){lt=S.draft.type;ld=d}}
  if(!lt){lt='lower';ld=k<td?k:td;const y=pY(ld);y.setDate(y.getDate()-1);ld=ymd(y)}
  let n=0;const x=pY(ld);x.setDate(x.getDate()+1);
  for(let d=ymd(x);d<k;x.setDate(x.getDate()+1),d=ymd(x))if(d>=td&&!isRest(d))n++;
  return n%2?lt:OPP[lt]}
const TN=t=>t==='upper'?'Upper':'Lower';
const usesBw=()=>[...C().days.upper,...C().days.lower].some(id=>X(id)&&X(id).bw);
const setupDone=()=>!usesBw()||!!latestBw();
function suppAdh(days){const sp=C().supps.length;if(!sp)return null;let t=0;for(let i=0;i<days;i++){const d=ymd(new Date(now()-i*DAY)),r=S.sx[d];if(r&&!r.deleted&&r.taken)t+=C().supps.filter(s=>r.taken[s.n]).length}return Math.round(t/(sp*days)*100)}
function suppRow(){const sp=C().supps;if(!sp.length)return '';const r=S.sx[today()],tk=(r&&!r.deleted&&r.taken)||{};
  return `<div class="qrow"><div class="qh"><b>Supplements</b><span class="meta">${suppAdh(14)}% last 2 weeks</span></div><div class="chips">${sp.map((s,i)=>`<button class="tog${tk[s.n]?' on':''}" data-a="supp" data-i="${i}" aria-pressed="${!!tk[s.n]}">${tk[s.n]?ICON.check:''}${esc(s.n)}</button>`).join('')}</div></div>`}
ACT.supp=b=>{const s=C().supps[+b.dataset.i];if(!s)return;const d=today(),r=clone(S.sx[d])||{id:d,date:d,taken:{}};if(r.deleted)r.taken={};r.taken=r.taken||{};r.taken[s.n]=!r.taken[s.n];delete r.deleted;upsert('sx',r);render()};
function targetTxt(sg,m){if(!sg||sg.kind==='new')return '<span class="tgt new">New</span>';const u=unitOf(m)==='pin'?'pin ':'';
  return {up:`<span class="tgt up">↑ ${u}${fw(sg.w)}</span>`,down:`<span class="tgt">↓ ${u}${fw(sg.w)}</span>`}[sg.kind]||`<span class="tgt">${u}${fw(sg.w)}</span>`}
// Locker number and code: stay on this device (never synced, backed up or sent to Claude) and clear each new day.
const LK='logbook.locker';
// On by default for a gym named College; the Profile switch overrides it for any gym.
const gymLk=g=>!!g&&(typeof g.lockers==='boolean'?g.lockers:/college/i.test(g.name||''));
const hasLockers=()=>gymLk(C().gyms.find(g=>g.id===C().gym));
function lockerGet(){try{const o=JSON.parse(localStorage.getItem(LK)||'null');if(o&&o.d===today()&&o.g===C().gym)return o}catch(e){}return {d:today(),g:C().gym,no:'',code:''}}
function lockerSet(o){try{if(!o.no&&!o.code)localStorage.removeItem(LK);else localStorage.setItem(LK,JSON.stringify(o))}catch(e){}}
const lkIn=(f,v,l)=>`<label class="fl">${l}<input class="in" data-in="lk" data-f="${f}" value="${esc(v)}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"></label>`;
function lockerCard(){if(!hasLockers())return '';const o=lockerGet();
  return `<div class="card lk"><div class="qh"><b>Locker</b><span class="meta">Optional · clears tomorrow</span></div><div class="g2">${lkIn('no',o.no,'Number')}${lkIn('code',o.code,'Code')}</div></div>`}
INP.lk=t=>{const o=lockerGet();o[t.dataset.f]=t.value.trim().slice(0,40);lockerSet(o)};
function lockerPill(){if(!hasLockers())return '';const o=lockerGet();if(!o.no&&!o.code)return '';return `<span class="lkp">Locker ${esc(o.no||'?')}${o.code?' · '+esc(o.code):''}</span>`}
let SEL=null;
function vTrain(){const t=new Date(),td=ymd(t);if(!SEL)SEL=td;const sd=pY(SEL),dw=sd.getDay(),isT=SEL===td,past=SEL<td,ss=sessions(),dayS=ss.filter(s=>ymd(new Date(s.start))===SEL),sk=isRest(SEL),plan=planFor(SEL);
  const nextOf=d=>{const x=pY(d);x.setDate(x.getDate()+1);return isRest(ymd(x))?'rest day':TN(planFor(ymd(x)))};
  const mon=weekStart(sd);let wk='';
  for(let i=0;i<7;i++){const x=new Date(mon.getFullYear(),mon.getMonth(),mon.getDate()+i),k=ymd(x),wd=x.getDay(),did=ss.filter(s=>ymd(new Date(s.start))===k),p=k===td&&S.draft?S.draft.type:isRest(k)?'rest':planFor(k);
    wk+=`<button class="wd${did.length?' done':''}${k===td?' today':''}${k===SEL?' sel':''}${p==='rest'?' off':''}" data-a="day" data-d="${k}" aria-label="${DOWL[wd]} ${MON[x.getMonth()]} ${x.getDate()}" aria-pressed="${k===SEL}"><small>${DOW[wd].slice(0,1)}</small><span>${did.length?ICON.check:p==='rest'?'Rest':TN(p).slice(0,1)}</span></button>`}
  const wkLabel=ymd(weekStart(t))===ymd(mon)?'This week':`${MON[mon.getMonth()]} ${mon.getDate()} – ${(()=>{const e=new Date(mon.getFullYear(),mon.getMonth(),mon.getDate()+6);return MON[e.getMonth()]+' '+e.getDate()})()}`;
  const when=isT?DOWL[dw]:`${DOWL[dw]}, ${MON[sd.getMonth()]} ${sd.getDate()}`+(past?' · past':' · coming up');
  const list=(tp)=>`<div class="card list"><div class="lh2"><span>${C().days[tp].length} exercises</span><span>Target</span></div>${C().days[tp].map(id=>{const e=X(id);if(!e)return '';const m=pickMachine(id),sg=m?suggest(id,m,past?pY(SEL).getTime()+12*3600e3:Infinity):{kind:'new'},st=!past&&m&&stall(id,m);return `<div class="li"><span class="grow">${esc(e.name)}${st?' <span class="stl">stalled</span>':''}</span>${targetTxt(sg,M(m))}</div>`}).join('')}</div>`;
  let main='',lkd=0;
  if(isT&&S.draft){const n=S.draft.ex.filter(e=>!e.skip&&e.sets.some(s=>isDone(e,s))).length;
    main=`<div class="lbl">${when}</div><h1>${TN(S.draft.type)} in progress</h1><p class="meta">${n} of ${S.draft.ex.length} exercises logged · started ${dur(now()-S.draft.start)} ago</p><button class="btn primary big" data-a="resume">Resume workout</button><div class="links"><button class="lnk" data-a="start" data-t="${OPP[S.draft.type]}">Do ${TN(OPP[S.draft.type])} instead</button><button class="lnk" data-a="rest-day" data-d="${td}">Take a rest day</button></div>${lockerCard()}`;lkd=1}
  else if(dayS.length){const s=dayS[0];main=`<div class="lbl">${when}</div><h1>${isT?'Done for today':TN(s.type)+' done'}</h1><p class="meta">${TN(s.type)} · ${dur(s.end-s.start)} · ${s.ex.reduce((a,e)=>a+e.sets.length,0)} sets.${isT?' Nice work.':''}</p><button class="btn wide" data-a="hs" data-id="${esc(s.id)}">View workout</button>${isT?`<p class="meta">Tomorrow: ${nextOf(SEL)}.</p>`:''}`}
  else if(sk||plan==='rest'){const nx=nextOf(SEL);main=`<div class="lbl">${when}</div><h1>Rest day</h1><p class="meta">${isT?`Enjoy the break. Tomorrow: ${nx}.`:past?'You rested this day.':'You’ve marked this day as rest. Your workouts carry on after it.'}</p>${sk?`<button class="btn wide" data-a="unrest-day" data-d="${SEL}">${isT?'Train today instead':'Undo rest day'}</button>`:''}`}
  else{const other=plan==='upper'?'lower':'upper';
    if(isT){main=`<div class="lbl">${when}</div><h1>${TN(plan)} day</h1><button class="btn primary big" data-a="start" data-t="${plan}">Start ${TN(plan)}</button><div class="links"><button class="lnk" data-a="rest-day" data-d="${SEL}">Take a rest day</button><button class="lnk" data-a="start" data-t="${other}">Do ${TN(other)} instead</button></div>${lockerCard()}${list(plan)}`;lkd=1}
    else if(past)main=`<div class="lbl">${when}</div><h1>${TN(plan)} day</h1><p class="meta">Nothing logged for this day.</p><button class="btn primary big" data-a="log-past" data-d="${SEL}" data-t="${plan}">Log this workout<small>Fill in what you did that day</small></button>${list(plan)}<div class="links"><button class="lnk" data-a="rest-day" data-d="${SEL}">Mark as rest day</button><button class="lnk" data-a="log-past" data-d="${SEL}" data-t="${other}">Log ${TN(other)} instead</button></div>`;
    else main=`<div class="lbl">${when}</div><h1>${TN(plan)} day</h1>${list(plan)}<div class="links"><button class="lnk" data-a="start" data-t="${plan}">Start it now</button><button class="lnk" data-a="rest-day" data-d="${SEL}">Make it a rest day</button></div><p class="meta">Targets update after each workout you log.</p>`}
  const rv=(dw===0||dw===1)&&isT?`<button class="qrow tl" data-a="review"><div class="qh"><b>Weekly review</b><span class="meta">Your ${dw===0?'week':'last week'} at a glance ${ICON.chev}</span></div></button>`:'';
  return `<div class="ph sm"><span class="wordmark">Logbook</span><button class="net" data-a="net" hidden></button></div>${moveBanner()}${setupDone()?'':`<button class="banner" data-a="tab" data-t="settings"><span class="grow"><b>Add your bodyweight</b><br><small>In Settings, so pull-ups show your total load</small></span>${ICON.chev}</button>`}
  <div class="wkh"><button class="ib" data-a="wk" data-d="-1" aria-label="Previous week">${ICON.back}</button><span class="grow">${wkLabel}</span>${isT?'':'<button class="lnk" data-a="day-today">Today</button>'}<button class="ib" data-a="wk" data-d="1" aria-label="Next week">${ICON.chev}</button></div>
  <div class="week2" aria-label="Pick a day">${wk}</div>${isT?atGym():''}${main}${isT&&!lkd?lockerCard():''}
  ${isT&&(C().supps.length||rv)?`<div class="card quick">${suppRow()}${rv}</div>`:''}`}
// Inside Claude only: point to the home-screen app and copy the backup for it in one tap.
const APP_URL='https://arjun208shah-oss.github.io/planner/logbook/';
function moveBanner(){if(!window.claude)return '';let hid=false;try{hid=!!localStorage.getItem('logbook.moveHidden')}catch(e){}if(hid)return '';
  return `<div class="banner mv"><span class="grow"><b>Moving to the home-screen app?</b><br><small>1. Add <a href="${APP_URL}">${APP_URL.replace('https://','')}</a> to your home screen from Safari.<br>2. Tap Copy backup here.<br>3. Open the app from its icon and tap Paste.</small></span><span class="mvb"><button class="btn sm primary" data-a="move-copy">Copy backup</button><button class="lnk" data-a="move-hide">Hide</button></span></div>`}
ACT['move-copy']=()=>{const j=backupJson();try{navigator.clipboard.writeText(j).then(()=>toast('Backup copied. Open Logbook from your home screen and tap Paste.'),()=>showJson(j))}catch(e){showJson(j)}};
ACT['move-hide']=()=>{try{localStorage.setItem('logbook.moveHidden','1')}catch(e){}render()};
ACT.day=b=>{SEL=b.dataset.d;render()};
ACT.wk=b=>{const d=pY(SEL||today());d.setDate(d.getDate()+7*(+b.dataset.d));SEL=ymd(d);render()};
ACT['day-today']=()=>{SEL=today();render()};
ACT['rest-day']=b=>{const d=(b&&b.dataset.d)||today(),dr=d===today()&&S.draft,go=()=>{if(dr){S.draft=null;saveDraft(true)}upsert('sk',{id:d,date:d});render()};
  if(dr&&draftHasSets())ask('Take a rest day?',`Your ${TN(S.draft.type)} workout has sets logged. Taking a rest day discards them.`,'Discard and rest',go);else go()};
ACT['unrest-day']=b=>{removeItem('sk',(b&&b.dataset.d)||today());render()};
ACT['log-past']=b=>{const d=b.dataset.d,t=b.dataset.t,st=pY(d).getTime()+12*3600e3;
  const s={id:rid(),type:t,start:st,end:st+3600e3,gym:C().gym,bw:bwAt(d),cur:0,isNew:true,ex:C().days[t].filter(X).map(id=>{const e=mkEntry(id);prefill(e,st);return e})};
  if(isRest(d))removeItem('sk',d);openWo('edit',s)};


// ---------------- workout ----------------
const blankSet=e=>e.uni?{L:{w:null,r:null,rpe:null,ok:null},R:{w:null,r:null,rpe:null,ok:null}}:{w:null,r:null,rpe:null,ok:null};
function prefill(e,before){const sg=e.m?suggest(e.id,e.m,before):{kind:'new'},w=sg.kind==='new'?null:sg.w;
  for(const s of e.sets)for(const sd of SIDES(e)){const x=pick(s,sd);if(!(x.r>0))x.w=w}}
function mkEntry(id){const ex=X(id),n=ex.sets!=null?ex.sets:C().settings.sets,e={id,name:ex.name,uni:false,bwx:!!ex.bw,m:pickMachine(id),skip:false,sets:[]};e.uni=uniOf(id,e.m);
  for(let i=0;i<n;i++)e.sets.push(blankSet(e));prefill(e);return e}
const draftHasSets=()=>!!S.draft&&S.draft.ex.some(e=>e.sets.some(s=>isDone(e,s)));
function startWorkout(type){if(isRest(today()))removeItem('sk',today());S.draft={id:rid(),type,start:now(),gym:C().gym,bw:latestBw(),restEnd:0,cur:0,ex:C().days[type].filter(X).map(mkEntry)};saveDraft(true);openWo('draft')}
// Nothing logged yet: switch straight away. Otherwise ask before throwing sets away.
ACT.start=b=>{const t=b.dataset.t;if(draftHasSets())ask('Start a new workout?',`Your ${TN(S.draft.type)} workout has sets logged. Starting ${TN(t)} discards them.`,'Discard and start',()=>startWorkout(t));else startWorkout(t)};
// Keep an unfinished workout in step with its day's exercise list: adds, removes, reorders and renames.
// Logged sets are never touched, so an exercise removed from the day stays in this workout if it has any.
// Exercises added to just this workout (e.extra) keep their place, and ones swapped out (d.out) stay out.
function setEx(d,next){const old=d.ex,cur=old[d.cur||0];
  if(d.prl){const o={};for(const k in d.prl){const [i,...rest]=k.split('-'),j=next.indexOf(old[+i]);if(j>=0)o[[j,...rest].join('-')]=d.prl[k]}d.prl=o}
  const at=next.indexOf(cur);d.cur=at>=0?at:Math.min(d.cur||0,next.length-1);d.ex=next}
const hasSets=e=>e.sets.some(x=>isDone(e,x));
function syncDraft(){const d=S.draft;if(!d||!C().days[d.type])return;const old=d.ex,out=d.out||[],ids=C().days[d.type].filter(id=>X(id)&&!out.includes(id));
  const next=ids.map(id=>old.find(e=>e.id===id)||mkEntry(id));
  old.forEach((e,i)=>{if(next.includes(e)||!(e.extra||hasSets(e)))return;let k=i-1;while(k>=0&&!next.includes(old[k]))k--;next.splice(k<0?0:next.indexOf(old[k])+1,0,e)});
  if(!next.length)return;let ch=next.length!==old.length||next.some((e,i)=>e!==old[i]);
  for(const e of next){const x=X(e.id);if(x&&e.name!==x.name){e.name=x.name;ch=true}}
  if(!ch)return;setEx(d,next);saveDraft(true)}
function newExercise(name,uni,m1,gym){const c=C(),id='x_'+rid(),mid='m_'+rid();
  c.ex[id]={id,name,uni,bw:false,repMin:null,repMax:null,sets:null,m1,m2:'',mach:[mid]};c.mach[mid]={id:mid,ex:id,name:'',gym,unit:'lbs',step:5,add:[],notes:''};
  if(gym!==c.gym)ensureGym(c,c.gym);return id}
// Add or swap from inside a workout, live or finished. AX.swap: replace the exercise on screen.
let AX=null;
function addSheet(swap){if(!W)return;const c=C(),cur=W.ex[W.cur],inn=new Set(W.ex.map(e=>e.id)),keep=swap&&hasSets(cur);AX={swap};
  const other=W.type==='upper'?'lower':'upper',all=Object.keys(c.ex).filter(id=>!inn.has(id)),grp=[[TN(W.type)+' day',c.days[W.type]],[TN(other)+' day',c.days[other]]],used=new Set(grp.flatMap(g=>g[1]));
  grp.push(['Not in your plan',all.filter(id=>!used.has(id))]);
  let list=grp.map(([l,ids])=>[l,ids.filter(id=>all.includes(id))]).filter(g=>g[1].length);
  if(swap){const m1=(X(cur.id)||{}).m1,same=m1?all.filter(id=>X(id).m1===m1):[];if(same.length)list=[['Also trains '+m1.toLowerCase(),same],...list.map(([l,ids])=>[l,ids.filter(id=>!same.includes(id))]).filter(g=>g[1].length)]}
  openSheet(shHead(swap?'Swap exercise':'Add exercise')+`<p class="meta">${swap?(keep?`${esc(cur.name)} has sets logged, so it stays and the new one goes after it.`:`Replaces ${esc(cur.name)} in this workout. Your plan stays the same.`):`Goes right after ${esc(cur.name)}. Picking one from the list doesn’t change your plan.`}</p>
  ${list.map(([l,ids])=>`<h3>${esc(l)}</h3>${ids.map(id=>`<button class="li tl" data-a="ax-pick" data-id="${esc(id)}"><span class="grow">${esc(X(id).name)}</span><span class="meta">${esc(X(id).m1||'')}</span></button>`).join('')}`).join('')}
  <h3>Something new</h3><label class="fl">Name<input class="in" id="nName" placeholder="e.g. Hip thrust"></label><label class="fl">Main muscle<select class="in" id="nM1">${mOpts('')}</select></label><label class="tg"><input type="checkbox" id="nUni"><span>One arm at a time</span></label><label class="tg"><input type="checkbox" id="nKeep"${swap?'':' checked'}><span>Keep it in my ${TN(W.type)} day too</span></label><button class="btn primary wide" data-a="ax-new">${swap?'Swap it in':'Add'}</button>`)}
function placeEx(id,plan){const cur=W.ex[W.cur],swap=AX&&AX.swap&&!hasSets(cur),e=mkEntry(id);
  if(WM==='edit'){const m=X(id).mach.map(M).find(m=>m&&!m.gone&&m.gym===W.gym);if(m)e.m=m.id;e.uni=uniOf(id,e.m);e.sets=e.sets.map(()=>blankSet(e));prefill(e,W.start)}
  if(plan){const a=C().days[W.type];let k=W.cur;while(k>=0&&!a.includes(W.ex[k].id))k--;a.splice(k<0?0:a.indexOf(W.ex[k].id)+1,0,id);saveConfig()}else e.extra=true;
  const next=W.ex.slice(),i=W.cur;if(swap){next[i]=e;if(!cur.extra)W.out=(W.out||[]).concat(cur.id)}else next.splice(i+1,0,e);
  W.out=(W.out||[]).filter(x=>x!==id);setEx(W,next);W.cur=next.indexOf(e);AX=null;cancelAdv();if(WM==='draft')saveDraft(true);closeSheet();renderWo();toast((swap?'Swapped in ':'Added ')+e.name)}
ACT['ax-add']=()=>addSheet(false);ACT['ax-swap']=()=>addSheet(true);
ACT['ax-pick']=b=>placeEx(b.dataset.id,false);
ACT['ax-new']=()=>{const n=$('#nName').value.trim();if(!n){toast('Give it a name');return}const keep=$('#nKeep').checked,id=newExercise(n,$('#nUni').checked,$('#nM1').value,WM==='edit'?W.gym||C().gym:C().gym);saveConfig();placeEx(id,keep)};
ACT['ax-rm']=()=>{const e=W.ex[W.cur];if(!e||!e.extra||hasSets(e)||W.ex.length<2)return;setEx(W,W.ex.filter(x=>x!==e));cancelAdv();if(WM==='draft')saveDraft(true);renderWo();toast('Removed '+e.name)};
ACT.resume=()=>{syncDraft();openWo('draft')};
let TT=0;
function openWo(mode,obj){WM=mode;W=mode==='edit'?obj:S.draft;if(!W)return;if(!(W.cur>=0))W.cur=0;$('#wo').hidden=false;document.body.classList.add('lock');renderWo();clearInterval(TT);TT=setInterval(tick,500)}
function closeWo(){cancelAdv();$('#wo').hidden=true;$('#wo').innerHTML='';document.body.classList.remove('lock');W=null;clearInterval(TT);render()}
ACT['wo-close']=()=>{if(W&&W.isNew&&W.ex.some(e=>e.sets.some(x=>SIDES(e).some(sd=>{const y=pick(x,sd);return y&&y.r>0}))))ask('Leave without saving?','The sets you entered for this day won’t be saved.','Leave',()=>closeWo());else closeWo()};
const before=()=>WM==='edit'?W.start:Infinity;
function renderWo(){if(!W)return;const el=$('#wo'),edit=WM==='edit',i=Math.min(Math.max(W.cur||0,0),W.ex.length-1);W.cur=i;
  const n=W.ex.filter(x=>!x.skip&&x.sets.some(s=>isDone(x,s))).length,last=i===W.ex.length-1;
  el.innerHTML=`<div class="wo-top"><button class="ib" data-a="wo-close" aria-label="Close workout">${ICON.back}</button><div class="wo-h"><b>${edit?(W.isNew?'Log · ':'Edit · '):''}${TN(W.type)}</b><span id="woTime">${edit?esc(fS(W.start)):clock(now()-W.start)}</span></div>${edit?'<button class="btn sm primary" data-a="save-edit">Save</button>':'<button class="btn sm" data-a="finish">Finish</button>'}</div>
  <div class="wo-prog"><button class="lnk" data-a="wo-list">Exercise ${i+1} of ${W.ex.length} ▾</button><button class="lnk adx" data-a="ax-add">${ICON.plus}Add</button><button class="net" data-a="net" hidden></button>${edit?'':lockerPill()}<span class="meta">${n} logged</span></div><div class="pbar"><i style="width:${(i+1)/W.ex.length*100}%"></i></div>
  <div class="wo-body" id="woBody">${exCard(W.ex[i],i)}</div>
  <div class="wo-nav"><div class="rest" id="rest" hidden><span>Rest</span><b id="restT">3:00</b><button class="btn sm" data-a="rest-add">+30s</button><button class="btn sm ghost" data-a="rest-skip">Skip</button></div>
  <div class="row"><button class="btn" data-a="wo-prev"${i===0?' disabled':''} aria-label="Previous exercise">${ICON.back}</button><button class="btn primary grow nx" data-a="wo-next">${last?(edit?'Save changes':'Finish workout'):'Next: '+esc(W.ex[i+1].name)}</button></div></div>`;
  el.scrollTop=0;tick();netUI()}
function rerenderCard(){const b=$('#woBody');if(!(b&&W))return renderWo();b.innerHTML=exCard(W.ex[W.cur],W.cur);const m=$('.wo-prog .meta');if(m)m.textContent=W.ex.filter(x=>!x.skip&&x.sets.some(s=>isDone(x,s))).length+' logged'}
ACT['wo-next']=()=>{if(!W)return;cancelAdv();if(W.cur>=W.ex.length-1){if(WM==='edit')ACT['save-edit']();else ACT.finish();return}W.cur++;if(WM==='draft')saveDraft();renderWo()};
ACT['wo-prev']=()=>{cancelAdv();if(!W||W.cur<=0)return;W.cur--;if(WM==='draft')saveDraft();renderWo()};
ACT['wo-list']=()=>{openSheet(shHead('Exercises')+W.ex.map((e,i)=>{const n=e.sets.filter(s=>isDone(e,s)).length;return `<button class="li tl" data-a="wo-go" data-i="${i}"><span class="grow">${i===W.cur?'<b>':''}${esc(e.name)}${i===W.cur?'</b>':''}</span><span class="meta">${e.skip?'Skipped':n?n+' of '+e.sets.length+' sets':''}</span>${n&&!e.skip&&n>=e.sets.length?'<span class="okc">'+ICON.check+'</span>':''}</button>`}).join('')+`<button class="btn wide" data-a="ax-add" style="margin-top:14px">${ICON.plus} Add exercise</button>`)};
ACT['wo-go']=b=>{cancelAdv();W.cur=+b.dataset.i;closeSheet();if(WM==='draft')saveDraft();renderWo()};
function targetLine(sg,m,e){const u=unitOf(m),WW=w=>u==='pin'?'pin '+fw(w):fw(w)+(e.bwx?' lbs added':' lbs');
  if(sg.kind==='new')return `<div class="target"><b>First time on this machine</b><span>Find a weight you can do for ${sg.min}–${sg.max} reps.</span><button class="lnk" data-a="why">Why?</button></div>`;
  const reps=sg.sets.map(x=>x.r).join(' & ');
  const t={up:['up','Go up to '+WW(sg.w),`You hit ${sg.max} on every set${sg.missing?'':' at RPE '+sg.rpeMax+' or lower'}.`],grind:['','Stay at '+WW(sg.w),`You hit ${sg.max}, but it was a grind. Own it first.`],
    hold:['','Stay at '+WW(sg.w),`Beat ${reps} reps. Aim for ${sg.max}.`],down:['down','Drop to '+WW(sg.w),`A set fell below ${sg.min} reps last time.`]}[sg.kind];
  return `<div class="target ${t[0]}"><b>${esc(t[1])}</b><span>${esc(t[2])}${sg.uni&&sg.n>1?' Based on your weaker side.':''}</span><button class="lnk" data-a="why">Why?</button></div>`}
function totTxt(e){const bw=(W&&W.bw)||latestBw(),w=num(e.sets[0]&&pick(e.sets[0],null)&&e.sets[0].w)||0;return bw?`Total load: ${fw(bw)} bodyweight + ${fw(w)} = ${fw(bw+w)} lbs`:'Log your bodyweight in Settings to see total load.'}
function exCard(e,i){const ex=X(e.id)||{name:e.name,mach:[]},m=M(e.m),u=unitOf(m);
  if(e.skip)return `<div class="exf"><h2>${esc(e.name)}</h2><p class="meta">Skipped for today.</p><button class="btn" data-a="unskip" data-i="${i}">Undo skip</button></div>`;
  const ms=ex.mach.map(M).filter(x=>x&&(!x.gone||x.id===e.m)).sort(hereFirst);
  const opts=ms.map(x=>`<option value="${esc(x.id)}"${x.id===e.m?' selected':''}>${esc(mLabel(x))}${x.name&&x.gym!==C().gym?' · '+esc(gymName(x.gym)):''}</option>`).join('')+'<option value="__new">+ New machine…</option>';
  const L=e.m?lastEntry(e.id,e.m,before()):null,sg=e.m?suggest(e.id,e.m,before()):{kind:'new',min:RR(ex).min,max:RR(ex).max},st=e.m&&WM==='draft'&&stall(e.id,e.m);
  const rows=e.sets.map((s,si)=>SIDES(e).map(sd=>{const x=pick(s,sd),ph=L&&L.e.sets[si]?pick(L.e.sets[si],sd):null,att=`data-i="${i}" data-s="${si}" data-sd="${sd||''}"`,on=vis(x);
    return `<div class="srow${on?' ok':''}">${on&&W&&W.prl&&W.prl[i+'-'+si+'-'+(sd||'')]?'<i class="prc">PR</i>':''}<span class="sn">${si+1}${sd?`<em>${sd}</em>`:''}</span>
    <input class="wt" inputmode="decimal" enterkeyhint="done" aria-label="Weight, set ${si+1}${sd?' '+sd:''}" data-in="set" data-f="w" ${att} value="${x.w==null?'':esc(fw(x.w))}" placeholder="${u==='pin'?'pin':'lbs'}">
    <button class="stp" data-a="rstep" data-d="-1" ${att} aria-label="One fewer rep">−</button><input class="rp" inputmode="numeric" pattern="[0-9]*" enterkeyhint="done" aria-label="Reps, set ${si+1}${sd?' '+sd:''}" data-in="set" data-f="r" ${att} value="${x.r==null?'':esc(x.r)}" placeholder="${ph&&ph.r?esc(ph.r):'reps'}"><button class="stp" data-a="rstep" data-d="1" ${att} aria-label="One more rep">+</button>
    <button class="chk${on?' on':''}" data-a="chk" ${att} aria-label="${on?'Undo set':'Complete set'}" aria-pressed="${on}">${ICON.check}</button></div>
    ${on?`<div class="rpe-row"><span>Effort</span>${[6,7,8,9,9.5,10].map(v=>`<button class="rc${x.rpe===v?' on':''}" data-a="rc" data-v="${v}" ${att}>${v}</button>`).join('')}</div>`:''}`}).join('')).join('');
  return `<div class="exf"><div class="ex-h"><h2>${esc(e.name)}</h2>${e.uni?'<span class="tag">One arm</span>':''}</div>
  <div class="mrow"><select class="msel" data-c="mach" data-i="${i}" aria-label="Machine">${opts}</select><button class="ib" data-a="mset" data-i="${i}" aria-label="Machine settings">${ICON.gear}</button></div>
  ${m&&m.notes?`<p class="meta note">${esc(m.notes)}</p>`:''}${targetLine(sg,m,e)}
  ${L?`<p class="meta">Last time (${esc(fS(L.s.start))}): ${esc(setsTxt(L.e))}</p>`:''}
  ${st?`<div class="stall">Stalled for 3 sessions. <button class="lnk" data-a="stall-why">What to try</button></div>`:''}
  <div class="sets"><div class="sh"><span>Set</span><span>${e.bwx?'+ lbs':u==='pin'?'Pin':'lbs'}</span><span class="c3">Reps</span><span>Done</span></div>${rows}</div>
  ${e.bwx?`<p class="meta" id="tot${i}">${esc(totTxt(e))}</p>`:''}
  <div class="ex-f"><button class="lnk" data-a="addset" data-i="${i}">+ Add set</button>${e.sets.length>1?`<button class="lnk" data-a="rmset" data-i="${i}">Remove set</button>`:''}<span class="grow"></span><button class="lnk" data-a="ax-swap">Swap</button><button class="lnk" data-a="pain" data-i="${i}">Pain</button>${e.extra&&!hasSets(e)?'<button class="lnk" data-a="ax-rm">Remove</button>':`<button class="lnk" data-a="skip" data-i="${i}">Skip</button>`}</div></div>`}
const setRef=b=>{const e=W.ex[+b.dataset.i],si=+b.dataset.s,sd=b.dataset.sd||null;return {e,si,sd,x:pick(e.sets[si],sd),q:`[data-i="${b.dataset.i}"][data-s="${si}"][data-sd="${sd||''}"]`}};
INP.set=t=>{if(!W)return;cancelAdv();const {e,si,sd,x}=setRef(t);
  if(t.dataset.f==='w'){const old=x.w;x.w=num(t.value);
    const sync=(y,sel)=>{if(!(y.r>0)&&(y.w===old||y.w==null)){y.w=x.w;const inp=$(sel);if(inp)inp.value=x.w==null?'':fw(x.w)}};
    for(let j=si+1;j<e.sets.length;j++)sync(pick(e.sets[j],sd),`#wo input[data-f="w"][data-i="${t.dataset.i}"][data-s="${j}"][data-sd="${sd||''}"]`);
    if(sd==='L')sync(e.sets[si].R,`#wo input[data-f="w"][data-i="${t.dataset.i}"][data-s="${si}"][data-sd="R"]`);
    if(e.bwx){const tt=$('#tot'+t.dataset.i);if(tt)tt.textContent=totTxt(e)}}
  else{const r=parseInt(t.value,10);x.r=isFinite(r)&&r>0?r:null}
  if(WM==='draft')saveDraft()};
function startRest(){if(!W||WM!=='draft')return;W.restEnd=now()+(C().settings.rest||180)*1000;restDone=false;tick()}
let ADV=0;const cancelAdv=()=>{clearTimeout(ADV);ADV=0};
const allChecked=e=>e.sets.every(s=>SIDES(e).every(sd=>vis(pick(s,sd))));
function autoAdv(ms){cancelAdv();if(!W||WM!=='draft')return;const i=W.cur;if(i>=W.ex.length-1||!allChecked(W.ex[i]))return;
  ADV=setTimeout(()=>{ADV=0;if(W&&W.cur===i&&$('#sw').hidden){W.cur++;saveDraft();renderWo();toast('Next up: '+W.ex[W.cur].name)}},ms)}
ACT.chk=b=>{const {x,q}=setRef(b);cancelAdv();
  if(vis(x)){x.ok=false;prUnset(b)}else{const ri=$('#wo input[data-f="r"]'+q),wi=$('#wo input[data-f="w"]'+q);const r=num(ri&&ri.value)||num(ri&&ri.placeholder);
    if(!(r>0)){toast('Enter your reps first');if(ri)ri.focus();return}x.r=Math.round(r);if(wi)x.w=num(wi.value);x.ok=true;startRest();prLive(b)}
  rerenderCard();if(WM==='draft')saveDraft();if(x.ok)autoAdv(3500)};
ACT.rstep=b=>{const {e,si,sd,x,q}=setRef(b),ri=$('#wo input[data-f="r"]'+q);const pv=si>0?pick(e.sets[si-1],sd):null;const base=num(ri.value)!=null?num(ri.value):(num(ri.placeholder)||(pv&&pv.r)||0);x.r=Math.max(1,base+(+b.dataset.d));ri.value=x.r;if(WM==='draft')saveDraft()};
ACT.rc=b=>{const {x,q}=setRef(b),v=+b.dataset.v;x.rpe=x.rpe===v?null:v;$$('#wo button.rc'+q).forEach(c=>c.classList.toggle('on',+c.dataset.v===x.rpe));if(WM==='draft')saveDraft();if(ADV)autoAdv(700)};
let AC=null,restDone=false;
// ---------- PR moments ----------
// A PR is a real best on this machine (same side for one-arm moves), compared with every earlier session:
// heaviest load ever, best estimated 1RM (Epley), or most reps at that load or heavier. The first session on a machine sets the baseline.
function prHist(e,sd,t,skipId){const out=[];
  for(const s of sessions()){if(s.id===skipId||s.start>=t)continue;
    for(const x of s.ex){if(x.id!==e.id||x.m!==e.m||x.skip)continue;
      for(const set of x.sets){const v=pick(set,sd);if(v&&v.r>0&&v.w!=null&&v.ok!==false)out.push({L:loadOf(x,s,v.w),r:v.r,w:v.w,t:s.start})}}}
  return out}
function prJudge(hist,cand){if(!hist.length||!cand)return null;
  const top=Math.max(...hist.map(a=>a.L)),best=Math.max(...hist.map(a=>e1(a.L,a.r)||0)),E=e1(cand.L,cand.r)||0,atLeast=hist.filter(a=>a.L>=cand.L);
  if(cand.L>top){const h=hist.find(a=>a.L===top);return {kind:'top',prev:top,prevW:h.w,prevT:h.t}}
  const reps=Math.max(0,...atLeast.map(a=>a.r));if(atLeast.length&&cand.r>reps)return {kind:'reps',prev:reps};
  if(E>best+.05)return {kind:'e1',val:E,prev:best};
  return null}
const prUnit=(e,w,m)=>unitOf(m)==='pin'?'pin '+fw(w):(e.bwx?(w>0?'+':'')+fw(w)+' lbs':fw(w)+' lbs');
function prLine(p){const m=M(p.m),u=unitOf(m)==='pin'?'':' lbs';
  return p.kind==='top'?`${prUnit(p,p.w,m)} × ${p.r} · heaviest ever (was ${p.bwx?'+'+fw(p.prevW)+u:fw(p.prevW)+u})`
    :p.kind==='e1'?`${prUnit(p,p.w,m)} × ${p.r} · est. 1RM ${Math.round(p.val)}${u} (+${Math.max(1,Math.round(p.val-p.prev))})`
    :`${p.r} reps at ${prUnit(p,p.w,m)} · best was ${p.prev}`}
// Live check when a set is ticked during a workout. Earlier sets in this workout count, so set 2 only fires if it beats set 1.
function prLive(b){if(!W||WM!=='draft')return;const {e,si,sd,x}=setRef(b);if(!e||!e.m||!x||!(x.r>0)||x.w==null)return;
  const hist=prHist(e,sd,W.start,W.id);if(!hist.length)return;
  e.sets.forEach((set,j)=>{const y=pick(set,sd);if(j!==si&&y&&y.ok===true&&y.r>0&&y.w!=null)hist.push({L:loadOf(e,W,y.w),r:y.r,w:y.w,t:W.start})});
  const p=prJudge(hist,{L:loadOf(e,W,x.w),r:x.r});if(!p)return;
  W.prl=W.prl||{};W.prl[b.dataset.i+'-'+si+'-'+(sd||'')]=p.kind;saveDraft();rerenderCard();
  const info=Object.assign({id:e.id,name:e.name,m:e.m,sd,w:x.w,r:x.r,bwx:!!e.bwx},p);
  if(p.kind==='top')prBig(info);else prSmall(info)}
function prUnset(b){if(!W||!W.prl)return;const {si,sd}=setRef(b);delete W.prl[b.dataset.i+'-'+si+'-'+(sd||'')]}
function prChime(){try{ensureAudio();if(!AC)return;const t=AC.currentTime;[[660,0],[880,.12],[1320,.24]].forEach(([f,d])=>{const o=AC.createOscillator(),g=AC.createGain();o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(.0001,t+d);g.gain.exponentialRampToValueAtTime(.25,t+d+.02);g.gain.exponentialRampToValueAtTime(.0001,t+d+.35);o.connect(g).connect(AC.destination);o.start(t+d);o.stop(t+d+.4)})}catch(e){}}
let PRT=0;
function prBig(p){const el=document.createElement('div');el.className='prm';el.setAttribute('role','status');el.dataset.a='pr-close';
  el.innerHTML=`<div class="prm-in"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="48" class="prm-t"/><circle cx="60" cy="60" r="48" class="prm-a"/></svg><b class="prm-pr">PR</b>
  <h2>Heaviest ever</h2><p class="prm-ex">${esc(p.name)}${p.sd?' · '+p.sd:''}</p><p class="prm-n">${esc(prUnit(p,p.w,M(p.m)))} × ${p.r}</p><p class="meta">Up from ${esc(prUnit(p,p.prevW,M(p.m)))} · ${esc(fD(p.prevT))}</p><small class="meta">Tap to keep going</small></div>`;
  document.querySelectorAll('.prm').forEach(x=>x.remove());$('#wo').appendChild(el);prChime();clearTimeout(PRT);PRT=setTimeout(()=>el.classList.add('out'),3200);setTimeout(()=>el.remove(),3700)}
function prSmall(p){const el=document.createElement('div');el.className='prb';el.setAttribute('role','status');
  el.innerHTML=`<b>PR</b><span><strong>${esc(p.name)}${p.sd?' · '+p.sd:''}</strong><br>${esc(prLine(p))}</span>`;
  document.querySelectorAll('.prb').forEach(x=>x.remove());$('#wo').appendChild(el);setTimeout(()=>el.classList.add('out'),2600);setTimeout(()=>el.remove(),3000)}
ACT['pr-close']=()=>{document.querySelectorAll('.prm').forEach(x=>x.remove())};
// Final list for the saved workout: each exercise/side's best set compared with all earlier sessions.
function sessionPRs(s){const out=[];
  for(const e of s.ex){if(e.skip||!e.m)continue;
    for(const sd of SIDES(e)){const hist=prHist(e,sd,s.start,s.id);if(!hist.length)continue;let bestP=null;
      const sets=e.sets.map(set=>pick(set,sd)).filter(v=>v&&v.r>0&&v.w!=null&&v.ok!==false);
      const rank={top:3,reps:2,e1:1};
      for(const v of sets){const p=prJudge(hist,{L:loadOf(e,s,v.w),r:v.r});if(p&&(!bestP||rank[p.kind]>rank[bestP.kind]||(p.kind===bestP.kind&&loadOf(e,s,v.w)*(1+v.r/30)>bestP.L*(1+bestP.r/30))))bestP=Object.assign({id:e.id,name:e.name,m:e.m,sd,w:v.w,r:v.r,L:loadOf(e,s,v.w),bwx:!!e.bwx},p)}
      if(bestP)out.push(bestP)}}
  return out}
function ensureAudio(){try{if(!AC){const A=window.AudioContext||window.webkitAudioContext;if(A)AC=new A()}if(AC&&AC.state==='suspended')AC.resume()}catch(e){}}
function beep(){try{if(!AC)return;const t=AC.currentTime;[0,.25,.5].forEach(d=>{const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=880;g.gain.setValueAtTime(.0001,t+d);g.gain.exponentialRampToValueAtTime(.3,t+d+.02);g.gain.exponentialRampToValueAtTime(.0001,t+d+.18);o.connect(g).connect(AC.destination);o.start(t+d);o.stop(t+d+.2)})}catch(e){}}
function tick(){if(!W)return;const tm=$('#woTime');if(tm&&WM==='draft')tm.textContent=clock(now()-W.start);
  const r=$('#rest');if(!r)return;if(WM!=='draft'||!W.restEnd){r.hidden=true;return}const left=W.restEnd-now();
  if(left<=-6000){r.hidden=true;return}r.hidden=false;r.classList.toggle('go',left<=0);$('#restT').textContent=left>0?clock(left):'Go';
  if(left<=0&&!restDone){restDone=true;beep()}}
ACT['rest-add']=()=>{if(!W)return;W.restEnd=Math.max(W.restEnd,now())+30000;restDone=false;saveDraft();tick()};
ACT['rest-skip']=()=>{if(!W)return;W.restEnd=0;saveDraft();tick()};
CHG.mach=t=>{const i=+t.dataset.i,e=W.ex[i];if(t.value==='__new'){t.value=e.m||'';machSheet(null,e.id,i);return}e.m=t.value;if(!fitLayout(e,before()))prefill(e,before());rerenderCard();if(WM==='draft')saveDraft()};
ACT.skip=b=>{W.ex[+b.dataset.i].skip=true;if(WM==='draft')saveDraft();if(W.cur<W.ex.length-1){W.cur++;renderWo()}else rerenderCard()};
ACT.unskip=b=>{W.ex[+b.dataset.i].skip=false;rerenderCard();if(WM==='draft')saveDraft()};
ACT.addset=b=>{const e=W.ex[+b.dataset.i],ns=blankSet(e),ls=e.sets[e.sets.length-1];if(ls)for(const sd of SIDES(e))pick(ns,sd).w=pick(ls,sd).w;e.sets.push(ns);rerenderCard();if(WM==='draft')saveDraft()};
ACT.rmset=b=>{const e=W.ex[+b.dataset.i];if(e.sets.length>1)e.sets.pop();rerenderCard();if(WM==='draft')saveDraft()};
ACT.why=()=>{const e=W.ex[W.cur],sg=e.m?suggest(e.id,e.m,before()):{kind:'new'},ex=X(e.id),{min,max}=RR(ex),rp=C().settings.rpeMax;
  const res={up:'Every set reached the top of your range and felt manageable, so the weight goes up by the smallest step this machine allows.',grind:'You reached the top of the range, but the effort was above your limit, so the app waits one more session before adding weight.',hold:'Not every set reached the top of your range yet, so you keep the weight and add reps.',down:'A set fell below the bottom of your range, so the weight comes down one step.',new:'There’s no history on this machine yet. Weights are never copied between machines because their resistance differs.'}[sg.kind];
  openSheet(shHead('Why this target')+`<p>Your rule: add weight when every working set reaches the top of your ${min}–${max} range at RPE ${rp} or lower. Drop weight if a set falls below ${min}. Otherwise keep the weight and add reps.</p>${sg.last?`<p class="meta">Last time on this machine: ${esc(setsTxt(sg.last.e))}</p>`:''}<p>${esc(res)}</p>${refBox('plotkin')}${refBox('robinson')}${refBox('halperin')}`)};
ACT['stall-why']=()=>openSheet(shHead('Breaking a stall')+`<p>Three sessions without beating your best on this machine. These are the levers with research behind them:</p>${refBox('pelland')}${refBox('robinson')}${refBox('sleep15')}<p class="meta">Short-term stalls are normal. If a joint hurts on this movement, add a pain note.</p>`);
ACT.finish=()=>{const n=W.ex.filter(e=>!e.skip&&e.sets.some(s=>isDone(e,s))).length;openSheet(shHead('Finish workout?')+`<p class="meta">${n} of ${W.ex.length} exercises logged · ${dur(now()-W.start)}</p><div class="col"><button class="btn primary" data-a="do-finish">Finish and save</button><button class="btn" data-a="close">Keep going</button><button class="lnk" data-a="discard">Discard workout</button></div>`)};
function cleanSession(s){s.ex=s.ex.map(e=>{const sets=e.sets.filter(x=>SIDES(e).some(sd=>{const y=pick(x,sd);return y&&y.r>0&&y.ok!==false}));
    sets.forEach(x=>{for(const sd of SIDES(e)){const y=pick(x,sd);if(!(y&&y.r>0&&y.ok!==false)){if(sd)x[sd]={w:null,r:null,rpe:null}}else y.ok=true}});
    return Object.assign({},e,{sets,skip:e.skip||!sets.length})});s.ex.forEach(e=>{delete e.extra});delete s.out;delete s.cur;delete s.restEnd;return s}
ACT['do-finish']=()=>{const s=cleanSession(clone(W));s.end=now();s.bw=latestBw()||s.bw||null;delete s.prl;s.prs=sessionPRs(s);upsert('sessions',s);S.draft=null;saveDraft(true);closeSheet();closeWo();
  const ups=s.ex.filter(e=>!e.skip&&e.m).map(e=>({e,sg:suggest(e.id,e.m)})).filter(x=>x.sg.kind==='up');
  openSheet(shHead('Workout saved')+`<p class="meta">${dur(s.end-s.start)} · ${s.ex.reduce((a,e)=>a+e.sets.length,0)} working sets</p>${s.prs.length?`<h3>${s.prs.length} PR${s.prs.length>1?'s':''} today</h3>${s.prs.map(p=>`<div class="li"><span class="grow">${esc(p.name)}${p.sd?' · '+p.sd:''}</span><span class="meta">${esc(prLine(p))}</span></div>`).join('')}`:''}${ups.length?`<h3>Next time, go up on</h3>${ups.map(x=>`<div class="li"><span class="grow">${esc(x.e.name)}</span>${targetTxt(x.sg,M(x.e.m))}</div>`).join('')}`:'<p>No weight jumps yet. Chase reps next time.</p>'}<button class="btn primary wide" data-a="close">Done</button>`)};
ACT.discard=()=>ask('Discard this workout?','Nothing from this session will be saved.','Discard',()=>{S.draft=null;saveDraft(true);closeWo()});
ACT['save-edit']=()=>{const s=cleanSession(clone(W)),isNew=s.isNew;delete s.isNew;delete s.prl;if(isNew&&!s.ex.some(e=>!e.skip&&e.sets.length)){toast('Log at least one set first');return}s.prs=sessionPRs(s);upsert('sessions',s);closeWo();toast(isNew?'Workout logged':'Workout updated')};

// machine settings
let MS=null;
function machSheet(mid,exId,cardI){const ex=X(exId),m=mid?M(mid):{name:'Machine '+(ex.mach.length+1),gym:C().gym,unit:'lbs',step:5,add:[],notes:''};MS={mid,exId,cardI,unit:unitOf(m),uni:mid?uniOf(exId,mid):!!ex.uni,back:null};
  openSheet(shHead(mid?'Machine settings':'New machine')+`<p class="meta">${esc(ex.name)}</p>
  <label class="fl">Name<input class="in" id="mName" value="${esc(m.name)}" placeholder="${esc(mid?gymName(m.gym):'e.g. Life Fitness')}"></label>
  <label class="fl">Gym<select class="in" id="mGym">${C().gyms.map(g=>`<option value="${esc(g.id)}"${g.id===m.gym?' selected':''}>${esc(g.name)}</option>`).join('')}</select></label>
  <div class="fl">How I do it here<div style="margin-top:6px">${seg('muni',MS.uni?'1':'0',[['0','Both arms'],['1','One arm at a time']])}</div><small class="meta" style="display:block;margin-top:6px">Can differ by gym. Workouts already logged keep how they were done.</small></div>
  <div class="fl">Number I log${seg('munit',MS.unit,[['lbs','lbs on the stack'],['pin','Pin position']])}<small class="meta">Use pin position when the labels are missing or you don’t trust them.</small></div>
  <label class="fl">Weight steps<input class="in" id="mStep" inputmode="decimal" value="${esc(fw(m.step||5))}"></label>
  <label class="fl" id="mAddW"${MS.unit==='pin'?' hidden':''}>Add-on weights in lbs, comma separated<input class="in" id="mAdd" inputmode="decimal" value="${esc((m.add||[]).join(', '))}" placeholder="e.g. 2.5, 5"></label>
  <label class="fl">Notes: seat, pad, handles<textarea class="in" id="mNotes" placeholder="Seat 4, back pad 2">${esc(m.notes||'')}</textarea></label>
  <div class="col"><button class="btn primary" data-a="m-save">Save machine</button>${mid&&ex.mach.filter(id=>M(id)&&!M(id).gone).length>1?'<button class="btn ghost" data-a="m-del">Remove machine</button>':''}</div>
  <p class="meta">Each machine keeps its own history and suggestions. Weights are never compared across machines, because cams and pulleys change resistance through the movement.</p>`)}
ACT.munit=b=>{MS.unit=b.dataset.v;$$('#sheet .seg button[data-a="munit"]').forEach(x=>{x.classList.toggle('on',x.dataset.v===MS.unit)});$('#mAddW').hidden=MS.unit==='pin';const st=$('#mStep');if(MS.unit==='pin'&&st.value==='5')st.value='1';if(MS.unit==='lbs'&&st.value==='1')st.value='5'};
ACT.muni=b=>{MS.uni=b.dataset.v==='1';$$('#sheet .seg button[data-a="muni"]').forEach(x=>{const on=x.dataset.v===b.dataset.v;x.classList.toggle('on',on);x.setAttribute('aria-pressed',on)})};
ACT.mset=b=>{const e=W.ex[+b.dataset.i];if(e.m)machSheet(e.m,e.id,+b.dataset.i);else machSheet(null,e.id,+b.dataset.i)};
ACT['m-save']=()=>{const o={name:$('#mName').value.trim(),gym:$('#mGym').value,unit:MS.unit,step:num($('#mStep').value)||(MS.unit==='pin'?1:5),add:MS.unit==='pin'?[]:$('#mAdd').value.split(',').map(num).filter(v=>v>0),notes:$('#mNotes').value.trim()};
  if(MS.mid)Object.assign(C().mach[MS.mid],o);else{const id='m_'+rid();C().mach[id]=Object.assign({id,ex:MS.exId},o);X(MS.exId).mach.push(id);MS.mid=id;
    if(MS.cardI!=null&&W){const e=W.ex[MS.cardI];e.m=id;if(!fitLayout(e,before()))prefill(e,before());if(WM==='draft')saveDraft()}}
  const mm=C().mach[MS.mid];if(MS.uni===!!X(MS.exId).uni)delete mm.uni;else mm.uni=MS.uni;
  if(W){let ch=false;for(const e of W.ex)if(e.m===MS.mid&&fitLayout(e,before()))ch=true;if(ch&&WM==='draft')saveDraft()}
  saveConfig();const back=MS.back,ci=MS.cardI;closeSheet();if(W&&ci!=null)rerenderCard();else render();if(back)exSheet(back.id,back.day)};
ACT['m-del']=()=>{const id=MS.mid,back=MS.back;ask('Remove this machine?','Its history stays in your log, but it won’t show in the picker.','Remove',()=>{C().mach[id].gone=true;saveConfig();render();if(back)exSheet(back.id,back.day)})};

// ---------------- Progress ----------------
let P={ex:null,metric:'r',mode:'m'};
// The rep count graphs convert to: the middle of the exercise's rep range (6 for 4–7).
const repN=ex=>{const {min,max}=RR(ex);return Math.max(1,Math.round((min+max)/2))};
// One set as the weight you could do for N reps. Possible reps = reps done + reps left from the RPE (RPE 8 = 2 left),
// then Epley. Converting only a few reps keeps it on the near-straight part of the rep curve (Nuzzo 2024).
// Rough: more than 10 possible reps (equations get worse), or RPE under 7 (rep-left guesses get worse; Halperin 2022).
function nRep(L,r,rpe,N){const rir=rpe!=null?Math.max(0,10-rpe):0,R=r+rir;return {v:L*(1+R/30)/(1+N/30),R,rir,rough:R>10||(rpe!=null&&rpe<7)}}
function series(exId,metric,mode){const out={},N=repN(X(exId));
  for(const s of sessions().slice().reverse()){const e=s.ex.find(x=>x.id===exId);if(!e||e.skip)continue;
    for(const sd of SIDES(e)){const sets=e.sets.map(z=>pick(z,sd)).filter(x=>x&&x.r>0&&x.w!=null);if(!sets.length)continue;
      let best=null;for(const x of sets){const L=loadOf(e,s,x.w),c=metric==='w'?{v:x.w}:metric==='e'?{v:e1(L,x.r)}:nRep(L,x.r,x.rpe,N);if(!best||c.v>best.v)best=Object.assign(c,{x})}
      const m=M(e.m),key=e.m+(sd||'');
      (out[key]||(out[key]={name:mLabel(m)+(sd?' · '+sd:''),unit:unitOf(m),dash:sd==='R',pts:[]})).pts.push({t:s.start,v:best.v,raw:best.v,x:best.x,R:best.R,rir:best.rir,hollow:!!best.rough})}}
  let arr=Object.values(out);if(mode==='r')arr=arr.filter(a=>a.pts[0].v>0).map(a=>Object.assign({},a,{pts:a.pts.map(p=>Object.assign({},p,{v:(p.raw/a.pts[0].raw-1)*100}))}));return arr}
// Per line: change since the first session, over the last 4 weeks (gains slow with training age, so recent change says more),
// and how far the latest session sits from your best (below it = rebuilding, e.g. after a break).
function progSum(arr){const pc=v=>(v>=0?'+':'')+Math.round(v)+'%';
  return `<div class="psum">${arr.map((a,k)=>{const ok=a.pts.filter(q=>!q.hollow),p=ok.length>=2?ok:a.pts,f=p[0],l=p[p.length-1],bits=[];
    if(p.length<2)bits.push('First session');else{if(f.raw>0)bits.push(`${pc((l.raw/f.raw-1)*100)} since ${fS(f.t)}`);
      const ago=p.filter(q=>q.t<=l.t-28*DAY).pop();if(ago&&ago.raw>0)bits.push(`${pc((l.raw/ago.raw-1)*100)} last 4 weeks`);
      const best=Math.max(...p.map(q=>q.raw)),gap=best>0?(l.raw/best-1)*100:0;bits.push(gap>-0.5?'at your best':`${Math.round(-gap)||1}% below your best`);if(p!==a.pts&&ok.length<a.pts.length)bits.push('rough dots left out')}
    return `<div><i style="background:${COLV[k%COLV.length]}"></i><span><b>${esc(a.name)}</b> ${bits.join(' · ')}</span></div>`}).join('')}</div>`}
function vLifts(){
  const all=[...C().days.upper,...C().days.lower],extra=Object.keys(C().ex).filter(id=>!all.includes(id)&&sessions().some(s=>s.ex.some(e=>e.id===id)));if(!P.ex||!X(P.ex))P.ex=all[0];
  const og=(l,ids)=>ids.length?`<optgroup label="${l}">${ids.map(id=>`<option value="${esc(id)}"${id===P.ex?' selected':''}>${esc(X(id).name)}</option>`).join('')}</optgroup>`:'';
  const ex=X(P.ex),N=repN(ex),conv=P.metric!=='w',all0=series(P.ex,P.metric,P.mode),pinOut=conv&&all0.some(a=>a.unit==='pin'),arr=conv?all0.filter(a=>a.unit!=='pin'):all0,hist=sessions().filter(s=>s.ex.some(e=>e.id===P.ex&&!e.skip)).slice(0,4);
  const units=[...new Set(arr.map(a=>a.unit))],ul=units.length===1?(units[0]==='pin'?'pin':'lbs'):'';
  const tipf=(p,a)=>{const x=p.x,u=ul?' '+ul:'';let t=`${fS(p.t)} · ${a.name} · ${fw(x.w)}×${x.r}${x.rpe!=null?' @'+x.rpe:''}`;
    if(P.mode==='r')t+=` · ${p.v>=0?'+':''}${Math.round(p.v)}%`;else if(P.metric==='r')t+=` → ≈${fw(Math.round(p.v))}${u} for ${N}${p.rir>0?` (${fw(p.R)} possible)`:''}`;else if(P.metric==='e')t+=` → ≈${fw(Math.round(p.v))}${u} 1RM`;
    return t+(p.hollow?' · rough':'')};
  if(arr.length)chart('pfig',arr,{zero:P.mode==='r',fmt:P.mode==='r'?(v=>Math.round(v)+'%'):(v=>fw(Math.round(v))),tip:tipf});
  const note=P.mode==='r'?'Each machine starts at 0% on your first session with it, so machines with different labels can share one chart.'
    :P.metric==='r'?`Your best set each session, as the weight you could do for ${N} reps. Reps you had left count too, from your effort rating: RPE 8 means about 2 more. Hollow dots are rougher: more than 10 possible reps, or under RPE 7. Tap a dot for the real set.`
    :P.metric==='e'?'Estimated with the Epley formula from 4–7 rep sets: a trend line, not a real max.':'Heaviest working set each session, as labeled on the machine. Reps aren’t counted here.';
  const srcs=P.metric==='r'&&P.mode!=='r'?`<div class="srcrow">${srcBtn('nuzzo24')}${srcBtn('halperin22')}${srcBtn('e1rm')}</div>`:'';
  const stalls=ex.mach.filter(m=>M(m)&&stall(P.ex,m));
  return `<h2 class="sec">Lifts</h2><label class="fl">Exercise<select class="in" data-c="pex">${og('Upper',C().days.upper)}${og('Lower',C().days.lower)}${og('Other',extra)}</select></label>
  <div class="row wrap">${seg('pm',P.metric,[['r',N+'-rep weight'],['w','Top weight'],['e','Est. 1RM']])}${seg('pv',P.mode,[['m','By machine'],['r','Relative %']])}</div>
  ${arr.length?`<div class="card">${figHtml('pfig',250)}${progSum(arr)}<p class="meta">${note}${ex.bw?(P.metric==='w'?' For pull-ups, top weight is added weight.':' For pull-ups, this counts bodyweight plus added weight.'):''}${pinOut?' Pin-numbered machines only show under Top weight, since pin numbers aren’t pounds.':''}</p>${srcs}</div>`
    :pinOut?'<div class="card empty"><h2>Pin machine</h2><p class="meta">Pin numbers aren’t pounds, so this machine only shows under Top weight.</p></div>'
    :'<div class="card empty"><h2>No sessions yet</h2><p class="meta">Log this exercise once and its chart starts here.</p></div>'}
  ${stalls.length?`<div class="stall"><b>Stalled:</b> ${stalls.map(m=>esc(mLabel(M(m)))).join(', ')}. Three sessions without beating the one before. <button class="why" data-a="stall-why">What to try</button></div>`:''}
  ${guideCard(P.ex)}
  ${hist.length?`<div class="card"><h2>Recent sessions</h2>${hist.map(s=>{const e=s.ex.find(x=>x.id===P.ex);const m=M(e.m);return `<div class="li col0"><div class="row"><b class="grow">${esc(fD(s.start))}</b><span class="meta">${esc(m?mLabel(m):'')}</span></div><div class="meta">${esc(setsTxt(e))}</div></div>`}).join('')}</div>`:''}`}
// ---------- Exercise guide (Lifts page) ----------
const CONF={strong:['Tested directly','Trials on this exact exercise, but mostly one or two small studies, so low to moderate certainty'],some:['Related studies','Studies on similar exercises or muscles, so low certainty'],theory:['Theory','From anatomy and mechanics with no direct trials, so very low certainty']};
const PROF={stretch:'Descending (heaviest at the stretch)',mid:'Bell (heaviest mid-rep)',squeeze:'Ascending (heaviest at the squeeze)',even:'Flat (about even)'};
const TDEF={'Descending':'hardest at the stretch','Ascending':'hardest at the squeeze','Bell':'hardest mid-rep','Flat':'about even the whole rep','Flat or descending':'even, or hardest at the stretch','Any':'studies found no clear winner'};
function gdFit(m,want){if(!m.prof)return '';if(want==='any')return 'Fine for this exercise';
  return m.prof==='stretch'?'Good match':m.prof==='even'||m.prof==='mid'?'OK match':'Light at the stretch: lower slowly and pause there, or try another machine'}
function guideCard(id){const g=typeof GUIDE!=='undefined'&&GUIDE[id],ex=X(id);if(!g||!ex)return '';const cf=CONF[g.conf]||CONF.theory;
  const ms=ex.mach.map(M).filter(m=>m&&!m.gone&&!ex.bw).sort(hereFirst);
  return `<details class="card gd"${P.gd?' open':''}><summary><span class="grow"><b>Best profile: <span class="ptype">${esc(g.type||'Any')}</span></b><br><small class="meta">${esc(g.best)}</small></span><span class="cf cf-${g.conf}">${cf[0]}</span></summary>
  <div class="gl"><b>Profile</b><p><strong>${esc(g.type||'Any')}</strong> · ${esc(TDEF[g.type]||'')}. ${esc(g.prof)}</p></div><div class="gl"><b>Angle</b><p>${esc(g.angle)}</p></div><div class="gl"><b>Spot it</b><p>${esc(g.spot)}</p></div>
  ${ms.length?`<div class="gml"><b>Your machines</b>${ms.map(m=>`<div class="li"><span class="grow">${esc(mLabel(m))}<br><small class="meta">${m.prof?esc(PROF[m.prof])+' · '+esc(gdFit(m,g.want)):'Not tested yet'}</small></span><button class="btn sm" data-a="gd-test" data-m="${esc(m.id)}">${m.prof?'Retest':'Test'}</button></div>`).join('')}</div>`:''}
  <p class="meta">Evidence: <b>${cf[0]}</b> · ${esc(cf[1])}.</p>
  <div class="row wrap">${g.refs.map(srcBtn).join('')}<button class="src" data-a="gd-how">How profiles work ›</button></div></details>`}
document.addEventListener('toggle',e=>{const t=e.target;if(t&&t.matches&&t.matches('details.gd'))P.gd=t.open},true);
ACT['gd-test']=b=>{const m=M(b.dataset.m);if(!m)return;
  openSheet(shHead('Where is it heaviest?')+`<p class="meta">${esc(mLabel(m))} · ${esc((X(m.ex)||{}).name||'')}</p>
  <ol class="brs"><li>Use about half your working weight.</li><li>Hold still for 5 seconds at three spots: fully stretched, halfway, and squeezed.</li><li>Tap the hold that was hardest.</li></ol>
  <div class="col">${[['stretch','At the stretch · descending'],['mid','Halfway · bell'],['squeeze','At the squeeze · ascending'],['even','About the same · flat']].map(([v,l])=>`<button class="btn${m.prof===v?' primary':''}" data-a="gd-set" data-m="${esc(m.id)}" data-v="${v}">${l}</button>`).join('')}</div>
  <p class="meta">This measures how hard each spot feels for you, which is what your muscles respond to. No tools needed, and you can redo it anytime.</p>${m.prof?`<button class="btn ghost wide" data-a="gd-clear" data-m="${esc(m.id)}">Clear result</button>`:''}`)};
ACT['gd-set']=b=>{const m=C().mach[b.dataset.m];if(!m)return;m.prof=b.dataset.v;saveConfig();closeSheet();P.gd=true;render();toast('Saved: '+PROF[m.prof].split(' (')[0].toLowerCase())};
ACT['gd-clear']=b=>{const m=C().mach[b.dataset.m];if(!m)return;delete m.prof;saveConfig();closeSheet();P.gd=true;render()};
ACT['gd-how']=()=>openSheet(shHead('How resistance profiles work')+`<p>A machine’s profile is where in the rep it feels heaviest.</p>
  <div class="gl"><b>Types</b><p><strong>Descending</strong>: hardest at the stretch (start of the lift). <strong>Ascending</strong>: hardest at the squeeze (end of the lift). <strong>Bell</strong>: hardest in the middle. <strong>Flat</strong> (neutral): about the same all the way.</p></div>
  <div class="gl"><b>What matters most</b><p>Working hard while the muscle is stretched tends to help growth. The profile itself has mattered less in direct tests: cable vs free-weight curls and lateral raises grew muscle about the same. So a deep stretch every rep beats hunting for the perfect machine.</p></div>
  <div class="gl"><b>Spot it without tools</b><p>Hold test: hold half your weight still at the stretch, middle and squeeze; the hardest hold is where it’s heaviest. Cams: the machine is heaviest where the cable leaves the widest part of the oval wheel. Cables: heaviest when the cable makes a right angle with the moving part of your body. Levers and dumbbells: heaviest when the lever or your arm is level with the floor.</p></div>
  <div class="row wrap">${['wolf23','wolf25','nunes20','larsen25'].map(srcBtn).join('')}</div>`);
const BAND={lo:10,hi:20,cap:30,sess:11,max:32};
function plannedSets(){const week={},per={};MUSCLES.forEach(m=>{week[m]=0;per[m]=0});
  for(const day of ['upper','lower']){const s={};MUSCLES.forEach(m=>s[m]=0);
    for(const id of C().days[day]){const ex=X(id);if(!ex)continue;const n=ex.sets!=null?ex.sets:C().settings.sets;if(ex.m1&&s[ex.m1]!=null)s[ex.m1]+=n;if(ex.m2&&ex.m2!==ex.m1&&s[ex.m2]!=null)s[ex.m2]+=n*.5}
    MUSCLES.forEach(m=>{week[m]+=s[m]*PER_WK;per[m]=Math.max(per[m],s[m])})}
  return {week,per}}
const zoneOf=v=>v===0?['Not trained','none']:v<BAND.lo?['Below range','low']:v<=BAND.hi?['In range','ok']:v<=BAND.cap?['High','high']:['Past extra benefit','over'];
// Muscle map: each muscle brightens as this week's sets reach your plan (10 sets if it isn't in the plan).
let MSEL=null;
const mGoal=(m,plan)=>plan[m]>0?plan[m]:BAND.lo,mLvl=(v,g)=>v<=0?0:v<g/2?1:v<g?2:3;
function mapSay(done,plan){const pm=MUSCLES.filter(m=>plan[m]>0),hit=pm.filter(m=>done[m]>=plan[m]);
  if(MSEL){const g=mGoal(MSEL,plan),v=done[MSEL];return `<b>${MSEL}</b> · ${fw(v)} of ${fw(g)} ${plan[MSEL]>0?'planned sets':'sets (not in your plan)'}${v>=g?' · done':''}`}
  return `<b>${hit.length} of ${pm.length}</b> muscles have hit their planned sets. Tap one for its count.`}
// Strength view: change from the first to the latest session, always on the same machine and side (same numbers as the lift graph).
// Machines are averaged by how often you came back to them, then lifts are averaged per muscle: main muscle counts 1, helper 0.5.
// Pin-only machines are left out, since pin numbers aren't weights.
let MMODE='w';
const pct=v=>(Math.round(v)>0?'+':'')+(Math.round(v)||0)+'%',gLvl=g=>!g?0:g.v<5?1:g.v<15?2:3;
function liftGain(id){let a=0,w=0;for(const l of series(id,'r','m')){if(l.unit==='pin')continue;const ok=l.pts.filter(q=>!q.hollow),p=ok.length>=2?ok:l.pts;if(p.length<2||!(p[0].raw>0))continue;
    const n=p.length-1;a+=(p[n].raw/p[0].raw-1)*100*n;w+=n}
  return w?a/w:null}
function muscleGains(){const out={},acc={};for(const id of new Set(sessions().flatMap(s=>s.ex.map(e=>e.id)))){const ex=X(id);if(!ex)continue;const g=liftGain(id);if(g==null)continue;
    for(const [m,w] of [[ex.m1,1],[ex.m2!==ex.m1?ex.m2:'',.5]])if(MUSCLES.includes(m)){const o=acc[m]||(acc[m]={a:0,w:0,l:[]});o.a+=g*w;o.w+=w;o.l.push({n:ex.name,g,w})}}
  for(const m in acc)out[m]={v:acc[m].a/acc[m].w,l:acc[m].l.sort((a,b)=>b.w-a.w||b.g-a.g)};return out}
function gainSay(G){const k=Object.keys(G),up=k.filter(m=>Math.round(G[m].v)>0);
  if(MSEL){const g=G[MSEL];return g?`<b>${MSEL} ${pct(g.v)}</b><br>${g.l.map(x=>`${esc(x.n)} ${pct(x.g)}${x.w<1?' (helper)':''}`).join(' · ')}`:`<b>${MSEL}</b> · nothing to compare yet`}
  return k.length?`<b>${up.length} of ${k.length}</b> muscles are stronger than when you started. Tap one for its lifts.`:'Do a lift twice on the same machine and its muscles light up here.'}
function mapCard(done,plan){const st=MMODE==='s',G=st?muscleGains():null,lv=m=>st?gLvl(G[m]):mLvl(done[m],mGoal(m,plan)),lab=m=>st?`${m} ${G[m]?pct(G[m].v):'no comparison yet'}`:`${m} ${fw(done[m])} of ${fw(mGoal(m,plan))} sets`;
  return `<div class="card mm"><div class="seg">${[['w','This week'],['s','Strength']].map(([v,t])=>`<button data-a="mmv" data-v="${v}" class="${MMODE===v?'on':''}" aria-pressed="${MMODE===v}">${t}</button>`).join('')}</div>
  <svg viewBox="40 90 1370 1270" role="img" aria-label="Muscle map, front and back. ${MUSCLES.map(lab).join(', ')}"><path class="mb" d="${BODY.base}"/>${MUSCLES.map(m=>`<path class="mz l${lv(m)}${m===MSEL?' on':''}" data-a="mm" data-v="${m}" d="${BODY.m[m]}"/>`).join('')}</svg>
  <p class="mm-s" role="status">${st?gainSay(G):mapSay(done,plan)}</p><div class="mm-l">${(st?['Not yet','Under 5%','5–15%','15%+']:['None','Under half','Half+','Plan hit']).map((t,i)=>`<span><i class="l${i}"></i>${t}</span>`).join('')}</div></div>`}
ACT.mmv=b=>{MMODE=b.dataset.v;render()};
ACT.mm=b=>{MSEL=MSEL===b.dataset.v?null:b.dataset.v;const ws=weekStart(new Date()).getTime();
  $$('#view .mz').forEach(p=>p.classList.toggle('on',p.dataset.v===MSEL));$('#view .mm-s').innerHTML=MMODE==='s'?gainSay(muscleGains()):mapSay(weekSets(ws,ws+7*DAY),plannedSets().week)};
function vProgress(){const ws=weekStart(new Date()).getTime(),done=weekSets(ws,ws+7*DAY),pl=plannedSets(),P2=pl.week,f=v=>Math.min(v,BAND.max)/BAND.max*100;
  const low=MUSCLES.filter(m=>P2[m]>0&&P2[m]<BAND.lo),inr=MUSCLES.filter(m=>P2[m]>=BAND.lo&&P2[m]<=BAND.hi),hi=MUSCLES.filter(m=>P2[m]>BAND.hi),none=MUSCLES.filter(m=>P2[m]===0),heavy=MUSCLES.filter(m=>pl.per[m]>BAND.sess);
  const topSess=MUSCLES.reduce((a,m)=>pl.per[m]>pl.per[a]?m:a,MUSCLES[0]);
  const rows=MUSCLES.map(m=>{const z=zoneOf(P2[m]);return `<div class=\"bar\"><span>${m}</span><div class=\"track band\"><s style=\"left:${f(BAND.lo)}%;width:${f(BAND.hi)-f(BAND.lo)}%\"></s><i style=\"width:${f(done[m])}%\"></i>${P2[m]?`<u style=\"left:${f(P2[m])}%\"></u>`:''}</div><b class=\"z-${z[1]}\">${fw(done[m])}<small> / ${fw(P2[m])}</small></b></div>`}).join('');
  return `${pageHead('Progress')}${mapCard(done,P2)}
  <div class=\"card\"><h2>Sets per muscle</h2><p class=\"meta\">Shaded band: 10\u201320 sets a week, the best return for the effort. Bar = done this week, tick = your plan if you do Upper and Lower 3 times each. Direct sets count 1, helper sets 0.5.</p>
  <div class=\"bars\">${rows}</div><div class=\"legend2\"><span class=\"z-low\">Below 10</span><span class=\"z-ok\">10\u201320</span><span class=\"z-high\">20\u201330</span><span class=\"z-over\">30+</span></div></div>
  ${vLifts()}
  <div class=\"card\"><h2>Your plan</h2>
  ${inr.length?`<p><b>In range:</b> ${inr.join(', ')}.</p>`:''}${hi.length?`<p><b>Above 20:</b> ${hi.join(', ')}. Fine if you\u2019re recovering well; gains past 20 are small.</p>`:''}
  ${low.length?`<p><b>Below 10:</b> ${low.join(', ')}. With 3 sessions a week, about 4 sets per session gets each to 12.</p>`:''}${none.length?`<p class=\"meta\">Not trained directly: ${none.join(', ')}.</p>`:''}
  <p class=\"meta\">Most sets in one workout: ${topSess}, ${fw(pl.per[topSess])} sets. ${heavy.length?`Above the ~${BAND.sess}-set ceiling for ${heavy.join(', ')}: split those sets across more days.`:`Every muscle stays under the ~${BAND.sess}-set-per-workout ceiling, past which extra sets mostly add fatigue.`}</p></div>
  <details class=\"card\"><summary>What the research says</summary><ul class=\"rs\">
  <li>More weekly sets means more growth, but each extra set adds less, and strength levels off much sooner. ${srcBtn('pelland')}</li>
  <li>About 12\u201320 hard sets a week per muscle is a strong default for trained lifters. ${srcBtn('bazvalle22')}</li>
  <li>Within one workout, extra growth stops being detectable past about 11 sets per muscle; for strength, about 2. Spreading sets over 3 days keeps each session under that. ${srcBtn('remmert26')}</li>
  <li>At the same weekly volume, training a muscle 3 times instead of fewer helps strength, not size. ${srcBtn('pelland')}</li>
  <li>Sets taken all the way to failure slow recovery for 24\u201348 hours, about the gap between your sessions, so stopping about one rep short (RPE 9) keeps fatigue from carrying over. ${srcBtn('moran17')}</li></ul></details>`}
ACT.pm=b=>{P.metric=b.dataset.v;render()};ACT.pv=b=>{P.mode=b.dataset.v;render()};CHG.pex=t=>{P.ex=t.value;render()};

// ---------------- History ----------------
// Month calendar: Monday first. Both arrows always work, even for months with nothing logged.
let CALM=0; // months back from this one (negative = ahead)
const MONL=['January','February','March','April','May','June','July','August','September','October','November','December'];
function calCard(){const td=today(),t=new Date(),by={};for(const s of sessions()){const k=ymd(new Date(s.start));(by[k]=by[k]||[]).push(s)}
  const m=new Date(t.getFullYear(),t.getMonth()-CALM,1),y=m.getFullYear(),mo=m.getMonth(),days=new Date(y,mo+1,0).getDate(),name=MONL[mo]+(y===t.getFullYear()?'':' '+y);let cells='<span></span>'.repeat((m.getDay()+6)%7),n=0;
  for(let d=1;d<=days;d++){const k=ymd(new Date(y,mo,d)),ss=by[k],rs=!ss&&isRest(k);if(ss)n+=ss.length;
    if(k>td&&!rs){cells+=`<span class="cd fut"><i>${d}</i></span>`;continue}
    cells+=`<button class="cd ${ss?'on':rs?'rday':''}${k===td?' td':''}" data-a="cal"${ss?` data-id="${esc(ss[0].id)}"`:''} aria-label="${fYd(k)}: ${ss?ss.map(s=>TN(s.type)).join(' and '):rs?'Rest day':'Nothing logged'}"><i>${d}</i></button>`}
  return `<div class="card cal"><div class="cal-h"><button class="ib" data-a="calm" data-d="1" aria-label="Previous month">${ICON.back}</button><h2 aria-live="polite">${name}</h2><button class="ib" data-a="calm" data-d="-1" aria-label="Next month">${ICON.chev}</button></div>
  <p class="meta"><b>${n}</b> workout${n===1?'':'s'}${CALM?' · <button class="lnk" data-a="calm0">Back to today</button>':' this month'}</p><div class="cal-g cal-w" aria-hidden="true">${['M','T','W','T','F','S','S'].map(x=>`<span>${x}</span>`).join('')}</div><div class="cal-g">${cells}</div><div class="mm-l"><span><i class="con"></i>Trained</span><span><i class="crs"></i>Rest day</span></div></div>`}
ACT.calm=b=>{CALM+=+b.dataset.d;render()};ACT.calm0=()=>{CALM=0;render()};
ACT.cal=b=>{if(b.dataset.id)ACT.hs(b);else toast(b.getAttribute('aria-label'))};
function vHistory(){const list=sessions();let mo='',html='';
  for(const s of list){const d=new Date(s.start),m=MON[d.getMonth()]+' '+d.getFullYear();if(m!==mo){mo=m;html+=`<div class="lbl mo">${m}</div>`}
    const n=s.ex.reduce((a,e)=>a+e.sets.length,0);html+=`<button class="li hcard" data-a="hs" data-id="${esc(s.id)}"><span class="badge">${s.type==='upper'?'U':'L'}</span><span class="grow"><b>${s.type==='upper'?'Upper':'Lower'}</b><small class="meta"> · ${esc(fD(s.start))}</small><br><small class="meta">${dur(s.end-s.start)} · ${n} sets${s.prs&&s.prs.length?` · <b class="prt">${s.prs.length} PR${s.prs.length>1?'s':''}</b>`:''}</small></span>${ICON.chev}</button>`}
  return `${pageHead('History')}${calCard()}<button class="btn wide" data-a="review">Weekly review</button>${html||'<div class="card empty"><h2>Nothing yet</h2><p class="meta">Finished workouts show up here.</p></div>'}`}
ACT.hs=b=>{const s=S.sessions[b.dataset.id];if(!s)return;
  openSheet(shHead(`${s.type==='upper'?'Upper':'Lower'} · ${esc(fD(s.start))}`)+`<p class="meta">${dur(s.end-s.start)} · ${s.ex.reduce((a,e)=>a+e.sets.length,0)} working sets${s.bw?' · bodyweight '+fw(s.bw):''}</p>${s.ex.map(e=>{const m=M(e.m),pr=(s.prs||[]).filter(p=>p.id===e.id);return `<div class="li col0"><div><b>${esc(e.name)}</b> <small class="meta">${esc(m?mLabel(m):'')}</small>${pr.length?' <i class="prc in">PR</i>':''}</div>${pr.map(p=>`<div class="meta prt">${esc((p.sd?p.sd+' · ':'')+prLine(p))}</div>`).join('')}<div class="meta">${e.skip?'Skipped':esc(setsTxt(e))}</div>${e.pain?`<div class="meta warnt">Pain note: ${esc(e.pain)}</div>`:''}</div>`}).join('')}<div class="col"><button class="btn" data-a="h-edit" data-id="${esc(s.id)}">Edit</button><button class="btn ghost" data-a="h-del" data-id="${esc(s.id)}">Delete workout</button></div>`)};
ACT['h-edit']=b=>{const s=S.sessions[b.dataset.id];closeSheet();openWo('edit',clone(s))};
ACT['h-del']=b=>{const id=b.dataset.id;ask('Delete this workout?','It will be removed from your history and charts.','Delete',()=>{removeItem('sessions',id);render()})};

// ---------------- Settings ----------------
function vSettings(){const c=C(),st=c.settings,dl=(day,lab)=>`<h3>${lab}</h3>${c.days[day].map((id,i)=>{const e=X(id);return e?`<div class="li"><button class="grow tl" data-a="ex-edit" data-id="${esc(id)}" data-day="${day}"><b>${esc(e.name)}</b><small class="meta">${e.uni?' · one arm':''}${e.bw?' · bodyweight':''}${e.m1?' · '+esc(e.m1):''}</small></button><button class="ib" data-a="ex-mv" data-day="${day}" data-i="${i}" data-d="-1" aria-label="Move up"${i===0?' disabled':''}>↑</button><button class="ib" data-a="ex-mv" data-day="${day}" data-i="${i}" data-d="1" aria-label="Move down"${i===c.days[day].length-1?' disabled':''}>↓</button></div>`:''}).join('')}<button class="btn sm" data-a="ex-add" data-day="${day}">${ICON.plus} Add exercise</button>`;
  return `${pageHead('Settings')}
  <div class="card"><h2>Your data</h2><p class="meta" id="syncInfo">${esc(syncText())}</p><div class="row wrap"><button class="btn sm" data-a="export">Download backup</button><button class="btn sm" data-a="copy">Copy backup</button><button class="btn sm" data-a="import">Restore backup</button></div><input type="file" id="impF" accept="application/json,.json" data-c="import" hidden><p class="meta">Entries from the old Wellness tab are hidden, not deleted. Backups include them, except photos.</p></div>
  ${bwCard()}
  <div class="card"><h2>Training rules</h2><div class="g2"><label class="fl">Rep range min<input class="in" data-c="rule" data-k="repMin" inputmode="numeric" value="${st.repMin}"></label><label class="fl">Rep range max<input class="in" data-c="rule" data-k="repMax" inputmode="numeric" value="${st.repMax}"></label>
  <label class="fl">RPE limit for adding weight<select class="in" data-c="rule" data-k="rpeMax">${[7,7.5,8,8.5,9,9.5,10].map(v=>`<option${v===st.rpeMax?' selected':''}>${v}</option>`).join('')}</select></label><label class="fl">Default working sets<input class="in" data-c="rule" data-k="sets" inputmode="numeric" value="${st.sets}"></label>
  <label class="fl">Rest timer (seconds)<input class="in" data-c="rule" data-k="rest" inputmode="numeric" value="${st.rest}"></label></div></div>
  <div class="card"><h2>Gym</h2><label class="fl">Current gym<select class="in" data-c="gym">${c.gyms.map(g=>`<option value="${esc(g.id)}"${g.id===c.gym?' selected':''}>${esc(g.name)}</option>`).join('')}</select></label><label class="tg"><input type="checkbox" data-c="gym-lk"${gymLk(c.gyms.find(g=>g.id===c.gym))?' checked':''}><span>Locker number and code on Train</span></label><div class="row"><button class="btn sm" data-a="gym-ren">Rename</button><button class="btn sm" data-a="gym-add">${ICON.plus} Add gym</button></div>${gymMoves()}</div>
  <div class="card"><h2>Supplements</h2>${c.supps.map((s,i)=>`<div class="li"><input class="in" data-c="supp" data-i="${i}" data-k="n" value="${esc(s.n)}" aria-label="Name"><input class="in sm" data-c="supp" data-i="${i}" data-k="d" value="${esc(s.d)}" placeholder="Dose, e.g. 5 g" aria-label="Dose"><button class="ib" data-a="supp-rm" data-i="${i}" aria-label="Remove">${ICON.x}</button></div>`).join('')}<button class="btn sm" data-a="supp-add">${ICON.plus} Add supplement</button></div>
  <div class="card"><h2>Exercises</h2>${dl('upper','Upper')}${dl('lower','Lower')}</div>
  <div class="card"><h2>Research</h2><p class="meta">Every rule and note in the app, with its source.</p><button class="btn sm" data-a="research">Open research</button></div>
  <div class="card"><h2>Share or open on another device</h2><claude-share></claude-share><p class="meta">Your entries stay private even if you share this page.</p></div>`}
CHG.rule=t=>{const v=num(t.value);if(v==null)return;C().settings[t.dataset.k]=v;saveConfig();toast('Saved')};
CHG.gym=t=>switchGym(t.value);
CHG['gym-lk']=t=>{const g=C().gyms.find(g=>g.id===C().gym);if(!g)return;g.lockers=t.checked;saveConfig();toast(t.checked?'Locker fields on the Train page':'Locker fields hidden')};
CHG.supp=t=>{const s=C().supps[+t.dataset.i];if(s){s[t.dataset.k]=t.value.trim();saveConfig()}};
ACT['supp-add']=()=>{C().supps.push({n:'New supplement',d:''});saveConfig();render()};
ACT['supp-rm']=b=>{C().supps.splice(+b.dataset.i,1);saveConfig();render()};
ACT['gym-add']=()=>{openSheet(shHead('Add a gym')+`<p class="meta">For another place you train. Every exercise gets its own machine there, so its weights are tracked separately. ${esc(gymName(C().gym))} keeps its machines and history. Same gym, new name? Use Rename instead.</p><label class="fl">Name<input class="in" id="gName" placeholder="e.g. Home gym"></label><label class="tg"><input type="checkbox" id="gLk"><span>I use a locker there</span></label><button class="btn primary wide" data-a="gym-add-save">Add and switch to it</button>`)};
ACT['gym-add-save']=()=>{const n=$('#gName').value.trim();if(!n)return;const id='g_'+rid();C().gyms.push({id,name:n,lockers:$('#gLk').checked});closeSheet();switchGym(id)};
// Switching gyms points every exercise at that gym's machine, including today's unfinished workout.
function switchGym(id){const c=C();if(!c.gyms.some(g=>g.id===id))return;c.gym=id;const n=ensureGym(c,id);saveConfig();const d=repointDraft();render();
  toast(`Now at ${gymName(id)}${n?` · ${n} exercise${n>1?'s':''} start${n>1?'':'s'} fresh here`:''}${d?' · workout updated':''}`)}
function repointDraft(){const d=S.draft;if(!d)return 0;let n=0;d.gym=C().gym;
  for(const e of d.ex){if(e.sets.some(x=>isDone(e,x)))continue;const m=pickMachine(e.id);if(m&&m!==e.m){e.m=m;if(!fitLayout(e))prefill(e);n++}}
  saveDraft(true);return n}
function atGym(){const c=C();if(c.gyms.length<2)return '';return `<button class="atg" data-a="gym-pick">At <b>${esc(gymName(c.gym))}</b><span>Switch</span></button>`}
ACT['gym-pick']=()=>openSheet(shHead('Which gym?')+`<p class="meta">Each gym keeps its own machines and weights. Switching updates today’s targets.</p><div class="col">${C().gyms.map(g=>`<button class="btn${g.id===C().gym?' primary':''}" data-a="gym-go" data-id="${esc(g.id)}">${esc(g.name)}${g.id===C().gym?' · here now':''}</button>`).join('')}</div>`);
ACT['gym-go']=b=>{const id=b.dataset.id;closeSheet();if(id!==C().gym)switchGym(id)};
ACT['gym-ren']=()=>{openSheet(shHead('Rename gym')+`<label class="fl">Name<input class="in" id="gName" value="${esc(gymName(C().gym))}"></label><button class="btn primary wide" data-a="gym-ren-save">Save</button>`)};
ACT['gym-ren-save']=()=>{const n=$('#gName').value.trim();if(!n)return;C().gyms.find(g=>g.id===C().gym).name=n;saveConfig();closeSheet();render();toast('Renamed. Its machines now show '+n)};
const gymCount=id=>Object.values(C().mach).filter(m=>m&&!m.gone&&m.gym===id).length;
// A gym counts as used once a set has been logged on one of its machines (or a workout was started there).
const doneOn=(e,id)=>{const m=M(e.m);return !e.skip&&m&&m.gym===id&&e.sets.some(x=>isDone(e,x))};
const gymUsed=id=>sessions().some(s=>s.ex.some(e=>doneOn(e,id)||(s.gym===id&&!e.skip&&e.sets.some(x=>isDone(e,x)))))||!!(S.draft&&S.draft.ex.some(e=>doneOn(e,id)));
// Only offered while the current gym has nothing logged: the fix for adding a gym when Rename was meant.
function gymMoves(){const c=C(),here=c.gym;if(gymUsed(here))return '';const others=c.gyms.filter(g=>g.id!==here&&gymCount(g.id)&&gymUsed(g.id));if(!others.length)return '';
  return `<div class="gm"><p class="meta">Nothing logged at ${esc(gymName(here))} yet. If it’s really the same place as another gym, move that gym’s machines here so your weights carry over. A different gym? Ignore this.</p>${others.map(g=>`<div class="li"><span class="grow">${esc(g.name)} <small class="meta">· ${gymCount(g.id)} machine${gymCount(g.id)>1?'s':''}</small></span><button class="btn sm" data-a="gym-merge" data-id="${esc(g.id)}">Move to ${esc(gymName(here))}</button></div>`).join('')}</div>`}
ACT['gym-merge']=b=>{const from=b.dataset.id,c=C(),to=c.gym,fn=gymName(from),tn=gymName(to),n=gymCount(from);
  ask(`Move ${n} machine${n>1?'s':''} to ${tn}?`,`Use this when ${fn} and ${tn} are the same place. Every machine and its history moves to ${tn}, and ${fn} is removed.`,'Move machines',()=>{
    const moved=new Set(),exs=new Set();for(const k in c.mach){const m=c.mach[k];if(m&&m.gym===from){m.gym=to;moved.add(k);exs.add(m.ex)}}
    // Drop the blank machines this gym got automatically wherever a moved machine now takes their place.
    const used=new Set();for(const s of Object.values(S.sessions||{}))if(s&&s.ex)for(const e of s.ex)used.add(e.m);if(S.draft)for(const e of S.draft.ex)if(e.sets.some(x=>isDone(e,x)))used.add(e.m);
    for(const k in c.mach){const m=c.mach[k];if(m&&m.gym===to&&!moved.has(k)&&exs.has(m.ex)&&!used.has(k)&&!m.name&&!m.notes&&!m.prof){delete c.mach[k];const e=c.ex[m.ex];if(e)e.mach=e.mach.filter(x=>x!==k)}}
    c.gyms=c.gyms.filter(g=>g.id!==from);saveConfig();repointDraft();render();toast(`${n} machine${n>1?'s':''} moved to ${tn}`)})};
ACT['ex-mv']=b=>{const a=C().days[b.dataset.day],i=+b.dataset.i,j=i+(+b.dataset.d);if(j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];saveConfig();syncDraft();render()};
const mOpts=(cur)=>`<option value="">–</option>${MUSCLES.map(m=>`<option${m===cur?' selected':''}>${m}</option>`).join('')}`;
function exSheet(id,day){const e=X(id);
  openSheet(shHead(esc(e.name))+`<label class="fl">Name<input class="in" id="eName" value="${esc(e.name)}"></label>
  <label class="tg"><input type="checkbox" id="eUni"${uniOf(id,pickMachine(id))?' checked':''}><span>One arm at a time${C().gyms.length>1?' at '+esc(gymName(C().gym)):''} (log left and right)</span></label>${C().gyms.length>1?'<small class="meta">Each gym keeps its own setting: see Machines below.</small>':''}
  <label class="tg"><input type="checkbox" id="eBw"${e.bw?' checked':''}><span>Bodyweight exercise (log added weight)</span></label>
  <div class="g2"><label class="fl">Main muscle<select class="in" id="eM1">${mOpts(e.m1)}</select></label><label class="fl">Also works (half set)<select class="in" id="eM2">${mOpts(e.m2)}</select></label>
  <label class="fl">Rep min<input class="in" id="eMin" inputmode="numeric" value="${e.repMin??''}" placeholder="${C().settings.repMin}"></label><label class="fl">Rep max<input class="in" id="eMax" inputmode="numeric" value="${e.repMax??''}" placeholder="${C().settings.repMax}"></label></div>
  <label class="fl">Working sets<input class="in" id="eSets" inputmode="numeric" value="${e.sets??''}" placeholder="${C().settings.sets}"></label>
  <h3>Machines</h3>${e.mach.map(M).filter(m=>m&&!m.gone).sort(hereFirst).map(m=>`<button class="li tl" data-a="m-edit" data-id="${esc(m.id)}"><span class="grow"><b>${esc(mLabel(m))}</b><small class="meta">${m.name?' · '+esc(gymName(m.gym)):''} · ${uniOf(e.id,m.id)?'one arm':'both arms'} · ${m.unit==='pin'?'pin':'lbs'} · steps ${fw(m.step)}</small></span>${ICON.chev}</button>`).join('')}
  <button class="btn sm" data-a="m-new">${ICON.plus} Add machine</button>
  <div class="col"><button class="btn primary" data-a="ex-save">Save</button><button class="btn ghost" data-a="ex-rm">Remove from ${day==='upper'?'Upper':'Lower'} day</button></div>`);ES={id,day}}
let ES=null;
ACT['ex-edit']=b=>exSheet(b.dataset.id,b.dataset.day);
ACT['m-edit']=b=>{const back=Object.assign({},ES);machSheet(b.dataset.id,ES.id,null);MS.back=back};
ACT['m-new']=()=>{const back=Object.assign({},ES);machSheet(null,ES.id,null);MS.back=back};
ACT['ex-save']=()=>{const e=X(ES.id);e.name=$('#eName').value.trim()||e.name;const want=$('#eUni').checked;
  // One gym: this is the exercise's default. Several: it sets only this gym's machines; other gyms keep theirs.
  if(C().gyms.length<2){e.uni=want;for(const k of e.mach){const m=M(k);if(m)delete m.uni}}
  else for(const k of e.mach){const m=M(k);if(m&&!m.gone&&m.gym===C().gym){if(want===!!e.uni)delete m.uni;else m.uni=want}}
  if(S.draft){let ch=false;for(const x of S.draft.ex)if(x.id===e.id&&fitLayout(x))ch=true;if(ch)saveDraft(true)}e.bw=$('#eBw').checked;e.m1=$('#eM1').value;e.m2=$('#eM2').value;
  e.repMin=num($('#eMin').value);e.repMax=num($('#eMax').value);const ns=num($('#eSets').value),was=e.sets;e.sets=ns;
  if(S.draft&&ns!==was)for(const x of S.draft.ex)if(x.id===e.id&&!x.sets.some(y=>isDone(x,y)))x.sets=mkEntry(x.id).sets.map(()=>blankSet(x)),prefill(x),saveDraft(true);
  saveConfig();syncDraft();closeSheet();render();toast('Saved')};
ACT['ex-rm']=()=>{const {id,day}=ES;ask('Remove from this day?','Its history stays in your log and charts.','Remove',()=>{C().days[day]=C().days[day].filter(x=>x!==id);saveConfig();syncDraft();render()})};
ACT['ex-add']=b=>{const day=b.dataset.day;openSheet(shHead('Add exercise')+`<label class="fl">Name<input class="in" id="nName"></label><label class="tg"><input type="checkbox" id="nUni"><span>One arm at a time</span></label><label class="fl">Main muscle<select class="in" id="nM1">${mOpts('')}</select></label><button class="btn primary wide" data-a="ex-add-save" data-day="${day}">Add</button>`)};
ACT['ex-add-save']=b=>{const n=$('#nName').value.trim();if(!n)return;const id=newExercise(n,$('#nUni').checked,$('#nM1').value,C().gym);
  C().days[b.dataset.day].push(id);saveConfig();const live=S.draft&&S.draft.type===b.dataset.day;syncDraft();closeSheet();render();toast(live?'Added to today’s workout too':'Added')};
// backup
function backupJson(){const o={app:'logbook',v:1,exported:new Date().toISOString(),config:S.config};for(const k in COLS)if(!NOLOCAL[k])o[k]=S[k];return JSON.stringify(o)}
ACT.export=async()=>{const json=backupJson(),fn='logbook-backup-'+today()+'.json';
  if(DL){try{await DL.save({filename:fn,data:json});toast('Backup saved');return}catch(e){}}
  showJson(json)};
function showJson(json){openSheet(shHead('Copy your backup')+`<p class="meta">Downloads aren’t available here. Copy this text and keep it somewhere safe, like a note.</p><textarea class="in mono" readonly rows="8">${esc(json)}</textarea><button class="btn primary wide" data-a="copy">Copy</button>`)}
ACT.copy=()=>{const json=backupJson();try{navigator.clipboard.writeText(json).then(()=>toast('Backup copied'),()=>showJson(json))}catch(e){showJson(json)}};
ACT.import=()=>$('#impF').click();
CHG.import=async t=>{const f=t.files&&t.files[0];if(!f)return;let d;try{d=JSON.parse(await f.text())}catch(e){toast('That file isn’t a backup');return}
  if(!d||(d.app!=='logbook'&&d.app!=='redline')){toast('That file isn’t a Logbook backup');return}let n=0;
  if(d.config&&(d.config.updatedAt||0)>(S.config.updatedAt||0)){S.config=migrate(d.config);saveConfig()}
  for(const k in COLS){if(NOLOCAL[k]||!d[k])continue;for(const id in d[k]){const r=d[k][id],l=S[k][id];if(r&&typeof r==='object'&&(!l||(r.updatedAt||0)>(l.updatedAt||0))){S[k][id]=r;saveItem(k,id);n++}}}
  t.value='';render();toast(`Restored ${n} entries`)};

// ---------------- events + boot ----------------
document.addEventListener('click',ev=>{if(ev.target.id==='sw'){closeSheet();return}
  if(W&&ev.target.closest&&ev.target.closest('#wo'))ensureAudio();
  const b=ev.target.closest&&ev.target.closest('[data-a]');if(!b||/^(SELECT|INPUT|TEXTAREA)$/.test(b.tagName))return;const f=ACT[b.dataset.a];if(f){ev.preventDefault();f(b,ev)}});
document.addEventListener('change',ev=>{const t=ev.target,k=t.dataset&&t.dataset.c;if(k&&CHG[k])CHG[k](t,ev)});
document.addEventListener('input',ev=>{const t=ev.target,k=t.dataset&&t.dataset.in;if(k&&INP[k])INP[k](t,ev)});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&!$('#sw').hidden)closeSheet()});
addEventListener('pagehide',writeLocal);document.addEventListener('visibilitychange',()=>{if(document.hidden)writeLocal()});
function boot(){loadLocal();if(MERGED){writeLocal();mark('cfg');toast(`Moved ${MERGED} machines to ${gymName(C().gym)}`);MERGED=0}render();initDb()}
