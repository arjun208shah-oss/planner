// Logbook — Wellness tab: body + photos, cardio (games), vitals + soreness, bloodwork labs.
function vHealth(){const sub={mind:vMind,body:vBody,cardio:vCardio,vitals:vVitals,labs:vLabs}[HT]||vMind;
  return `${pageHead('Wellness')}<div class="segs">${seg('ht',HT,[['mind','Mind'],['body','Body'],['cardio','Cardio'],['vitals','Vitals'],['labs','Labs']])}</div>${sub()}`}
ACT.ht=b=>{HT=b.dataset.v;render()};
const okImg=s=>typeof s==='string'&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s);
function errText(e){return {not_granted:'Claude access wasn’t allowed for this page. Allow it when asked to use this feature.',rate_limited:'You’ve hit a Claude usage limit. Try again later.',
  image_rejected:'One of the images couldn’t be used. Try a JPEG or PNG screenshot.',invalid_json:'Claude’s answer couldn’t be read. Try again.',session_expired:'Sign in to Claude again, then retry.',
  refused:'Claude declined that request.',sampling_disabled:'Claude isn’t available for this account here.',images_unavailable:'Images can’t be sent from this view.',prompt_too_large:'Too much data at once. Try fewer pages.'}[e&&e.code]||'Something went wrong. Try again.'}
function renderMd(el,text){el.replaceChildren();let ul=null;
  for(const raw of String(text).split('\n')){const line=raw.replace(/\*\*/g,'').trim();if(!line){ul=null;continue}
    if(/^#{1,3}\s/.test(line)){ul=null;const h=document.createElement('h3');h.textContent=line.replace(/^#+\s*/,'');el.append(h)}
    else if(/^[-•*]\s/.test(line)){if(!ul){ul=document.createElement('ul');el.append(ul)}const li=document.createElement('li');li.textContent=line.replace(/^[-•*]\s*/,'');ul.append(li)}
    else{ul=null;const p=document.createElement('p');p.textContent=line;el.append(p)}}}

// ---------------- Body ----------------
function vBody(){const l=bwList(),last=l[0],h=C().heightIn,cur=last?last.lbs:num(C().profile.bw0),bmi=cur&&h?703*cur/(h*h):null;
  const base=last?pY(last.date).getTime():0,ago=last?l.find(x=>pY(x.date).getTime()<=base-27*DAY):null;
  if(l.length>1)chart('bwfig',[{name:'Bodyweight',pts:l.slice().reverse().map(x=>({t:pY(x.date).getTime()+43200000,v:x.lbs}))}],{tip:p=>fS(p.t)+' · '+fw(p.v)+' lbs'});
  return `<div class="card hero2"><div class="lbl">Bodyweight</div><div class="big">${cur?fw(cur):'–'}<small> lbs</small></div>
  <div class="meta">${last?`Logged ${esc(fYd(last.date))}`:cur?'From your profile. Log a weigh-in below.':'Log your first weigh-in below.'}${ago?` · ${last.lbs-ago.lbs>=0?'+':''}${fw(r1(last.lbs-ago.lbs))} lbs vs 4 weeks ago`:''}</div>
  ${bmi?`<div class="meta">BMI ${r1(bmi)} · reference only for muscular people <button class="why" data-a="ref" data-k="bmi25">Why</button></div>`:h?'':'<div class="meta">Add your height in Settings to see BMI.</div>'}</div>
  <div class="card"><h2>Log a weigh-in</h2><div class="row"><input class="in" id="bwIn" inputmode="decimal" placeholder="lbs" aria-label="Bodyweight in lbs"><input class="in" type="date" id="bwDate" value="${today()}" aria-label="Date"><button class="btn primary" data-a="bw-add">Log</button></div><p class="meta">Same time of day, ideally after waking, keeps the trend honest.</p></div>
  ${l.length>1?`<div class="card">${figHtml('bwfig',220)}</div>`:''}
  ${l.length?`<div class="card"><h2>Recent</h2>${l.slice(0,8).map(x=>`<div class="li"><span class="grow">${esc(fYd(x.date))}</span><b>${fw(x.lbs)}</b><button class="ib" data-a="bw-del" data-id="${esc(x.id)}" aria-label="Delete">${ICON.x}</button></div>`).join('')}</div>`:''}
  ${photosCard()}`}
ACT['bw-add']=()=>{const v=num($('#bwIn').value),d=$('#bwDate').value||today();if(!v||v<50||v>600){toast('Enter a weight in lbs');return}upsert('bw',{id:rid(),date:d,lbs:v});render();toast('Logged')};
ACT['bw-del']=b=>{removeItem('bw',b.dataset.id);render()};
ACT.ref=b=>{const k=b.dataset.k;openSheet(shHead('Source')+refBox(k)+(REFS[k]&&REFS[k].a?`<p class="meta">${esc(REFS[k].a)}</p>`:''))};

// photos: stored only in the private cloud store, never in this device's storage
let PHD=null;
function photosCard(){if(!ROOT)return `<div class="card"><h2>Progress photos</h2><p class="meta">Photos are saved only to your private Claude data, so they need this page open while signed in to Claude.</p></div>`;
  const ph=items('ph').filter(p=>okImg(p.img)).sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:0);const poses=[...new Set(ph.map(p=>p.pose))].filter(p=>ph.filter(x=>x.pose===p).length>1);
  return `<div class="card"><div class="row"><h2 class="grow">Progress photos</h2><button class="btn sm" data-a="ph-add">${ICON.plus} Add</button></div><input type="file" id="phF" accept="image/*" data-c="phf" hidden>
  ${ph.length?`<div class="pgrid">${ph.slice(0,12).map(p=>`<button class="pth" data-a="ph-view" data-id="${esc(p.id)}"><img src="${esc(p.img)}" alt="${esc(p.pose)} photo, ${esc(fYd(p.date))}"><small>${esc(fS(pY(p.date).getTime()))} · ${esc(p.pose)}</small></button>`).join('')}</div>`:'<p class="meta">Same spot, same light, same time of day makes comparisons fair.</p>'}
  ${poses.length?`<div class="row wrap">${poses.map(p=>`<button class="btn sm" data-a="ph-cmp" data-v="${esc(p)}">Compare ${esc(p)}: first vs latest</button>`).join('')}</div>`:''}
  <p class="meta">Private: nobody else can see them, even if you share this page.</p></div>`}
ACT['ph-add']=()=>{if(isOff()){toast('Photos upload straight to your account, so they need a connection.');return}$('#phF').click()};
async function shrink(file,maxSide,q){const url=URL.createObjectURL(file);try{const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=url});
  let w=img.naturalWidth,h=img.naturalHeight;const s=Math.min(1,maxSide/Math.max(w,h));w=Math.round(w*s);h=Math.round(h*s);const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(img,0,0,w,h);
  let d=c.toDataURL('image/jpeg',q);while(d.length>220000&&q>.3){q-=.08;d=c.toDataURL('image/jpeg',q)}return d}finally{URL.revokeObjectURL(url)}}
CHG.phf=async t=>{const f=t.files&&t.files[0];t.value='';if(!f)return;let img;try{img=await shrink(f,900,.78)}catch(e){toast('That image couldn’t be opened');return}
  PHD={id:rid(),date:today(),pose:'front',img,note:''};
  openSheet(shHead('New progress photo')+`<img class="phbig" src="${esc(img)}" alt="Preview">${seg('ph-pose','front',[['front','Front'],['side','Side'],['back','Back']])}<label class="fl">Date<input class="in" type="date" id="phDate" value="${today()}"></label><button class="btn primary wide" data-a="ph-save">Save privately</button>`)};
ACT['ph-pose']=b=>{PHD.pose=b.dataset.v;$$('#sheet .seg button').forEach(x=>x.classList.toggle('on',x.dataset.v===PHD.pose))};
ACT['ph-save']=()=>{if(!PHD||!ROOT)return;PHD.date=$('#phDate').value||today();upsert('ph',PHD);PHD=null;closeSheet();render();toast('Photo saved')};
ACT['ph-view']=b=>{const p=S.ph[b.dataset.id];if(!p||!okImg(p.img))return;openSheet(shHead(esc(fYd(p.date))+' · '+esc(p.pose))+`<img class="phbig" src="${esc(p.img)}" alt="Progress photo"><button class="btn ghost wide" data-a="ph-del" data-id="${esc(p.id)}">Delete photo</button>`)};
ACT['ph-del']=b=>{const id=b.dataset.id;ask('Delete this photo?','It will be removed from your private data.','Delete',()=>{removeItem('ph',id);render()})};
ACT['ph-cmp']=b=>{const ph=items('ph').filter(p=>p.pose===b.dataset.v&&okImg(p.img)).sort((a,c)=>a.date<c.date?-1:1);if(ph.length<2)return;const a=ph[0],z=ph[ph.length-1];
  openSheet(shHead('Compare '+esc(b.dataset.v))+`<div class="cmp"><figure><img src="${esc(a.img)}" alt="First"><figcaption>${esc(fYd(a.date))}</figcaption></figure><figure><img src="${esc(z.img)}" alt="Latest"><figcaption>${esc(fYd(z.date))}</figcaption></figure></div>`)};

// ---------------- Cardio / games ----------------
const sportName=x=>{const s=SPORTS[x.sport]||SPORTS.ot,k=s.k.find(k=>k[0]===x.kind);return x.sport==='ot'?(x.label||'Other activity'):s.n+(k&&x.kind!=='game'?' · '+k[1].toLowerCase():'')};
const kcalOf=(met,min,lbs)=>lbs&&met&&min?met*3.5*(lbs/2.20462)/200*min:null;
let SPX=null;
function sportSheet(id){SPX=id&&S.sp[id]?clone(S.sp[id]):{id:rid(),date:today(),sport:'bb',kind:'game',min:60,rpe:null,hrAvg:null,hrMax:null,met:null,label:'',notes:''};drawSport()}
function spRead(){const x=SPX,g=id=>$(id);if(!g('#spDate'))return;x.date=g('#spDate').value||today();x.min=num(g('#spMin').value);x.hrAvg=num(g('#spHa').value);x.hrMax=num(g('#spHm').value);x.notes=g('#spNotes').value.trim();
  if(g('#spKind'))x.kind=g('#spKind').value;if(x.sport==='ot'){x.label=g('#spLabel').value.trim();x.met=num(g('#spMet').value)}}
const spMet=x=>x.sport==='ot'?(x.met||6):((SPORTS[x.sport].k.find(k=>k[0]===x.kind)||[])[2]||6);
function drawSport(){const x=SPX,s=SPORTS[x.sport];if(!s.k.some(k=>k[0]===x.kind))x.kind=s.k[0][0];const exists=S.sp[x.id]&&!S.sp[x.id].deleted;
  openSheet(shHead(exists?'Edit session':'Log a game or cardio')+seg('sp-s',x.sport,[['bb','Basketball'],['ff','Flag football'],['ot','Other']])+
  `<label class="fl">Type<select class="in" id="spKind" data-c="spcalc">${s.k.map(k=>`<option value="${k[0]}"${k[0]===x.kind?' selected':''}>${k[1]} · MET ${k[2]}</option>`).join('')}</select></label>`+
  (x.sport==='ot'?`<div class="g2"><label class="fl">Activity<input class="in" id="spLabel" value="${esc(x.label||'')}" placeholder="e.g. Jog"></label><label class="fl">MET value<input class="in" id="spMet" inputmode="decimal" data-in="spcalc" value="${esc(x.met||6)}"></label></div>`:'')+
  `<div class="g2"><label class="fl">Date<input class="in" type="date" id="spDate" value="${esc(x.date)}" data-c="spcalc"></label><label class="fl">Minutes<input class="in" id="spMin" inputmode="numeric" data-in="spcalc" value="${esc(x.min??'')}"></label></div>
  <div class="fl">Effort for the whole session, 1 easy to 10 max<div class="rgrid r10">${[1,2,3,4,5,6,7,8,9,10].map(v=>`<button class="${x.rpe===v?'on':''}" data-a="sp-rpe" data-v="${v}">${v}</button>`).join('')}</div></div>
  <div class="g2"><label class="fl">Avg heart rate (optional)<input class="in" id="spHa" inputmode="numeric" value="${esc(x.hrAvg??'')}"></label><label class="fl">Max heart rate (optional)<input class="in" id="spHm" inputmode="numeric" value="${esc(x.hrMax??'')}"></label></div>
  <label class="fl">Notes<input class="in" id="spNotes" value="${esc(x.notes||'')}"></label><p class="kcal" id="spK"></p>
  <div class="col"><button class="btn primary" data-a="sp-save">Save</button>${exists?'<button class="btn ghost" data-a="sp-del">Delete</button>':''}</div>`);spCalc()}
function spCalc(){const x=SPX;spRead();const el=$('#spK');if(!el)return;const met=spMet(x),lbs=bwAt(x.date),k=kcalOf(met,x.min,lbs);
  el.textContent=(k?`≈ ${Math.round(k)} kcal (MET ${met} × ${x.min} min at ${fw(lbs)} lbs).`:lbs?'Add minutes to estimate calories.':'Add your bodyweight in Health → Body to estimate calories.')+(x.rpe&&x.min?` Training load ${x.rpe*x.min}.`:'')}
INP.spcalc=()=>spCalc();CHG.spcalc=()=>spCalc();
ACT['sp-s']=b=>{spRead();SPX.sport=b.dataset.v;SPX.kind=SPORTS[SPX.sport].k[0][0];drawSport()};
ACT['sp-rpe']=b=>{SPX.rpe=+b.dataset.v;$$('#sheet .rgrid button').forEach(x=>x.classList.toggle('on',+x.dataset.v===SPX.rpe));spCalc()};
ACT['sport-new']=()=>sportSheet(null);ACT['sport-edit']=b=>sportSheet(b.dataset.id);
ACT['sp-save']=()=>{spRead();const x=SPX;if(!(x.min>0)){toast('Add the minutes');return}x.met=spMet(x);x.kcal=kcalOf(x.met,x.min,bwAt(x.date));x.load=x.rpe?x.rpe*x.min:null;upsert('sp',x);closeSheet();render();toast('Session saved')};
ACT['sp-del']=()=>{const id=SPX.id;ask('Delete this session?','It will be removed from your history.','Delete',()=>{removeItem('sp',id);render()})};
function vCardio(){const l=items('sp').sort((a,b)=>a.date<b.date?1:-1),ws=weekStart(new Date()).getTime(),weeks=[];
  for(let i=7;i>=0;i--){const a=ws-i*7*DAY,b=a+7*DAY,w=l.filter(x=>{const t=pY(x.date).getTime();return t>=a&&t<b});weeks.push({t:a,n:w.length,min:w.reduce((s,x)=>s+(x.min||0),0),load:w.reduce((s,x)=>s+(x.load||0),0),kcal:w.reduce((s,x)=>s+(x.kcal||0),0)})}
  const cw=weeks[7],mx=Math.max(1,...weeks.map(w=>w.load||w.min));
  return `<button class="btn primary wide" data-a="sport-new">${ICON.plus} Log a game or cardio</button>
  <div class="stats"><div><div class="v">${cw.n}</div><div class="lbl">Sessions this week</div></div><div><div class="v">${cw.min}</div><div class="lbl">Minutes</div></div><div><div class="v">${Math.round(cw.kcal)||'–'}</div><div class="lbl">Est. kcal</div></div></div>
  <div class="card"><h2>Weekly training load</h2><p class="meta">Effort × minutes for each session, summed by week.</p><div class="bars">${weeks.map(w=>`<div class="bar"><span>${esc(fS(w.t))}</span><div class="track"><i style="width:${(w.load||0)/mx*100}%"></i></div><b>${w.load||'–'}<small> · ${w.n}</small></b></div>`).join('')}</div><p class="meta">Number after the dot = sessions.</p>${srcBtn('mclaren18')}</div>
  ${l.length?`<div class="card"><h2>Recent</h2>${l.slice(0,10).map(x=>`<button class="li tl" data-a="sport-edit" data-id="${esc(x.id)}"><span class="grow"><b>${esc(sportName(x))}</b><small class="meta"> · ${esc(fYd(x.date))}</small><br><small class="meta">${x.min} min${x.rpe?' · effort '+x.rpe:''}${x.kcal?' · ~'+Math.round(x.kcal)+' kcal':''}${x.hrAvg?' · avg HR '+x.hrAvg:''}</small></span>${ICON.chev}</button>`).join('')}</div>`:''}
  <p class="meta">Calories are rough estimates from published activity values. ${srcBtn('compendium')}</p>`}

// ---------------- Vitals + soreness ----------------
let VD=null,VM='rhr';
const bpCat=(s,d)=>s==null||d==null?null:(s>=140||d>=90)?['Stage 2','bad']:(s>=130||d>=80)?['Stage 1','bad']:s>=120?['Elevated','mid']:['Normal','good'];
function vVitals(){if(!VD)VD=today();const v=S.vt[VD]&&!S.vt[VD].deleted?S.vt[VD]:{},vt=items('vt').sort((a,b)=>a.date<b.date?1:-1),wk=vt.filter(x=>pY(x.date).getTime()>now()-7*DAY);
  const a=k=>{const xs=wk.map(x=>x[k]).filter(n=>n!=null);return xs.length?avg(xs):null},lb=vt.find(x=>x.sys!=null&&x.dia!=null),cat=lb?bpCat(lb.sys,lb.dia):null,sl=a('sleep');
  const MS={rhr:['Resting HR','bpm'],sleep:['Sleep','h'],bp:['Blood pressure','mmHg'],hrv:['HRV','ms']};
  const pts=k=>vt.filter(x=>x[k]!=null).slice().reverse().map(x=>({t:pY(x.date).getTime()+43200000,v:x[k]}));let arr=[];
  if(VM==='bp')arr=[{name:'Systolic',pts:pts('sys')},{name:'Diastolic',pts:pts('dia')}].filter(s=>s.pts.length);else{const p=pts(VM);if(p.length)arr=[{name:MS[VM][0],pts:p}]}
  if(arr.length&&arr.some(s=>s.pts.length>1))chart('vfig',arr,{lines:VM==='sleep'?[{v:7,label:'7 h'}]:VM==='bp'?[{v:130,label:'130'},{v:80,label:'80'}]:[],tip:(p,s)=>fS(p.t)+' · '+s.name+' '+fw(r1(p.v))+' '+MS[VM][1]});
  const so=items('so').sort((x,y)=>x.date<y.date?1:-1),cut=ymd(new Date(now()-30*DAY)),parts={};so.filter(x=>x.date>=cut).forEach(x=>{parts[x.part]=(parts[x.part]||0)+1});
  const top=Object.entries(parts).sort((x,y)=>y[1]-x[1]).slice(0,4);
  return `<div class="stats"><div><div class="v">${a('rhr')?Math.round(a('rhr')):'–'}</div><div class="lbl">Resting HR, 7-day avg</div></div><div><div class="v${sl!=null&&sl<7?' redt':''}">${sl!=null?r1(sl):'–'}</div><div class="lbl">Sleep, 7-day avg</div></div><div><div class="v">${lb?lb.sys+'/'+lb.dia:'–'}</div><div class="lbl">${cat?`<span class="cat ${cat[1]}">${cat[0]}</span>`:'Latest BP'}</div></div></div>
  <div class="card"><div class="row"><h2 class="grow">Daily check-in</h2><input class="in w-date" type="date" value="${VD}" data-c="vdate" aria-label="Date"></div>
  <div class="g2"><label class="fl">Resting heart rate<input class="in" id="vR" inputmode="numeric" placeholder="bpm" value="${esc(v.rhr??'')}"></label><label class="fl">Sleep last night<input class="in" id="vS" inputmode="decimal" placeholder="hours" value="${esc(v.sleep??'')}"></label>
  <label class="fl">Blood pressure (top)<input class="in" id="vSy" inputmode="numeric" placeholder="systolic" value="${esc(v.sys??'')}"></label><label class="fl">Blood pressure (bottom)<input class="in" id="vDi" inputmode="numeric" placeholder="diastolic" value="${esc(v.dia??'')}"></label></div>
  <label class="fl">HRV, if you use an app<input class="in" id="vH" inputmode="numeric" placeholder="ms" value="${esc(v.hrv??'')}"></label><button class="btn primary wide" data-a="v-save">Save check-in</button>
  <p class="meta">No watch? Right after waking, count your pulse for 30 seconds and double it.</p></div>
  <div class="card"><div class="row wrap">${seg('vm',VM,[['rhr','Resting HR'],['sleep','Sleep'],['bp','BP'],['hrv','HRV']])}</div>${arr.some(s=>s.pts.length>1)?figHtml('vfig',210)+(arr.length>1?legend(arr):''):'<p class="meta">Two or more check-ins draw a trend here.</p>'}
  ${VM==='bp'?srcBtn('bp25'):VM==='sleep'?srcBtn('sleep15'):''}</div>
  <div class="card"><div class="row"><h2 class="grow">Soreness and pain</h2><button class="btn sm" data-a="so-new">${ICON.plus} Log</button></div>
  ${top.length?`<p class="meta">Last 30 days: ${top.map(([p,n])=>esc(p)+' ×'+n).join(', ')}</p>`:''}
  ${so.slice(0,6).map(x=>`<div class="li"><span class="grow"><b>${esc(x.part)}</b> <small class="meta">${x.kind==='pain'?'pain':'soreness'} ${x.lvl?x.lvl+'/10':''}${x.ex?' · '+esc(x.ex):''} · ${esc(fYd(x.date))}</small>${x.note?`<br><small class="meta">${esc(x.note)}</small>`:''}</span><button class="ib" data-a="so-del" data-id="${esc(x.id)}" aria-label="Delete">${ICON.x}</button></div>`).join('')||'<p class="meta">Nothing logged. Tag a body part when something’s sore so patterns show up.</p>'}</div>`}
CHG.vdate=t=>{VD=t.value||today();render()};ACT.vm=b=>{VM=b.dataset.v;render()};
ACT['v-save']=()=>{const o=Object.assign({},S.vt[VD]&&!S.vt[VD].deleted?S.vt[VD]:{},{id:VD,date:VD,rhr:num($('#vR').value),sleep:num($('#vS').value),sys:num($('#vSy').value),dia:num($('#vDi').value),hrv:num($('#vH').value)});delete o.deleted;
  upsert('vt',o);render();const c=bpCat(o.sys,o.dia);toast(c?'Saved · BP '+c[0].toLowerCase():'Saved')};
let SO=null;
function soSheet(pre){SO=Object.assign({id:rid(),date:today(),part:'',kind:'sore',lvl:null,ex:'',note:''},pre||{});
  openSheet(shHead('Soreness or pain')+seg('so-k',SO.kind,[['sore','Soreness'],['pain','Pain']])+`<div class="fl">Where<div class="chips">${PARTS.map(p=>`<button class="tog${SO.part===p?' on':''}" data-a="so-p" data-v="${esc(p)}">${esc(p)}</button>`).join('')}</div></div>
  <div class="fl">How bad, 1 mild to 10 severe<div class="rgrid r10">${[1,2,3,4,5,6,7,8,9,10].map(v=>`<button data-a="so-l" data-v="${v}">${v}</button>`).join('')}</div></div>
  <div class="g2"><label class="fl">Exercise (optional)<input class="in" id="soEx" value="${esc(SO.ex)}"></label><label class="fl">Date<input class="in" type="date" id="soDate" value="${SO.date}"></label></div>
  <label class="fl">Notes<input class="in" id="soNote" placeholder="e.g. sharp at the bottom of the rep"></label><button class="btn primary wide" data-a="so-save">Save</button>
  <p class="meta">Pain that is sharp, keeps getting worse, or comes with swelling, numbness or weakness is worth getting checked by a doctor or physical therapist.</p>`)}
ACT['so-new']=()=>soSheet();
ACT.pain=b=>{const i=+b.dataset.i;soSheet({ex:W.ex[i].name,kind:'pain',cardI:i})};
ACT['so-k']=b=>{SO.kind=b.dataset.v;$$('#sheet .seg button').forEach(x=>x.classList.toggle('on',x.dataset.v===SO.kind))};
ACT['so-p']=b=>{SO.part=b.dataset.v;$$('#sheet button[data-a="so-p"]').forEach(x=>x.classList.toggle('on',x.dataset.v===SO.part))};
ACT['so-l']=b=>{SO.lvl=+b.dataset.v;$$('#sheet button[data-a="so-l"]').forEach(x=>x.classList.toggle('on',+x.dataset.v===SO.lvl))};
ACT['so-save']=()=>{if(!SO.part){toast('Pick where');return}SO.ex=$('#soEx').value.trim();SO.date=$('#soDate').value||today();SO.note=$('#soNote').value.trim();const ci=SO.cardI;delete SO.cardI;upsert('so',SO);
  if(ci!=null&&W&&W.ex[ci]){W.ex[ci].pain=`${SO.kind==='pain'?'Pain':'Soreness'}${SO.lvl?' '+SO.lvl+'/10':''} · ${SO.part}${SO.note?' · '+SO.note:''}`;if(WM==='draft')saveDraft()}
  closeSheet();if(ci==null)render();toast('Logged')};
ACT['so-del']=b=>{removeItem('so',b.dataset.id);render()};

// ---------------- Labs ----------------
let LSEL=null,LDRAFT=null,LCTL=null,LTR=null;
const PDFJS='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
// Tamper check: hashes of the exact files (identical to the official pdfjs-dist 3.11.174 package). The browser refuses a file that doesn't match.
const PDFJS_SRI={'pdf.min.js':'sha384-/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e','pdf.worker.min.js':'sha384-SnzOobpRMLXZ52iJvZm/C0fYw0OQemTXzTjIsdsfMcrCtCEe9qgzxTd3RSklO5x2'};
const loadScript=(src,sri)=>new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;if(sri){s.integrity=sri;s.crossOrigin='anonymous'}s.onload=res;s.onerror=()=>rej(new Error('load'));document.head.appendChild(s)});
let pdfP=null;
function pdfjs(){return pdfP||(pdfP=(async()=>{await loadScript(PDFJS+'pdf.min.js',PDFJS_SRI['pdf.min.js']);await loadScript(PDFJS+'pdf.worker.min.js',PDFJS_SRI['pdf.worker.min.js']);const L=window.pdfjsLib||window['pdfjs-dist/build/pdf'];if(!L)throw new Error('pdf');L.GlobalWorkerOptions.workerSrc=PDFJS+'pdf.worker.min.js';return L})().catch(e=>{pdfP=null;throw e}))}
async function pdfToImages(file,max){const L=await pdfjs(),doc=await L.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}).promise,out=[];
  for(let p=1;p<=Math.min(doc.numPages,max);p++){const page=await doc.getPage(p),v0=page.getViewport({scale:1}),vp=page.getViewport({scale:Math.min(2.2,1800/Math.max(v0.width,v0.height))});
    const c=document.createElement('canvas');c.width=Math.floor(vp.width);c.height=Math.floor(vp.height);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
    await page.render({canvasContext:x,viewport:vp}).promise;const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.88));if(b)out.push(b)}return out}
const flagOf=m=>m.v==null?'':m.lo!=null&&m.v<m.lo?'L':m.hi!=null&&m.v>m.hi?'H':'';
const mkey=m=>String(m.std||m.n||'').trim().toLowerCase();
function preDraw(date){const t1=pY(date).getTime(),t0=t1-7*DAY,ls=sessions().filter(s=>s.start>=t0&&s.start<t1),gs=items('sp').filter(x=>{const t=pY(x.date).getTime();return t>=t0&&t<t1});
  const lastLift=ls.length?Math.max(1,Math.round((t1-new Date(ls[0].start).setHours(0,0,0,0))/DAY)):null;return {lifts:ls.length,games:gs.length,lastLift}}
const preTxt=p=>`Your log shows ${p.lifts} lifting session${p.lifts===1?'':'s'}${p.lastLift?` (the last ${p.lastLift} day${p.lastLift===1?'':'s'} before)`:''} and ${p.games} game${p.games===1?'':'s'} in the 7 days before this draw.`;
function rangeBar(m){if(m.lo==null&&m.hi==null||m.v==null)return '';const lo=m.lo!=null?m.lo:Math.min(m.v,m.hi)*.6,hi=m.hi!=null?m.hi:Math.max(m.v,m.lo)*1.4,span=(hi-lo)||1,min=Math.min(lo-span*.5,m.v),max=Math.max(hi+span*.5,m.v),f=x=>(x-min)/(max-min)*100;
  return `<div class="rb" aria-hidden="true"><span style="left:${f(lo)}%;width:${f(hi)-f(lo)}%"></span><i class="${flagOf(m)?'bad':''}" style="left:${f(m.v)}%"></i></div>`}
const rangeTxt=m=>m.ref||(m.lo!=null&&m.hi!=null?`${fw(m.lo)}–${fw(m.hi)}`:m.hi!=null?`under ${fw(m.hi)}`:m.lo!=null?`over ${fw(m.lo)}`:'no range');
function vLabs(){const labs=items('lab').sort((a,b)=>a.date<b.date?1:-1);if(!LSEL||!S.lab[LSEL]||S.lab[LSEL].deleted)LSEL=labs[0]?labs[0].id:null;
  const can=!!(SAMPLE&&SLIM&&SLIM.images),L=LSEL?S.lab[LSEL]:null;
  return `<div class="card"><h2>Bloodwork</h2><p class="meta">Upload a photo, screenshot or PDF of your lab report. Claude reads the values, then you check them before they’re saved.</p>
  ${can?`<button class="btn primary wide" data-a="lab-up">${ICON.plus} Upload lab report</button><input type="file" id="labF" accept="image/*,application/pdf" multiple data-c="labf" hidden>`:`<p class="meta">Reading reports needs this page open in Claude while signed in${SAMPLE===null?'':' (checking…)'}.</p>`}
  <button class="lnk" data-a="lab-manual">Type values in instead</button><p class="meta">Not medical advice. Ranges come from your report; talk with your doctor about results.</p></div>
  ${labs.length>1?`<div class="chips">${labs.map(l=>`<button class="tog${l.id===LSEL?' on':''}" data-a="lab-sel" data-id="${esc(l.id)}">${esc(fS(pY(l.date).getTime()))} ${esc(pY(l.date).getFullYear())}</button>`).join('')}</div>`:''}
  ${L?labDetail(L,labs,can):''}`}
function labDetail(L,labs,can){const marks=(L.markers||[]).filter(m=>m&&m.n),out=marks.filter(m=>flagOf(m)),pre=preDraw(L.date),sup=C().supps.map(s=>s.n).join(' ');
  const notes=LAB_NOTES.filter(n=>marks.some(m=>n.keys.includes(mkey(m)))&&(!n.need||n.need.test(sup)));
  const earlier=labs.filter(l=>l.date<L.date),trendKeys=[...new Set(marks.map(mkey))].filter(k=>labs.filter(l=>(l.markers||[]).some(m=>mkey(m)===k&&m.v!=null)).length>1);
  if(trendKeys.length){if(!LTR||!trendKeys.includes(LTR))LTR=trendKeys[0];const pts=labs.slice().reverse().map(l=>{const m=(l.markers||[]).find(m=>mkey(m)===LTR);return m&&m.v!=null?{t:pY(l.date).getTime(),v:m.v,u:m.u}:null}).filter(Boolean),cur=marks.find(m=>mkey(m)===LTR)||{};
    chart('lfig',[{name:cur.n||LTR,pts}],{lines:[cur.lo!=null?{v:cur.lo,label:'low '+fw(cur.lo)}:null,cur.hi!=null?{v:cur.hi,label:'high '+fw(cur.hi)}:null].filter(Boolean),tip:p=>fS(p.t)+' · '+fw(p.v)+' '+(p.u||'')})}
  const panels={};marks.forEach(m=>{(panels[m.p||'Results']||(panels[m.p||'Results']=[])).push(m)});
  const row=m=>{const f=flagOf(m),prev=earlier.map(l=>(l.markers||[]).find(x=>mkey(x)===mkey(m))).find(x=>x&&x.v!=null);
    return `<div class="lrow${f?' flag':''}"><div class="row"><b class="grow">${esc(m.n)}</b><span class="lv">${esc(fw(m.v))} <small>${esc(m.u||'')}</small></span>${f?`<span class="chip warn">${f==='H'?'High':'Low'}</span>`:''}</div>${rangeBar(m)}<div class="meta">Range ${esc(rangeTxt(m))}${prev?` · before: ${esc(fw(prev.v))}`:''}</div></div>`};
  return `<div class="card"><div class="row"><h2 class="grow">${esc(fYd(L.date))}</h2><button class="btn sm ghost" data-a="lab-edit" data-id="${esc(L.id)}">Edit</button></div>
  <p class="meta">${L.lab?esc(L.lab)+' · ':''}${L.fasting===true?'Fasting':L.fasting===false?'Not fasting':'Fasting unknown'} · ${marks.length} results · <b class="${out.length?'redt':''}">${out.length} outside range</b></p><p class="meta">${esc(preTxt(pre))}</p></div>
  ${out.length?`<div class="card"><h2>Outside the lab’s range</h2>${out.map(row).join('')}</div>`:'<div class="card"><h2>Everything in range</h2><p class="meta">All results sit inside the ranges printed on your report.</p></div>'}
  ${notes.length?`<div class="card"><h2>Things that can affect these results</h2>${notes.map(n=>`<details class="note2"><summary>${esc(n.t)}</summary><p>${esc(n.b)}${n.log?' '+esc(preTxt(pre)):''}</p>${n.refs.map(refLink).join('')}</details>`).join('')}</div>`:''}
  <div class="card"><div class="row"><h2 class="grow">Takeaways</h2>${can||SAMPLE?`<button class="btn sm${L.take?' ghost':' primary'}" data-a="lab-take" data-id="${esc(L.id)}">${L.take?'Rewrite':'Write takeaways'}</button>`:''}</div>
  <div id="takeOut" class="md">${L.take?'':'<p class="meta">Claude summarizes what stands out, how your training and supplements may play in, and questions for your doctor, citing only the sources listed in Research.</p>'}</div>
  <button class="btn sm ghost" id="takeStop" data-a="lab-stop" hidden>Stop</button>${L.take?`<p class="meta">Written ${esc(fD(L.take.at))}. Not medical advice.</p>`:''}</div>
  ${trendKeys.length?`<div class="card"><h2>Trends</h2><select class="in" data-c="ltr">${trendKeys.map(k=>`<option value="${esc(k)}"${k===LTR?' selected':''}>${esc((marks.find(m=>mkey(m)===k)||{}).n||k)}</option>`).join('')}</select>${figHtml('lfig',200)}</div>`:'<div class="card"><h2>Trends</h2><p class="meta">Upload your next report and each marker gets a trend line.</p></div>'}
  <details class="card"><summary><b>All ${marks.length} results</b></summary>${Object.entries(panels).map(([p,ms])=>`<h3>${esc(p)}</h3>${ms.map(row).join('')}`).join('')}<button class="btn ghost wide" data-a="lab-del" data-id="${esc(L.id)}">Delete this report</button></details>`}
ACT['lab-sel']=b=>{LSEL=b.dataset.id;render()};CHG.ltr=t=>{LTR=t.value;render()};
ACT['lab-up']=()=>$('#labF').click();
ACT['lab-stop']=()=>{if(LCTL)LCTL.abort()};
CHG.labf=async t=>{const files=[...(t.files||[])];t.value='';if(files.length)await labRead(files)};
const validDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(String(s||''))?s:null;
function labFail(msg){openSheet(shHead('Couldn’t read the report')+`<p>${esc(msg)}</p><div class="col"><button class="btn" data-a="lab-manual">Type values in instead</button><button class="btn ghost" data-a="close">Close</button></div>`)}
function extractPrompt(n){return `You are reading ${n} image(s) of one blood test report. Extract every numeric lab result.
Reply with only JSON in this exact shape:
{"date":"YYYY-MM-DD or null (collection date)","lab":"lab or clinic name or null","fasting":true or false or null,
 "markers":[{"name":"name as printed","std":"standard name","value":12.3,"unit":"mg/dL","low":10,"high":20,"ref":"reference range as printed","panel":"panel name"}]}
Rules:
- value, low and high are numbers or null. For a range like "<200" use low null and high 200; for ">39" use low 39 and high null.
- For std, use one of these names when it fits, otherwise a short common name: ${STD.join(', ')}.
- Include each result once even if it appears on more than one page. Skip anything you cannot read clearly; never guess a number.
- No commentary.`}
async function labRead(files){if(isOff()){toast('You’re offline. This needs a connection, so try again when you’re back online.');return}const max=(SLIM&&SLIM.images&&SLIM.images.maxCount)||5;LCTL=new AbortController();
  openSheet(shHead('Reading your report')+`<p class="meta" id="lp">Preparing pages…</p><div class="spin" aria-hidden="true"></div><button class="btn ghost wide" data-a="lab-stop">Stop</button>`);
  let imgs=[];try{for(const f of files){if(imgs.length>=max)break;if(f.type==='application/pdf'||/\.pdf$/i.test(f.name))imgs.push(...await pdfToImages(f,max-imgs.length));else imgs.push(f)}}
  catch(e){labFail('That PDF couldn’t be opened here. Take screenshots of the pages and upload those instead.');return}
  imgs=imgs.slice(0,max);if(!imgs.length){labFail('No pages were found in that file.');return}
  const lp=$('#lp');if(lp)lp.textContent=`Claude is reading ${imgs.length} page${imgs.length>1?'s':''}. This can take a minute.`;
  try{const d=await SAMPLE.json(extractPrompt(imgs.length),{images:imgs,signal:LCTL.signal});
    const mk=(d&&Array.isArray(d.markers)?d.markers:[]).map(m=>({n:String(m.name||m.std||'').slice(0,80),std:String(m.std||m.name||'').slice(0,40),v:num(m.value),u:String(m.unit||'').slice(0,24),lo:num(m.low),hi:num(m.high),ref:String(m.ref||'').slice(0,60),p:String(m.panel||'').slice(0,40)})).filter(m=>m.n&&m.v!=null);
    if(!mk.length){labFail('Claude couldn’t find lab values in those images. Try clearer photos or screenshots.');return}
    LDRAFT={id:rid(),date:validDate(d.date)||today(),lab:String(d.lab||'').slice(0,80),fasting:d.fasting===true?true:d.fasting===false?false:null,markers:mk};labReview()}
  catch(e){if(e&&e.code==='cancelled'){closeSheet();return}labFail(errText(e))}}
function labReview(){const L=LDRAFT;openSheet(shHead('Check the values')+`<p class="meta">Compare with your report and fix anything misread before saving.</p>
  <div class="g2"><label class="fl">Collection date<input class="in" type="date" data-in="lrh" data-k="date" value="${esc(L.date)}"></label><label class="fl">Fasting<select class="in" data-c="lrh" data-k="fasting"><option value=""${L.fasting==null?' selected':''}>Unknown</option><option value="1"${L.fasting===true?' selected':''}>Yes</option><option value="0"${L.fasting===false?' selected':''}>No</option></select></label></div>
  <label class="fl">Lab<input class="in" data-in="lrh" data-k="lab" value="${esc(L.lab)}"></label>
  <div class="lrev"><div class="lh"><span>Marker</span><span>Value</span><span>Unit</span><span>Low</span><span>High</span><span></span></div>${L.markers.map((m,j)=>`<div class="lr"><input class="in" data-in="lr" data-j="${j}" data-k="n" value="${esc(m.n)}" aria-label="Marker"><input class="in" data-in="lr" data-j="${j}" data-k="v" inputmode="decimal" value="${esc(m.v??'')}" aria-label="Value"><input class="in" data-in="lr" data-j="${j}" data-k="u" value="${esc(m.u)}" aria-label="Unit"><input class="in" data-in="lr" data-j="${j}" data-k="lo" inputmode="decimal" value="${esc(m.lo??'')}" aria-label="Low"><input class="in" data-in="lr" data-j="${j}" data-k="hi" inputmode="decimal" value="${esc(m.hi??'')}" aria-label="High"><button class="ib" data-a="lr-rm" data-j="${j}" aria-label="Remove">${ICON.x}</button></div>`).join('')}</div>
  <button class="btn sm" data-a="lr-add">${ICON.plus} Add row</button><div class="col"><button class="btn primary" data-a="lab-save">Save report</button></div>`)}
INP.lrh=t=>{LDRAFT[t.dataset.k]=t.value};CHG.lrh=t=>{LDRAFT.fasting=t.value===''?null:t.value==='1'};
INP.lr=t=>{const m=LDRAFT.markers[+t.dataset.j],k=t.dataset.k;m[k]=['v','lo','hi'].includes(k)?num(t.value):t.value;if(k==='n'){m.std=t.value;m.ref=''}if(k==='lo'||k==='hi')m.ref=''};
ACT['lr-rm']=b=>{LDRAFT.markers.splice(+b.dataset.j,1);labReview()};
ACT['lr-add']=()=>{LDRAFT.markers.push({n:'',std:'',v:null,u:'',lo:null,hi:null,ref:'',p:''});labReview();const s=$('#sheet');s.scrollTop=s.scrollHeight};
ACT['lab-manual']=()=>{LDRAFT={id:rid(),date:today(),lab:'',fasting:null,markers:[{n:'',std:'',v:null,u:'',lo:null,hi:null,ref:'',p:''}]};labReview()};
ACT['lab-edit']=b=>{LDRAFT=clone(S.lab[b.dataset.id]);labReview()};
ACT['lab-save']=()=>{const L=LDRAFT;L.date=validDate(L.date)||today();L.markers=L.markers.filter(m=>String(m.n).trim()&&m.v!=null);if(!L.markers.length){toast('Add at least one value');return}
  const old=S.lab[L.id];if(old&&old.take&&JSON.stringify(old.markers)!==JSON.stringify(L.markers))L.take=null;upsert('lab',L);LSEL=L.id;HT='labs';TAB='health';closeSheet();render();toast('Report saved')};
ACT['lab-del']=b=>{const id=b.dataset.id;ask('Delete this report?','Its values and takeaways will be removed.','Delete',()=>{removeItem('lab',id);LSEL=null;render()})};
function takePrompt(L){const p=C().profile,sup=C().supps.map(s=>s.n+(s.d?' ('+s.d+')':'')).join(', ')||'none listed',pre=preDraw(L.date);
  const g28=items('sp').filter(x=>pY(x.date).getTime()>now()-28*DAY).length,labs=items('lab').filter(l=>l.date<L.date).sort((a,b)=>a.date<b.date?1:-1).slice(0,3);
  const keys=['muscleenz','creat25','desouza19','kdigo24','jaha23','skulas11','fda19'];
  const mline=m=>`${m.n}: ${fw(m.v)} ${m.u||''} (range ${rangeTxt(m)})${flagOf(m)?' ['+(flagOf(m)==='H'?'HIGH':'LOW')+']':''}`;
  return `You are helping someone understand their blood test. Be accurate, calm and plain-spoken. You are not their doctor and must not diagnose.

ABOUT THEM
- ${p.age?p.age+' years old':'Age not given'}${p.sex?', '+p.sex:''}${C().heightIn?', '+Math.floor(C().heightIn/12)+' ft '+r1(C().heightIn%12)+' in':''}${latestBw()?', about '+fw(latestBw())+' lbs':''}.
- Training: resistance training most days of the week (alternating upper/lower, rest days taken as needed, 1–2 hard sets of 4–7 reps per exercise), plus casual pickup basketball and flag football for fun (${g28} sessions logged in the last 4 weeks).
- ${preTxt(pre)}
- Supplements: ${sup}.
- Fasting for this draw: ${L.fasting===true?'yes':L.fasting===false?'no':'unknown'}.

THIS REPORT (${L.date})
${L.markers.map(mline).join('\n')}
${labs.length?'\nEARLIER REPORTS\n'+labs.map(l=>l.date+': '+l.markers.map(m=>`${m.n} ${fw(m.v)}`).join('; ')).join('\n'):''}

EVIDENCE YOU MAY CITE (cite as [1], [2]...; cite nothing else and never invent studies)
${keys.map((k,i)=>`[${i+1}] ${REFS[k].c}: ${REFS[k].f}`).join('\n')}

WRITE these sections, each starting with "## ":
## What stands out — out-of-range or borderline results in plain words, most important first. If everything is in range, say so.
## How training and supplements may play in — only where the evidence above applies. Say clearly when a result is NOT explained by training or supplements.
## Questions for your doctor — 2 to 5 specific questions.
## Before your next test — practical timing tips supported by the evidence above.
Use "- " bullets, short sentences, under 350 words. If any value could need prompt care, say to contact a doctor soon, without alarming language. End with the line: Not medical advice.`}
ACT['lab-take']=async b=>{const id=b.dataset.id,L=S.lab[id];if(!L)return;if(isOff()){toast('You’re offline. This needs a connection, so try again when you’re back online.');return}if(!SAMPLE){toast('Open this page in Claude while signed in to use takeaways');return}
  const out=$('#takeOut'),stop=$('#takeStop');out.textContent='Thinking…';if(stop)stop.hidden=false;b.disabled=true;LCTL=new AbortController();
  try{const {text}=await SAMPLE(takePrompt(L),{signal:LCTL.signal,cache:false,onText:({text})=>{const o=$('#takeOut');if(o)renderMd(o,text)}});
    const LL=clone(S.lab[id]);LL.take={text,at:now()};upsert('lab',LL);render()}
  catch(e){const o=$('#takeOut');if(o){if(e&&e.code==='cancelled'){if(e.text)renderMd(o,e.text);else o.textContent='Stopped.'}else o.textContent=errText(e)}if(stop)stop.hidden=true;b.disabled=false}};
// show saved takeaways after each render of the labs view
POST.push(()=>{if(TAB==='health'&&HT==='labs'&&LSEL&&S.lab[LSEL]&&S.lab[LSEL].take){const o=$('#takeOut');if(o)renderMd(o,S.lab[LSEL].take.text)}});
