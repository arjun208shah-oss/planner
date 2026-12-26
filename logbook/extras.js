// Logbook — bodyweight, pain notes, weekly review, research page, boot.
const okImg=s=>typeof s==='string'&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s);
function errText(e){return {not_granted:'Claude access wasn’t allowed for this page. Allow it when asked to use this feature.',rate_limited:'You’ve hit a Claude usage limit. Try again later.',
  image_rejected:'One of the images couldn’t be used. Try a JPEG or PNG screenshot.',invalid_json:'Claude’s answer couldn’t be read. Try again.',session_expired:'Sign in to Claude again, then retry.',
  refused:'Claude declined that request.',sampling_disabled:'Claude isn’t available for this account here.',images_unavailable:'Images can’t be sent from this view.',prompt_too_large:'Too much data at once. Try fewer pages.'}[e&&e.code]||'Something went wrong. Try again.'}
function renderMd(el,text){el.replaceChildren();let ul=null;
  for(const raw of String(text).split('\n')){const line=raw.replace(/\*\*/g,'').trim();if(!line){ul=null;continue}
    if(/^#{1,3}\s/.test(line)){ul=null;const h=document.createElement('h3');h.textContent=line.replace(/^#+\s*/,'');el.append(h)}
    else if(/^[-•*]\s/.test(line)){if(!ul){ul=document.createElement('ul');el.append(ul)}const li=document.createElement('li');li.textContent=line.replace(/^[-•*]\s*/,'');ul.append(li)}
    else{ul=null;const p=document.createElement('p');p.textContent=line;el.append(p)}}}

ACT.ref=b=>{const k=b.dataset.k;openSheet(shHead('Source')+refBox(k)+(REFS[k]&&REFS[k].a?`<p class="meta">${esc(REFS[k].a)}</p>`:''))};

// ---------------- bodyweight (Settings): used for total load on bodyweight exercises ----------------
function bwCard(){const l=bwList(),cur=latestBw();
  return `<div class="card"><h2>Bodyweight</h2><p class="meta">${cur?`Now ${fw(cur)} lbs${l[0]?', logged '+esc(fYd(l[0].date)):''}. `:''}Used to work out your total load on bodyweight exercises like pull-ups.</p><div class="row"><input class="in" id="bwIn" inputmode="decimal" placeholder="lbs" aria-label="Bodyweight in lbs"><button class="btn primary" data-a="bw-add">Log</button></div>
  ${l.slice(0,3).map(x=>`<div class="li"><span class="grow">${esc(fYd(x.date))}</span><b>${fw(x.lbs)}</b><button class="ib" data-a="bw-del" data-id="${esc(x.id)}" aria-label="Delete">${ICON.x}</button></div>`).join('')}</div>`}
ACT['bw-add']=()=>{const v=num($('#bwIn').value);if(!v||v<50||v>600){toast('Enter a weight in lbs');return}upsert('bw',{id:rid(),date:today(),lbs:v});render();toast('Logged')};
ACT['bw-del']=b=>{removeItem('bw',b.dataset.id);render()};

// ---------------- pain note on an exercise ----------------
let PN=null;
ACT.pain=b=>{PN={i:+b.dataset.i,part:'',lvl:null};const e=W.ex[PN.i];
  openSheet(shHead('Pain note')+`<p class="meta">${esc(e.name)}${e.pain?' · now: '+esc(e.pain):''}</p><div class="fl">Where<div class="chips">${PARTS.map(p=>`<button class="tog" data-a="pn-p" data-v="${esc(p)}">${esc(p)}</button>`).join('')}</div></div>
  <div class="fl">How bad, 1 mild to 10 severe<div class="rgrid r10">${[1,2,3,4,5,6,7,8,9,10].map(v=>`<button data-a="pn-l" data-v="${v}">${v}</button>`).join('')}</div></div>
  <label class="fl">Notes<input class="in" id="pnNote" placeholder="e.g. sharp at the bottom of the rep"></label><div class="col"><button class="btn primary" data-a="pn-save">Save</button>${e.pain?'<button class="btn ghost" data-a="pn-del">Remove note</button>':''}</div>
  <p class="meta">Pain that is sharp, keeps getting worse, or comes with swelling, numbness or weakness is worth getting checked by a doctor or physical therapist.</p>`)};
ACT['pn-p']=b=>{PN.part=b.dataset.v;$$('#sheet button[data-a="pn-p"]').forEach(x=>x.classList.toggle('on',x.dataset.v===PN.part))};
ACT['pn-l']=b=>{PN.lvl=+b.dataset.v;$$('#sheet button[data-a="pn-l"]').forEach(x=>x.classList.toggle('on',+x.dataset.v===PN.lvl))};
ACT['pn-save']=()=>{if(!PN.part){toast('Pick where');return}const n=$('#pnNote').value.trim(),e=W&&W.ex[PN.i];if(e)e.pain=`Pain${PN.lvl?' '+PN.lvl+'/10':''} · ${PN.part}${n?' · '+n:''}`;if(WM==='draft')saveDraft();closeSheet();toast('Note saved')};
ACT['pn-del']=()=>{const e=W&&W.ex[PN.i];if(e)delete e.pain;if(WM==='draft')saveDraft();closeSheet();toast('Note removed')};

// ---------------- weekly review ----------------
function reviewStart(){const t=new Date(),ws=weekStart(t);return t.getDay()===0?ws:new Date(ws.getTime()-7*DAY)}
function weekStats(ws){const t0=ws.getTime(),t1=t0+7*DAY,inR=d=>{const x=pY(d).getTime();return x>=t0&&x<t1};
  const ss=sessions().filter(s=>s.start>=t0&&s.start<t1),prog=[],stl=[],seen=new Set();
  for(const s of ss)for(const e of s.ex){if(e.skip||!e.m||seen.has(e.id+e.m))continue;seen.add(e.id+e.m);
    const prevS=sessions().find(p=>p.start<t0&&p.ex.some(x=>x.id===e.id&&x.m===e.m&&!x.skip&&x.sets.some(y=>isDone(x,y))));
    const latest=ss.find(p=>p.ex.some(x=>x.id===e.id&&x.m===e.m&&!x.skip)),le=latest.ex.find(x=>x.id===e.id&&x.m===e.m);
    if(prevS){const pe=prevS.ex.find(x=>x.id===e.id&&x.m===e.m);if(bestE1(le,latest)>bestE1(pe,prevS)*1.005)prog.push(e.name)}
    if(stall(e.id,e.m))stl.push(e.name)}
  const bw=bwList().filter(x=>inR(x.date));
  return {lifts:ss.length,sets:ss.reduce((n,s)=>n+s.ex.reduce((m,e)=>m+e.sets.length,0),0),prs:ss.reduce((n,s)=>n+(s.prs||[]).length,0),prog,stl,
    pain:ss.flatMap(s=>s.ex.filter(e=>e.pain).map(e=>e.name+': '+e.pain)),bw:bw.length>1?r1(bw[0].lbs-bw[bw.length-1].lbs):null}}
let RVW=null,RCTL=null;
ACT.review=()=>{RVW=reviewStart();drawReview()};
function drawReview(){const ws=RVW,id=ymd(ws),w=weekStats(ws),rv=S.rv[id]&&!S.rv[id].deleted?S.rv[id]:null,t=(v,l)=>`<div><div class="v">${v==null?'–':v}</div><div class="lbl">${l}</div></div>`;
  openSheet(shHead('Week of '+esc(fS(ws.getTime())))+`<div class="row"><button class="btn sm ghost" data-a="rv-prev">← Earlier</button><span class="grow"></span>${ymd(ws)<ymd(reviewStart())?'<button class="btn sm ghost" data-a="rv-next">Later →</button>':''}</div>
  <div class="stats">${t(w.lifts,'Workouts')}${t(w.sets,'Working sets')}${t(w.prs,'PRs')}</div>
  ${w.prog.length?`<p><b>Progressed:</b> ${esc(w.prog.join(', '))}</p>`:''}${w.stl.length?`<p class="redt"><b>Stalled:</b> ${esc(w.stl.join(', '))}</p>`:''}
  ${w.pain.length?`<p class="meta">Pain notes: ${esc(w.pain.join('; '))}</p>`:''}${w.bw!=null?`<p class="meta">Bodyweight ${w.bw>=0?'+':''}${w.bw} lbs</p>`:''}
  <h3>Takeaways</h3><div class="md" id="rvOut">${rv?'':'<p class="meta">Claude turns this week into wins, things to watch, and one to three focuses for next week, with sources.</p>'}</div>
  ${SAMPLE?`<button class="btn ${rv?'ghost':'primary'} wide" data-a="rv-go">${rv?'Rewrite':'Write my weekly takeaways'}</button>`:''}`);
  if(rv){const o=$('#rvOut');if(o)renderMd(o,rv.text)}}
ACT['rv-prev']=()=>{RVW=new Date(RVW.getTime()-7*DAY);drawReview()};ACT['rv-next']=()=>{RVW=new Date(RVW.getTime()+7*DAY);drawReview()};
function reviewPrompt(ws){const id=ymd(ws),w=weekStats(ws),keys=['plotkin','pelland','robinson','sleep15'];
  return `Write a short weekly review for a lifter who alternates upper and lower days and takes rest days when needed. Week of ${id}.
DATA: workouts ${w.lifts}, working sets ${w.sets}, PRs ${w.prs}, machines progressed: ${w.prog.join(', ')||'none'}, stalled: ${w.stl.join(', ')||'none'}; pain notes: ${w.pain.join('; ')||'none'}; bodyweight change ${w.bw??'not logged'}.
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
  <p class="meta">Official guidelines are labeled separately: they aren’t studies.</p><p class="meta"><b>Eligible isn’t the same as certain.</b> Passing this bar only gets a study in. How much to trust a tip depends on how many studies agree, how big and well run they were, and how close they are to you, the way GRADE rates evidence. That’s why one small trial is labeled low to moderate certainty, not proven.</p></details>`+
    Object.entries(groups).map(([g,ks])=>`<h3>${esc(g)}</h3>${ks.map(k=>{const r=REFS[k];return `<div class="refbox"><b>${esc(r.t)}</b>${refQual(k)}<p>${esc(r.f)}</p>${r.a?`<p class="meta"><b>In the app:</b> ${esc(r.a)}</p>`:''}${r.q?`<p class="meta"><b>Strength:</b> ${esc(r.q)}</p>`:''}${refLink(k)}</div>`}).join('')}`).join(''))};

boot();
