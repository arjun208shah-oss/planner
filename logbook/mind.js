// Logbook — Mind section (check-ins, journal, study, slump mode, patterns), weekly review, research page, boot.
let CKD=null,JE=null,STX=null,SLA='Gym',ICTL=null;
const slider=(grp,k,lab,v,lo,hi)=>`<label class="sl"><span>${lab}<small>${lo} → ${hi}</small></span><input type="range" min="1" max="10" step="1" value="${v==null?5:v}" data-in="${grp}" data-k="${k}" aria-label="${lab}"><b id="${grp}-${k}">${v==null?'–':v}</b></label>`;
const RATE=[['mot','Motivation','none','fired up'],['mood','Mood','low','great'],['en','Energy','drained','full'],['st','Stress','calm','maxed']];
function weekSnap(date){const t1=pY(date).getTime()+DAY,t0=t1-7*DAY,inR=d=>{const t=pY(d).getTime();return t>=t0&&t<t1};
  const g=items('sp').filter(x=>inR(x.date)),vt=items('vt').filter(x=>inR(x.date)),ck=items('ck').filter(x=>inR(x.date)),st=items('st').filter(x=>inR(x.date));
  const a=(arr,k)=>{const v=arr.map(x=>x[k]).filter(n=>n!=null);return v.length?r1(avg(v)):null};
  return {lifts:sessions().filter(s=>s.start>=t0&&s.start<t1).length,games:g.length,sleep:a(vt,'sleep'),rhr:a(vt,'rhr'),mot:a(ck,'mot'),stress:a(ck,'st'),study:st.reduce((s,x)=>s+(x.min||0),0)}}
const snapTxt=w=>w?[`${w.lifts} lift${w.lifts===1?'':'s'}`,`${w.games} game${w.games===1?'':'s'}`,w.sleep!=null?`${w.sleep} h sleep`:'',w.study?`${w.study} min studying`:'',w.rhr!=null?`resting HR ${w.rhr}`:''].filter(Boolean).join(' · '):'';
function patterns(){const ck=items('ck').filter(c=>c.mot!=null),rows=[],prev=d=>ymd(new Date(pY(d).getTime()-DAY));
  const liftOn=new Set(sessions().map(s=>ymd(new Date(s.start)))),gameOn=new Set(items('sp').map(x=>x.date));
  const cmp=(label,alt,test)=>{const A=[],B=[];for(const c of ck){const r=test(c);if(r==null)continue;(r?A:B).push(c.mot)}if(A.length>=3&&B.length>=3)rows.push({label,alt,a:avg(A),b:avg(B),na:A.length,nb:B.length})};
  cmp('After 7+ hours of sleep','under 7',c=>{const v=S.vt[c.date];return v&&!v.deleted&&v.sleep!=null?v.sleep>=7:null});
  cmp('The day after a lift','no lift the day before',c=>liftOn.has(prev(c.date)));
  cmp('The day after a game','no game the day before',c=>gameOn.has(prev(c.date)));
  cmp('When stress was 7 or higher','stress under 7',c=>c.st!=null?c.st>=7:null);
  const sparks={};items('jr').filter(j=>j.high!==false).forEach(j=>(j.tags||[]).forEach(t=>{sparks[t]=(sparks[t]||0)+1}));
  const st=items('st').filter(s=>s.focus!=null),A=st.filter(s=>liftOn.has(s.date)||gameOn.has(s.date)).map(s=>s.focus),B=st.filter(s=>!(liftOn.has(s.date)||gameOn.has(s.date))).map(s=>s.focus);
  return {rows,sparks:Object.entries(sparks).sort((a,b)=>b[1]-a[1]).slice(0,5),study:A.length>=3&&B.length>=3?{a:avg(A),b:avg(B),na:A.length,nb:B.length}:null,nck:ck.length}}
function patternsHtml(pt){const r=pt.rows.map(x=>`<div class="pat"><span class="grow">${esc(x.label)}</span><b class="${x.a>=x.b?'up':''}">${r1(x.a)}</b><small>vs ${r1(x.b)} ${esc(x.alt)}</small></div>`).join('');
  return (r?`<p class="meta">Average motivation (1–10). Days counted: needs 3+ on each side.</p>${r}`:`<p class="meta">${pt.nck<6?`Patterns appear after about a week of daily check-ins (${pt.nck} so far).`:'Not enough contrast yet. Keep checking in, and log sleep in Vitals.'}</p>`)+
  (pt.study?`<div class="pat"><span class="grow">Study focus on days you trained or played</span><b class="${pt.study.a>=pt.study.b?'up':''}">${r1(pt.study.a)}</b><small>vs ${r1(pt.study.b)} other days</small></div>`:'')+
  (pt.sparks.length?`<p class="meta">What sparked your motivated stretches: ${pt.sparks.map(([t,n])=>esc(t)+' ×'+n).join(', ')}</p>`:'')+`<p class="meta">These are your own correlations, not proof of cause.</p>`}
function vMind(){const d=today(),ck=S.ck[d]&&!S.ck[d].deleted?S.ck[d]:null;CKD=ck?clone(ck):{id:d,date:d,mot:null,mood:null,en:null,st:null};
  const cks=items('ck').filter(c=>pY(c.date).getTime()>now()-60*DAY).sort((a,b)=>a.date<b.date?-1:1),pt=patterns(),ins=S.ins.patterns&&!S.ins.patterns.deleted?S.ins.patterns:null;
  const ser=RATE.map(([k,l],i)=>({name:l,dash:k==='st',pts:cks.filter(c=>c[k]!=null).map(c=>({t:pY(c.date).getTime()+43200000,v:c[k]}))})).filter(s=>s.pts.length);
  if(cks.length>1)chart('mfig',ser,{y0:0,y1:10.5,tip:(p,s)=>fS(p.t)+' · '+s.name+' '+p.v});
  const jr=items('jr').sort((a,b)=>a.date<b.date?1:-1),st=items('st').sort((a,b)=>a.date<b.date?1:-1);
  return `<div class="card"><div class="row"><h2 class="grow">Today’s check-in</h2>${ck?'<span class="chip">Saved</span>':''}</div>${RATE.map(([k,l,lo,hi])=>slider('ck',k,l,CKD[k],lo,hi)).join('')}<button class="btn primary wide" data-a="ck-save">${ck?'Update':'Save'} check-in</button></div>
  <button class="btn big primary" data-a="slump">I’m in a slump<small>Your best past entries and patterns</small></button>
  <div class="row two"><button class="btn" data-a="jr-new">${ICON.plus} Journal entry</button><button class="btn" data-a="st-new">${ICON.plus} Log study</button></div>
  ${cks.length>1?`<div class="card"><h2>Last 60 days</h2>${figHtml('mfig',210)}${legend(ser)}</div>`:''}
  <div class="card"><div class="row"><h2 class="grow">Your patterns</h2>${SAMPLE?`<button class="btn sm${ins?' ghost':' primary'}" data-a="ins-go">${ins?'Re-analyze':'Analyze'}</button>`:''}</div>${patternsHtml(pt)}
  <div id="insOut" class="md"></div><button class="btn sm ghost" id="insStop" data-a="ins-stop" hidden>Stop</button>${ins?`<p class="meta">Analysis from ${esc(fD(ins.at))}, citing only the Mind sources in Research.</p>`:SAMPLE?'<p class="meta">Claude reads your check-ins, entries, sleep, training and study logs and writes takeaways with sources.</p>':''}</div>
  <div class="card"><h2>Journal</h2>${jr.slice(0,8).map(j=>`<button class="li tl" data-a="jr-view" data-id="${esc(j.id)}"><span class="grow"><b>${esc(j.title||'Untitled entry')}</b><small class="meta"> · ${esc(fYd(j.date))}${j.high!==false?' · motivated':''}</small><br><small class="meta">${esc(String(j.text||'').slice(0,90))}${String(j.text||'').length>90?'…':''}</small></span>${ICON.chev}</button>`).join('')||'<p class="meta">When you feel locked in, write down why. Future you will read it here.</p>'}</div>
  <div class="card"><h2>Study sessions</h2>${st.slice(0,6).map(x=>`<button class="li tl" data-a="st-edit" data-id="${esc(x.id)}"><span class="grow"><b>${esc(x.subj||'Study')}</b><small class="meta"> · ${esc(fYd(x.date))} · ${x.min} min${x.focus?' · focus '+x.focus+'/10':''}</small></span>${ICON.chev}</button>`).join('')||'<p class="meta">Log study time and focus to see how it lines up with training.</p>'}</div>
  <p class="meta help">If things feel heavy, talk to someone you trust. In the US you can call or text 988 any time.</p>`}
POST.push(()=>{if(TAB==='health'&&HT==='mind'){const ins=S.ins.patterns;const o=$('#insOut');if(o&&ins&&!ins.deleted)renderMd(o,ins.text)}});
INP.ck=t=>{CKD[t.dataset.k]=+t.value;const b=$('#ck-'+t.dataset.k);if(b)b.textContent=t.value};
ACT['ck-save']=()=>{if(RATE.every(([k])=>CKD[k]==null)){toast('Move at least one slider');return}const o=clone(CKD);delete o.deleted;upsert('ck',o);render();toast('Checked in')};

// journal
function jrSheet(id){const ck=S.ck[today()]&&!S.ck[today()].deleted?S.ck[today()]:{};
  JE=id&&S.jr[id]?clone(S.jr[id]):{id:rid(),date:today(),title:'',text:'',mot:ck.mot??null,mood:ck.mood??null,en:ck.en??null,st:ck.st??null,tags:[],areas:[],high:true};
  openSheet(shHead(id?'Edit entry':'Journal entry')+`<label class="fl">Title (optional)<input class="in" id="jT" value="${esc(JE.title)}" placeholder="e.g. Locked in before finals"></label>
  <label class="fl">What’s going on? What’s driving you, and what do you value about it?<textarea class="in tall" id="jX" placeholder="Write it how you’d say it to a friend.">${esc(JE.text)}</textarea></label>
  ${RATE.map(([k,l,lo,hi])=>slider('je',k,l,JE[k],lo,hi)).join('')}
  <div class="fl">What sparked it<div class="chips">${SPARKS.map(t=>`<button class="tog${JE.tags.includes(t)?' on':''}" data-a="jr-tag" data-v="${esc(t)}">${esc(t)}</button>`).join('')}</div></div>
  <div class="fl">Area<div class="chips">${AREAS.map(t=>`<button class="tog${JE.areas.includes(t)?' on':''}" data-a="jr-area" data-v="${esc(t)}">${esc(t)}</button>`).join('')}</div></div>
  <label class="tg"><input type="checkbox" id="jH"${JE.high!==false?' checked':''}><span>A motivated stretch I want to come back to</span></label>
  <label class="fl">Date<input class="in" type="date" id="jD" value="${esc(JE.date)}"></label>
  <div class="col"><button class="btn primary" data-a="jr-save">Save entry</button>${id?'<button class="btn ghost" data-a="jr-del">Delete</button>':''}</div><p class="meta">Saved with a snapshot of that week: lifts, games, sleep and study.</p>`)}
INP.je=t=>{JE[t.dataset.k]=+t.value;const b=$('#je-'+t.dataset.k);if(b)b.textContent=t.value};
const togIn=(arr,v)=>{const i=arr.indexOf(v);if(i>=0)arr.splice(i,1);else arr.push(v)};
ACT['jr-tag']=b=>{togIn(JE.tags,b.dataset.v);b.classList.toggle('on')};ACT['jr-area']=b=>{togIn(JE.areas,b.dataset.v);b.classList.toggle('on')};
ACT['jr-new']=()=>jrSheet(null);
ACT['jr-save']=()=>{JE.title=$('#jT').value.trim();JE.text=$('#jX').value.trim();JE.high=$('#jH').checked;JE.date=$('#jD').value||today();if(!JE.text&&!JE.title){toast('Write something first');return}
  JE.week=weekSnap(JE.date);upsert('jr',JE);closeSheet();render();toast('Entry saved')};
ACT['jr-del']=()=>{const id=JE.id;ask('Delete this entry?','It can’t be recovered.','Delete',()=>{removeItem('jr',id);render()})};
const entryCard=j=>`<div class="entry"><div class="row"><b class="grow">${esc(j.title||'Untitled entry')}</b><small class="meta">${esc(fYd(j.date))}</small></div>
  <div class="chips sm">${RATE.filter(([k])=>j[k]!=null).map(([k,l])=>`<span class="chip">${l} ${j[k]}</span>`).join('')}</div>
  <p class="pre">${esc(j.text)}</p>${(j.tags||[]).length?`<p class="meta">Sparked by: ${esc(j.tags.join(', '))}</p>`:''}${j.week?`<p class="meta">That week: ${esc(snapTxt(j.week))}</p>`:''}</div>`;
ACT['jr-view']=b=>{const j=S.jr[b.dataset.id];if(!j)return;openSheet(shHead('Journal')+entryCard(j)+`<button class="btn wide" data-a="jr-edit" data-id="${esc(j.id)}">Edit</button>`)};
ACT['jr-edit']=b=>jrSheet(b.dataset.id);

// study
function stSheet(id){STX=id&&S.st[id]?clone(S.st[id]):{id:rid(),date:today(),min:null,subj:'',focus:null,note:''};
  openSheet(shHead(id?'Edit study session':'Study session')+`<div class="g2"><label class="fl">Minutes<input class="in" id="sM" inputmode="numeric" value="${esc(STX.min??'')}"></label><label class="fl">Date<input class="in" type="date" id="sD" value="${esc(STX.date)}"></label></div>
  <label class="fl">Subject (optional)<input class="in" id="sS" value="${esc(STX.subj)}"></label>
  <div class="fl">Focus, 1 scattered to 10 locked in<div class="rgrid r10">${[1,2,3,4,5,6,7,8,9,10].map(v=>`<button class="${STX.focus===v?'on':''}" data-a="st-f" data-v="${v}">${v}</button>`).join('')}</div></div>
  <label class="fl">Notes<input class="in" id="sN" value="${esc(STX.note)}"></label><div class="col"><button class="btn primary" data-a="st-save">Save</button>${id?'<button class="btn ghost" data-a="st-del">Delete</button>':''}</div>`)}
ACT['st-new']=()=>stSheet(null);ACT['st-edit']=b=>stSheet(b.dataset.id);
ACT['st-f']=b=>{STX.focus=+b.dataset.v;$$('#sheet button[data-a="st-f"]').forEach(x=>x.classList.toggle('on',+x.dataset.v===STX.focus))};
ACT['st-save']=()=>{STX.min=num($('#sM').value);STX.date=$('#sD').value||today();STX.subj=$('#sS').value.trim();STX.note=$('#sN').value.trim();if(!(STX.min>0)){toast('Add the minutes');return}upsert('st',STX);closeSheet();render();toast('Saved')};
ACT['st-del']=()=>{const id=STX.id;ask('Delete this session?','It will be removed.','Delete',()=>{removeItem('st',id);render()})};

// slump mode
function slumpSheet(){const ent=items('jr').filter(j=>j.high!==false&&(!(j.areas||[]).length||j.areas.includes(SLA))).sort((a,b)=>(b.mot||0)-(a.mot||0)||(a.date<b.date?1:-1)).slice(0,3),ins=S.ins.patterns&&!S.ins.patterns.deleted?S.ins.patterns:null;
  openSheet(shHead('You’ve been here before')+seg('sl-a',SLA,AREAS.map(a=>[a,a]))+`<h3>When you were locked in</h3>`+(ent.length?ent.map(entryCard).join(''):'<p class="meta">No motivated entries for this yet. Next time you feel locked in, write one. This is where it comes back to you.</p>')+
    `<h3>Your patterns</h3>${patternsHtml(patterns())}`+(ins?'<h3>From your last analysis</h3><div class="md" id="slIns"></div>':'')+`<p class="meta help">If things feel heavy, talk to someone you trust. In the US you can call or text 988 any time.</p>`);
  if(ins){const o=$('#slIns');if(o)renderMd(o,ins.text)}}
ACT.slump=()=>slumpSheet();ACT['sl-a']=b=>{SLA=b.dataset.v;slumpSheet()};
const MINDREFS=['noetel24','gordon18','palmer24','sleep15','ntoumanis21','sheeran25','garrett24','meta25'];
function insPrompt(){const p=C().profile,ck=items('ck').filter(c=>pY(c.date).getTime()>now()-90*DAY).sort((a,b)=>a.date<b.date?-1:1);
  const days=[];for(let i=59;i>=0;i--){const d=ymd(new Date(now()-i*DAY)),l=sessions().filter(s=>ymd(new Date(s.start))===d).length,g=items('sp').filter(x=>x.date===d).length,v=S.vt[d],sm=items('st').filter(x=>x.date===d).reduce((s,x)=>s+(x.min||0),0);
    if(l||g||(v&&v.sleep!=null)||sm)days.push(`${d}: lift ${l}, game ${g}${v&&v.sleep!=null?', sleep '+v.sleep+'h':''}${sm?', study '+sm+'min':''}`)}
  const jr=items('jr').sort((a,b)=>a.date<b.date?1:-1).slice(0,20),pt=patterns();
  return `You are helping a ${p.age?p.age+'-year-old ':''}lifter and student understand their own motivation from their journal and logs. Be warm, direct and specific to their data. Do not diagnose anything.

CONTEXT: They alternate upper and lower lifting days, up to 6 or 7 a week, and take rest days when they want one (none are planned), play pickup basketball and flag football for fun (not competitive), and are studying. Ratings are 1–10 (stress: 10 = most stressed).

DAILY CHECK-INS (date: motivation, mood, energy, stress)
${ck.map(c=>`${c.date}: ${c.mot??'-'}, ${c.mood??'-'}, ${c.en??'-'}, ${c.st??'-'}`).join('\n')||'none yet'}

TRAINING, SLEEP, STUDY BY DAY (last 60 days)
${days.join('\n')||'none yet'}

JOURNAL ENTRIES (newest first)
${jr.map(j=>`[${j.date}] ${j.high!==false?'MOTIVATED':'other'}${j.title?' "'+j.title+'"':''} ratings ${RATE.map(([k,l])=>l+' '+(j[k]??'-')).join(', ')}; sparked by: ${(j.tags||[]).join(', ')||'-'}; areas: ${(j.areas||[]).join(', ')||'-'}\n${String(j.text||'').slice(0,600)}`).join('\n\n')||'none yet'}

COMPUTED PATTERNS (average motivation)
${pt.rows.map(r=>`${r.label}: ${r1(r.a)} (n=${r.na}) vs ${r.alt}: ${r1(r.b)} (n=${r.nb})`).join('\n')||'not enough data'}
${pt.study?`Study focus on training/game days ${r1(pt.study.a)} vs other days ${r1(pt.study.b)}`:''}

EVIDENCE YOU MAY CITE (as [1], [2]...; cite nothing else, never invent studies)
${MINDREFS.map((k,i)=>`[${i+1}] ${REFS[k].c}: ${REFS[k].f}`).join('\n')}

WRITE these sections, each starting with "## ":
## What comes before your best stretches — from their data and entries.
## What drags you down — from their data and entries.
## Your own words for a slump — 2–4 short quotes or paraphrases from their motivated entries that they can reread.
## Worth trying — 2–3 concrete ideas tied to the evidence above, e.g. an if-then plan for their most common slump.
Use "- " bullets, short sentences, under 400 words. Say plainly when the data is too thin to conclude something. If anything in the entries suggests hopelessness, self-harm or a crisis, gently encourage them to talk to someone they trust and mention they can call or text 988 in the US.`}
ACT['ins-go']=async b=>{if(!SAMPLE)return;if(isOff()){toast('You’re offline. This needs a connection, so try again when you’re back online.');return}const out=$('#insOut'),stop=$('#insStop');out.textContent='Thinking…';if(stop)stop.hidden=false;b.disabled=true;ICTL=new AbortController();
  try{const {text}=await SAMPLE(insPrompt(),{signal:ICTL.signal,cache:false,onText:({text})=>{const o=$('#insOut');if(o)renderMd(o,text)}});upsert('ins',{id:'patterns',text,at:now()});render()}
  catch(e){const o=$('#insOut');if(o){if(e&&e.code==='cancelled'){if(e.text)renderMd(o,e.text);else o.textContent='Stopped.'}else o.textContent=errText(e)}if(stop)stop.hidden=true;b.disabled=false}};
ACT['ins-stop']=()=>{if(ICTL)ICTL.abort()};

// ---------------- weekly review ----------------
function reviewStart(){const t=new Date(),ws=weekStart(t);return t.getDay()===0?ws:new Date(ws.getTime()-7*DAY)}
function weekStats(ws){const t0=ws.getTime(),t1=t0+7*DAY,inR=d=>{const x=pY(d).getTime();return x>=t0&&x<t1};
  const ss=sessions().filter(s=>s.start>=t0&&s.start<t1),prog=[],stl=[],seen=new Set();
  for(const s of ss)for(const e of s.ex){if(e.skip||!e.m||seen.has(e.id+e.m))continue;seen.add(e.id+e.m);
    const prevS=sessions().find(p=>p.start<t0&&p.ex.some(x=>x.id===e.id&&x.m===e.m&&!x.skip&&x.sets.some(y=>isDone(x,y))));
    const latest=ss.find(p=>p.ex.some(x=>x.id===e.id&&x.m===e.m&&!x.skip)),le=latest.ex.find(x=>x.id===e.id&&x.m===e.m);
    if(prevS){const pe=prevS.ex.find(x=>x.id===e.id&&x.m===e.m);if(bestE1(le,latest)>bestE1(pe,prevS)*1.005)prog.push(e.name)}
    if(stall(e.id,e.m))stl.push(e.name)}
  const g=items('sp').filter(x=>inR(x.date)),vt=items('vt').filter(x=>inR(x.date)),ck=items('ck').filter(x=>inR(x.date)),st=items('st').filter(x=>inR(x.date)),so=items('so').filter(x=>inR(x.date));
  const a=(arr,k)=>{const v=arr.map(x=>x[k]).filter(n=>n!=null);return v.length?r1(avg(v)):null};
  let sx=0;const sp=C().supps;for(let i=0;i<7;i++){const r=S.sx[ymd(new Date(t0+i*DAY))];if(r&&!r.deleted&&r.taken&&sp.length&&sp.every(s=>r.taken[s.n]))sx++}
  const bw=bwList().filter(x=>inR(x.date));
  return {lifts:ss.length,sets:ss.reduce((n,s)=>n+s.ex.reduce((m,e)=>m+e.sets.length,0),0),prog,stl,games:g.length,gmin:g.reduce((s,x)=>s+(x.min||0),0),load:g.reduce((s,x)=>s+(x.load||0),0),kcal:Math.round(g.reduce((s,x)=>s+(x.kcal||0),0)),
    sleep:a(vt,'sleep'),rhr:a(vt,'rhr'),mot:a(ck,'mot'),mood:a(ck,'mood'),en:a(ck,'en'),stress:a(ck,'st'),ckn:ck.length,entries:items('jr').filter(x=>inR(x.date)).length,
    study:st.reduce((s,x)=>s+(x.min||0),0),focus:a(st,'focus'),supp:sx,pain:so.map(x=>x.part),bw:bw.length>1?r1(bw[0].lbs-bw[bw.length-1].lbs):null}}
let RVW=null,RCTL=null;
ACT.review=()=>{RVW=reviewStart();drawReview()};
function drawReview(){const ws=RVW,id=ymd(ws),w=weekStats(ws),rv=S.rv[id]&&!S.rv[id].deleted?S.rv[id]:null,t=(v,l)=>`<div><div class="v">${v==null?'–':v}</div><div class="lbl">${l}</div></div>`;
  openSheet(shHead('Week of '+esc(fS(ws.getTime())))+`<div class="row"><button class="btn sm ghost" data-a="rv-prev">← Earlier</button><span class="grow"></span>${ymd(ws)<ymd(reviewStart())?'<button class="btn sm ghost" data-a="rv-next">Later →</button>':''}</div>
  <div class="stats">${t(w.lifts+'/6','Lifts')}${t(w.sets,'Working sets')}${t(w.games,'Games')}</div><div class="stats">${t(w.sleep,'Avg sleep (h)')}${t(w.mot,'Avg motivation')}${t(w.study,'Study minutes')}</div>
  ${w.prog.length?`<p><b>Progressed:</b> ${esc(w.prog.join(', '))}</p>`:''}${w.stl.length?`<p class="redt"><b>Stalled:</b> ${esc(w.stl.join(', '))}</p>`:''}
  <p class="meta">Games ${w.gmin} min, load ${w.load}, ~${w.kcal} kcal · resting HR ${w.rhr??'–'} · mood ${w.mood??'–'}, energy ${w.en??'–'}, stress ${w.stress??'–'} · supplements all taken ${w.supp}/7 days${w.pain.length?' · sore/pain: '+esc(w.pain.join(', ')):''}${w.bw!=null?' · bodyweight '+(w.bw>=0?'+':'')+w.bw+' lbs':''}</p>
  <h3>Takeaways</h3><div class="md" id="rvOut">${rv?'':'<p class="meta">Claude turns this week into wins, things to watch, and one to three focuses for next week, with sources.</p>'}</div>
  ${SAMPLE?`<button class="btn ${rv?'ghost':'primary'} wide" data-a="rv-go">${rv?'Rewrite':'Write my weekly takeaways'}</button>`:''}`);
  if(rv){const o=$('#rvOut');if(o)renderMd(o,rv.text)}}
ACT['rv-prev']=()=>{RVW=new Date(RVW.getTime()-7*DAY);drawReview()};ACT['rv-next']=()=>{RVW=new Date(RVW.getTime()+7*DAY);drawReview()};
function reviewPrompt(ws){const id=ymd(ws),w=weekStats(ws),keys=['plotkin','pelland','robinson','sleep15','palmer24','noetel24','garrett24','sheeran25','mclaren18'];
  return `Write a short weekly review for a ${C().profile.age?C().profile.age+'-year-old ':''}lifter (6-day upper/lower split, plus casual pickup basketball and flag football, and studying). Week of ${id}.
DATA: lifts ${w.lifts}/6, working sets ${w.sets}, machines progressed: ${w.prog.join(', ')||'none'}, stalled: ${w.stl.join(', ')||'none'}; games ${w.games} (${w.gmin} min, load ${w.load}); average sleep ${w.sleep??'not logged'} h; resting HR ${w.rhr??'not logged'}; average motivation ${w.mot??'-'}, mood ${w.mood??'-'}, energy ${w.en??'-'}, stress ${w.stress??'-'} (${w.ckn} check-ins); journal entries ${w.entries}; study ${w.study} min, focus ${w.focus??'-'}; supplements fully taken ${w.supp}/7 days; soreness/pain: ${w.pain.join(', ')||'none'}; bodyweight change ${w.bw??'not logged'}.
EVIDENCE YOU MAY CITE (as [1], [2]...; nothing else, never invent studies):
${keys.map((k,i)=>`[${i+1}] ${REFS[k].c}: ${REFS[k].f}`).join('\n')}
WRITE sections starting with "## ": ## Wins, ## Watch, ## Next week’s focus (1–3 concrete actions). "- " bullets, under 220 words, no fluff. Say when data is missing rather than guessing.`;}
ACT['rv-go']=async b=>{if(!SAMPLE)return;if(isOff()){toast('You’re offline. This needs a connection, so try again when you’re back online.');return}const ws=RVW,id=ymd(ws),prompt=reviewPrompt(ws);
  const o=$('#rvOut');o.textContent='Thinking…';b.disabled=true;RCTL=new AbortController();
  try{const {text}=await SAMPLE(prompt,{signal:RCTL.signal,cache:false,onText:({text})=>{const x=$('#rvOut');if(x)renderMd(x,text)}});upsert('rv',{id,text,at:now()});drawReview()}
  catch(e){const x=$('#rvOut');if(x)x.textContent=e&&e.code==='cancelled'?'Stopped.':errText(e);b.disabled=false}};

// ---------------- research ----------------
ACT.research=()=>{const groups={};for(const k in REFS)(groups[REFS[k].g]||(groups[REFS[k].g]=[])).push(k);
  openSheet(shHead('Research behind the app')+`<p class="meta">Every rule, flag and note in Logbook, with the source and how strong it is. Claude’s written takeaways may cite only these.</p>
  <details class="card crit"><summary><b>How studies are chosen</b></summary><p class="meta">The same bar systematic reviews use to include a study:</p><ul class="brs">
  <li>Published in a peer-reviewed journal. No preprints, blogs or conference abstracts.</li>
  <li>Healthy adult humans.</li>
  <li>Training studies: randomized, or each person trains both conditions (one limb each); at least 6 weeks; muscle measured directly (MRI or ultrasound) or strength tested.</li>
  <li>Short-term studies: a controlled comparison, such as randomized order or a control group.</li>
  <li>Measurement studies: checked against an accepted reference, like a tested 1RM or measured body fat.</li>
  <li>Reviews: systematic reviews and meta-analyses only, not opinion-style reviews.</li></ul>
  <p class="meta">Official guidelines (AHA/ACC, KDIGO, AASM) and FDA notices are labeled separately: they aren’t studies, but they are what doctors follow.</p><p class="meta"><b>Eligible isn’t the same as certain.</b> Passing this bar only gets a study in. How much to trust a tip depends on how many studies agree, how big and well run they were, and how close they are to you, the way GRADE rates evidence. That’s why one small trial is labeled low to moderate certainty, not proven.</p></details>`+
    Object.entries(groups).map(([g,ks])=>`<h3>${esc(g)}</h3>${ks.map(k=>{const r=REFS[k];return `<div class="refbox"><b>${esc(r.t)}</b>${refQual(k)}<p>${esc(r.f)}</p>${r.a?`<p class="meta"><b>In the app:</b> ${esc(r.a)}</p>`:''}${r.q?`<p class="meta"><b>Strength:</b> ${esc(r.q)}</p>`:''}${refLink(k)}</div>`}).join('')}`).join(''))};

boot();
