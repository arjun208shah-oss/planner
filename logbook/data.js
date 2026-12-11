// Logbook — static data: default program, sports, muscles, research references.
const UPPER=[['Pec fly',0,'Chest'],['Shoulder press',0,'Delts','Triceps'],['Low-to-high cable fly',0,'Chest','Delts'],['Lat pulldown',0,'Back','Biceps'],['Weighted neutral-grip pull-ups',1,'Back','Biceps'],['Upper back rows',0,'Back','Biceps'],['Cable lateral raises',0,'Delts'],['Recline curls',0,'Biceps'],['Unilateral tricep pushdown',2,'Triceps'],['Supinations',2,'Forearms'],['Reverse curls',0,'Forearms','Biceps']];
const LOWER=[['Cable ab crunches',0,'Abs'],['Leg extension',0,'Quads'],['Hamstring curls',0,'Hamstrings'],['Calf raises',0,'Calves'],['Adductor machine',0,'Adductors']];
const MUSCLES=['Chest','Back','Delts','Biceps','Triceps','Forearms','Abs','Quads','Hamstrings','Glutes','Calves','Adductors'];
const PARTS=['Neck','Shoulder','Chest','Upper back','Lower back','Elbow','Wrist / forearm','Biceps','Triceps','Abs','Hip','Glutes','Quads','Hamstrings','Knee','Calves','Ankle / foot','Adductors'];
const SPARKS=['Progress / PRs','Clear goal','Deadline','Team / training partner','Music','Good sleep','Solid routine','Game / competition','Rest and recovery','Outdoors','Study win','Someone believed in me','Fresh start','Proving something'];
const AREAS=['Gym','Studying','Mood & stress'];
const SPORTS={
  bb:{n:'Basketball',k:[['game','Pickup game',8.0],['general','General play',7.5],['casual','Non-game / casual',6.0],['drills','Drills / practice',9.3],['shoot','Shooting around',5.0]]},
  ff:{n:'Flag football',k:[['game','Pickup game',8.0],['light','Light / casual',4.0]]},
  ot:{n:'Other',k:[['other','Other activity',6.0]]}
};
const STD=['Glucose','HbA1c','Insulin','Creatinine','eGFR','BUN','Cystatin C','Sodium','Potassium','Chloride','CO2','Calcium','Magnesium','Total protein','Albumin','Globulin','Bilirubin','ALP','AST','ALT','GGT','CK','LDH','Uric acid','Total cholesterol','LDL-C','HDL-C','Non-HDL-C','Triglycerides','ApoB','Lp(a)','hs-CRP','WBC','RBC','Hemoglobin','Hematocrit','MCV','Platelets','Ferritin','Iron','Vitamin D','Vitamin B12','Folate','TSH','Free T4','Free T3','Testosterone','Free testosterone','SHBG','Estradiol','LH','FSH','Prolactin','Cortisol','DHEA-S'];

function defaults(){
  const c={v:1,updatedAt:0,settings:{repMin:4,repMax:7,rpeMax:9,sets:2,rest:180},profile:{age:null,sex:'',bw0:null},heightIn:null,
    gym:'g1',gyms:[{id:'g1',name:'Main gym'}],days:{upper:[],lower:[]},ex:{},mach:{},
    supps:[{n:'Creatine',d:''},{n:'Fish oil',d:''},{n:'Multivitamin',d:''}]};
  const add=(day,list,p)=>list.forEach(([name,f,m1,m2],i)=>{const id=p+i,mid='m_'+id;
    c.ex[id]={id,name,uni:f===2,bw:f===1,repMin:null,repMax:null,sets:null,m1:m1||'',m2:m2||'',mach:[mid]};
    c.mach[mid]={id:mid,ex:id,name:f===1?'Pull-up bar':'',gym:'g1',unit:'lbs',step:5,add:[],notes:''};
    c.days[day].push(id)});
  add('upper',UPPER,'u');add('lower',LOWER,'l');
  return c;
}

// Every study the app relies on. f = finding, a = what the app does with it, q = how strong / caveats.
const REFS={
  plotkin:{g:'Lifting',t:'Adding reps works as well as adding weight',c:'Plotkin et al., 2022 · PeerJ 10:e14142',u:'https://doi.org/10.7717/peerj.14142',
    f:'Randomized trial: 43 lifters with at least a year of training spent 8 weeks either adding load or adding reps at a fixed load. Muscle growth and strength improved by similar amounts in both groups.',
    a:'The app keeps your weight the same while you build reps, and suggests a heavier weight only once every set reaches the top of your range.',
    q:'One 8-week study of the lower body in trained young adults.'},
  robinson:{g:'Lifting',t:'Close to failure matters more for size than strength',c:'Robinson et al., 2024 · Sports Medicine 54(9)',u:'https://doi.org/10.1007/s40279-024-02069-2',
    f:'Meta-regressions: strength gains were similar whether sets stopped far from or close to failure, while muscle growth improved as sets ended closer to failure.',
    a:'Your RPE check defaults to 9: sets should be hard, but a weight jump doesn’t require an all-out grind.',
    q:'Exploratory; reps in reserve were estimated, so exact numbers are uncertain.'},
  refalo:{g:'Lifting',t:'Going all the way to failure adds little',c:'Refalo et al., 2023 · Sports Medicine 53(3):649–665',u:'https://doi.org/10.1007/s40279-022-01784-y',
    f:'Systematic review and meta-analysis: training to failure showed at most a trivial edge over stopping short for muscle growth, and the relationship may not be linear.',
    a:'A set at RPE 9 counts fully toward progress.',
    q:'Studies defined “failure” differently, which limits firm conclusions.'},
  halperin:{g:'Lifting',t:'RPE is an estimate',c:'Halperin et al., 2022 · Sports Medicine 52(2):377–390',u:'https://doi.org/10.1007/s40279-021-01559-x',
    f:'Meta-analysis of 12 studies: lifters guessed they had about one rep fewer left than they really did, with wide variation. Guesses were a bit more accurate closer to failure and in sets of 12 reps or fewer.',
    a:'RPE is only a check on the reps rule, never the main signal. Your 4–7 rep sets sit where estimates are more accurate.',
    q:'Big differences between studies and between people.'},
  pelland:{g:'Lifting',t:'More weekly sets, more growth, with diminishing returns',c:'Pelland et al., 2026 · Sports Medicine 56(2):481–505',u:'https://doi.org/10.1007/s40279-025-02344-w',
    f:'Meta-regressions of 67 studies: size and strength both rose with weekly sets, each extra set adding less than the last, and strength leveling off much sooner. Counting helper sets as half a set best predicted results. Training a muscle more often helped strength, not size, at equal volume.',
    a:'Weekly sets per muscle count direct sets as 1 and indirect sets as 0.5. Stall alerts mention adding a set as one option.',
    q:'Average trends across studies; no single magic number of sets.'},
  remmert26:{g:'Lifting',t:'Sets per workout have a ceiling',c:'Remmert et al., 2026 · Sports Medicine',u:'https://doi.org/10.1007/s40279-026-02590-6',
    f:'Meta-regressions of per-session volume: more sets per workout helped, but extra gains stopped being detectable past about 11 fractional sets per muscle per session for size, and about 2 direct sets for strength.',
    a:'Weekly sets flags any muscle planned above about 11 sets in one workout, where extra sets mostly add fatigue.',
    q:'Thresholds come from the preprint version; they are averages, not hard limits.'},
  bazvalle22:{g:'Lifting',t:'12\u201320 weekly sets suits most trained lifters',c:'Baz-Valle et al., 2022 · J Human Kinetics 81:199\u2013210',u:'https://doi.org/10.2478/hukin-2022-0017',
    f:'Systematic review: 12\u201320 weekly sets per muscle may be the best standard for young trained men. More than 20 didn\u2019t beat 12\u201320 for quads or biceps, though it did for triceps.',
    a:'The shaded target band on Weekly sets runs from 10 to 20.',q:'Only 7 studies; young trained men.'},
  moran17:{g:'Lifting',t:'Training to failure slows recovery',c:'Mor\u00e1n-Navarro et al., 2017 · Eur J Appl Physiol 117(12):2387\u20132399',u:'https://doi.org/10.1007/s00421-017-3725-7',
    f:'In trained men, sets taken to failure caused more fatigue and slowed recovery for up to 24\u201348 hours compared with stopping well short; non-failure sessions recovered faster between 24 and 48 hours.',
    a:'Each muscle is trained about every 48 hours, so the app treats RPE 9 (about one rep left) as the effort limit rather than all-out sets.',q:'Small study of 10 men doing squat and bench press.'},
  schoenfeld:{g:'Lifting',t:'Heavy and moderate loads both build muscle',c:'Schoenfeld et al., 2021 · Sports 9(2):32',u:'https://doi.org/10.3390/sports9020032',
    f:'Review: muscle growth happens across a wide range of loads and rep ranges; heavier loads have the edge for maximal strength.',
    a:'Your 4–7 rep range is heavy: good for strength and fine for size when sets are hard.',
    q:'Narrative review, not a meta-analysis.'},
  e1rm:{g:'Lifting',t:'Estimated 1RM is most reliable under 10 reps',c:'Reynolds et al., 2006 · J Strength Cond Res 20(3):584–592; and a 2008 J Strength Cond Res study, 22(5):1570–1577',u:'https://doi.org/10.1519/JSC.0b013e31817b02ad',
    f:'Rep-based 1RM equations were more accurate from sets of fewer than 10 reps. Reynolds and colleagues tested leg press and chest press machines and advise 10 reps or fewer.',
    a:'The app uses the Epley formula, weight × (1 + reps ÷ 30), on your 4–7 rep sets as a trend line, never as a true max.',
    q:'Older studies; estimates can be several percent off.'},
  machines:{g:'Lifting',t:'Why machines are never compared',c:'Mechanics, not a study',u:'',
    f:'Cams, pulleys and lever arms change how heavy a stack feels through the range of motion, and labels can simply be wrong.',
    a:'Each machine keeps its own history and suggestions. The relative chart compares % change from your first session on each machine instead of raw numbers.',
    q:''},
  bmi25:{g:'Body',t:'BMI over-reads muscular people',c:'El Ghoch and colleagues, 2025 · 622 male athletes',u:'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11902134/',
    f:'Standard BMI cut-offs labeled more than a quarter of these athletes overweight or obese; measured body fat put fewer than 4% in those groups.',
    a:'BMI is shown for reference only.',q:'Male athletes; applies loosely to lifters.'},
  compendium:{g:'Cardio',t:'Calories from published activity values',c:'Herrmann et al., 2024 · J Sport Health Sci 13(1):6–12 (2024 Adult Compendium of Physical Activities)',u:'https://doi.org/10.1016/j.jshs.2023.10.010',
    f:'MET values: basketball game 8.0, general 7.5, non-game 6.0, drills 9.3, shooting 5.0; touch/flag football 8.0 (light effort 4.0).',
    a:'Calories use the standard MET formula: MET × 3.5 × bodyweight in kg ÷ 200, per minute.',
    q:'Group averages that include your resting burn; your real number can differ a lot.'},
  srpe:{g:'Cardio',t:'Effort × minutes tracks training load',c:'Haddad et al., 2017 · Frontiers in Neuroscience 11:612',u:'https://doi.org/10.3389/fnins.2017.00612',
    f:'Review of 36 validation studies: rating a whole session’s effort 0–10 and multiplying by minutes is a valid, reliable way to track load across sports.',
    a:'Each game gets a load score, and Cardio shows weekly load.',q:'Subjective; compare against your own history.'},
  bp25:{g:'Vitals',t:'Blood pressure categories',c:'2025 AHA/ACC High Blood Pressure Guideline · Hypertension 82(10):e212–e316',u:'https://doi.org/10.1161/HYP.0000000000000249',
    f:'Normal is under 120/80; elevated 120–129 systolic and under 80; stage 1 is 130–139 or 80–89; stage 2 is 140/90 or higher. Unchanged from 2017.',
    a:'Each reading gets its category. One reading isn’t a diagnosis; averages of home readings matter.',q:'Adult categories.'},
  sleep15:{g:'Vitals',t:'Adults need 7+ hours of sleep',c:'Watson et al., 2015 · J Clin Sleep Med 11(6):591–592 (AASM/SRS consensus)',u:'https://doi.org/10.5664/jcsm.4758',
    f:'Consensus statement: adults should regularly sleep 7 or more hours a night; more than 9 may suit young adults or recovery from sleep debt.',
    a:'Nights under 7 hours are flagged, and Mind patterns compare motivation after short and full nights.',q:'Need varies by person.'},
  pett08:{g:'Bloodwork',t:'Lifting raises AST, ALT and CK for days',c:'Pettersson et al., 2008 · Br J Clin Pharmacol 65(2):253–259',u:'https://doi.org/10.1111/j.1365-2125.2007.03001.x',
    f:'In 15 healthy men new to weightlifting, one hour of lifting raised AST, ALT, LDH, CK and myoglobin for at least 7 days.',
    a:'Lab notes on these markers show how many sessions you logged in the 7 days before the draw.',q:'Small study; trained lifters may respond less.'},
  creat25:{g:'Bloodwork',t:'Creatine nudges creatinine up',c:'Systematic review and meta-analysis, 2025 · BMC Nephrology 26:622',u:'https://doi.org/10.1186/s12882-025-04558-6',
    f:'Across 12 studies, creatine supplementation produced a small but significant rise in serum creatinine.',
    a:'Flagged creatinine and eGFR show a creatine note when creatine is in your supplements.',q:'Small studies.'},
  longo23:{g:'Bloodwork',t:'Higher creatinine isn’t kidney damage by itself',c:'Longobardi et al., 2023 · Nutrients 15(6):1466',u:'https://doi.org/10.3390/nu15061466',
    f:'Review: creatine can raise creatinine because the body converts it to creatinine; controlled trials don’t support kidney harm in healthy people.',
    a:'Same creatine note.',q:'Narrative review; people with kidney disease need more study.'},
  kdigo24:{g:'Bloodwork',t:'Cystatin C when creatinine may mislead',c:'KDIGO 2024 CKD Guideline · Kidney International 105(4S)',u:'https://kdigo.org/wp-content/uploads/2024/03/KDIGO-2024-CKD-Guideline.pdf',
    f:'The guideline starts with creatinine-based eGFR, and adds cystatin C when that estimate may be inaccurate, for example with unusual muscle mass or diet.',
    a:'Suggested as a question for your doctor when creatinine is flagged.',q:'Clinical guideline.'},
  jaha23:{g:'Bloodwork',t:'Omega-3 lowers triglycerides with dose',c:'Dose–response meta-analysis of RCTs, 2023 · J Am Heart Assoc 12(11):e029512',u:'https://doi.org/10.1161/JAHA.123.029512',
    f:'Triglycerides and non-HDL cholesterol fell roughly in proportion to daily EPA+DHA intake.',
    a:'Lipid markers show a fish-oil note with your dose.',q:'Effects are larger in people with high triglycerides.'},
  skulas11:{g:'Bloodwork',t:'Typical fish-oil doses may not move lipids',c:'Skulas-Ray et al., 2011 · randomized trial',u:'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC3138218/',
    f:'In adults with moderately high triglycerides, 3.4 g/day of EPA+DHA lowered triglycerides 27%, while 0.85 g/day showed no effect on lipids.',
    a:'Same fish-oil note.',q:'8-week trial.'},
  fda19:{g:'Bloodwork',t:'Biotin can skew some lab tests',c:'FDA safety communication, updated 2019',u:'https://www.fda.gov/medical-devices/in-vitro-diagnostics/biotin-interference-troponin-lab-tests-assays-subject-biotin-interference',
    f:'Biotin, common in supplements, can make some lab tests read falsely high or low, including hormone tests and troponin.',
    a:'Thyroid and hormone markers show a biotin note when a multivitamin is in your supplements.',q:'Mostly a problem at high biotin doses; check your label.'},
  noetel24:{g:'Mind',t:'Exercise, including strength training, eases depression',c:'Noetel et al., 2024 · BMJ 384:e075847',u:'https://doi.org/10.1136/bmj-2023-075847',
    f:'Network meta-analysis of 218 trials: walking or jogging, yoga and strength training reduced depression, with larger effects at higher intensity. Strength training was among the best tolerated.',
    a:'Mind patterns compare your mood and motivation on training and non-training days.',q:'Trials of people with depression; responses vary.'},
  gordon18:{g:'Mind',t:'Resistance training and depressive symptoms',c:'Gordon et al., 2018 · JAMA Psychiatry 75(6):566–576',u:'https://doi.org/10.1001/jamapsychiatry.2018.0572',
    f:'33 randomized trials (1,877 people): resistance training cut depressive symptoms by a moderate amount, whatever the volume or strength gained.',
    a:'Same pattern checks.',q:'Blinded trials showed smaller effects.'},
  palmer24:{g:'Mind',t:'Sleep loss lowers positive mood',c:'Palmer et al., 2024 · Psychological Bulletin 150(4):440–463',u:'https://doi.org/10.1037/bul0000410',
    f:'Meta-analysis of 154 experiments: every form of sleep loss tested reduced positive mood.',
    a:'Patterns compare motivation after 7+ hour nights with shorter ones.',q:'Lab studies; everyday effects are often smaller.'},
  ntoumanis21:{g:'Mind',t:'Wanting to beats having to',c:'Ntoumanis et al., 2021 · Health Psychology Review 15(2):214–244',u:'https://doi.org/10.1080/17437199.2020.1718529',
    f:'73 intervention studies: building autonomous motivation (doing it because you value it) led to small gains in health behavior; pressured motivation didn’t.',
    a:'Journal entries ask what you valued about a good stretch.',q:'Modest, varied effects.'},
  sheeran25:{g:'Mind',t:'If-then plans help you follow through',c:'Sheeran et al., 2025 · European Review of Social Psychology 36(1):162–194',u:'https://doi.org/10.1080/10463283.2024.2334563',
    f:'Across 642 tests, implementation intentions improved goal outcomes, more so when written as if-then plans and rehearsed.',
    a:'Claude may suggest an if-then plan in your takeaways.',q:'Effects vary by goal.'},
  garrett24:{g:'Mind',t:'One workout gives a small brain boost',c:'Garrett et al., 2024 · Communications Psychology 2:82',u:'https://doi.org/10.1038/s44271-024-00124-2',
    f:'Bayesian meta-analysis in young adults: a single exercise session slightly improved cognitive performance and reaction time.',
    a:'Study patterns compare your focus on days you trained or played with days you didn’t.',q:'Small, short-lived effect.'},
  meta25:{g:'Mind',t:'Acute exercise and thinking: the big picture',c:'Meta-review of 30 meta-analyses, 2025 · Psychological Bulletin 151(2):240–259',u:'https://doi.org/10.1037/bul0000460',
    f:'Pooling 383 studies, one exercise session improved cognitive function by a small-to-medium amount, including attention and executive function.',
    a:'Same study pattern.',q:'Effects fade within hours.'}
};

// Notes attached to lab markers. need = supplement keyword that must be in your list.
const LAB_NOTES=[
  {keys:['creatinine','egfr','cystatin c'],need:/creatin/i,t:'Creatine and muscle raise creatinine',
   b:'Creatine supplements and muscle mass raise serum creatinine without kidney damage, which can make creatinine-based eGFR look lower than it is. Cystatin C is far less affected by muscle and creatine.',refs:['creat25','longo23','kdigo24']},
  {keys:['ast','alt','ck','ldh','myoglobin'],t:'Lifting raises AST, ALT and CK',
   b:'These enzymes also come from muscle, not just the liver. Hard lifting kept them raised for at least a week in one study.',refs:['pett08'],log:true},
  {keys:['triglycerides','non-hdl-c','ldl-c','hdl-c','total cholesterol'],need:/fish|omega/i,t:'Fish oil and triglycerides',
   b:'Omega-3s lower triglycerides roughly in proportion to dose. About 0.85 g/day of EPA+DHA showed no lipid change in one trial, while 3.4 g/day lowered triglycerides 27%. Check your label for EPA+DHA per serving.',refs:['jaha23','skulas11']},
  {keys:['tsh','free t4','free t3','testosterone','free testosterone','estradiol','cortisol','prolactin','ferritin','vitamin b12','folate','lh','fsh','shbg','dhea-s','troponin'],need:/multi|biotin/i,t:'Biotin can skew hormone tests',
   b:'Many multivitamins contain biotin, which can make some lab tests read falsely high or low, including thyroid and hormone tests. Check your label and tell the lab if it has biotin.',refs:['fda19']}
];
