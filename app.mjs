import { OBJECTS, BENCHMARK, ALIASES, predict, evaluate, resolveCorrection } from './engine.mjs';
const $ = (s) => document.querySelector(s);
let sceneIndex = 0;
let learned = {};
let selected = null;
const practice = [
  { instruction: 'Pick up the garbage; leave the sock alone.', target: 'paper', objects: ['sock','paper','bottle','mug'] },
  { instruction: 'Choose the footwear beside the notebook.', target: 'sock', objects: ['book','sock','mug','cap'] },
  { instruction: 'Pick the flask near the banana.', target: 'bottle', objects: ['banana','book','bottle','glove'] },
  { instruction: 'Take the cup and leave the bottle alone.', target: 'mug', objects: ['bottle','banana','mug','sock'] },
  { instruction: 'Grab the journal and leave the bottle cap.', target: 'book', objects: ['cap','mug','book','sock'] },
  { instruction: 'Choose the mitten beside the notebook.', target: 'glove', objects: ['book','paper','glove','cap'] },
];
function objectSvg(o) {
 const c=o.color;
 const common=`fill="${c}" stroke="#f8f2f8" stroke-opacity=".55" stroke-width="2.2" stroke-linejoin="round"`;
 const shapes={
  sock:`<path ${common} d="M29 12h19v29l17 10q5 3 2 8-2 5-8 3L34 53q-7-3-7-11z"/><path d="M29 18h19" stroke="#fff" stroke-opacity=".55" stroke-width="3"/>`,
  paper:`<path ${common} d="m18 24 9-9 9 4 9-5 8 10 8 5-5 9 5 10-9 8-10-3-9 5-7-9-9-4 4-10z"/><path d="m29 26 20 18M25 43l29-11" stroke="#6b5c50" stroke-opacity=".5" stroke-width="2"/>`,
  bottle:`<path ${common} d="M34 13h14v10l8 7v31H26V30l8-7z"/><path d="M34 18h14M28 37h28" stroke="#fff" stroke-opacity=".55" stroke-width="3"/>`,
  mug:`<path ${common} d="M22 26h34v31q0 8-8 8H30q-8 0-8-8z"/><path d="M56 33h7q9 0 7 10-1 8-14 8" fill="none" stroke="${c}" stroke-width="7"/><path d="M28 34h22" stroke="#fff" stroke-opacity=".55" stroke-width="3"/>`,
  banana:`<path ${common} d="M19 24q4 23 28 32 9 3 15-2-4 12-19 11-24-2-30-27-2-9 6-14z"/><path d="m18 24-3-5m48 35 5-4" stroke="#62552c" stroke-width="4"/>`,
  book:`<path ${common} d="M21 17h27q10 0 10 10v34H29q-8 0-8-8z"/><path d="M29 23h19q5 0 5 5v27H30q-4 0-4-5V28q0-5 3-5z" fill="#fff" fill-opacity=".12"/><path d="M30 32h16M30 39h15" stroke="#fff" stroke-opacity=".55" stroke-width="2"/>`,
  cap:`<path ${common} d="M24 42q1-22 17-23 16 1 17 23z"/><path ${common} d="M20 43h42v9H20z"/><path d="M29 29h24" stroke="#fff" stroke-opacity=".5" stroke-width="2"/>`,
  glove:`<path ${common} d="M26 60 20 39q-2-8 4-9 4-1 6 6l-2-20q0-6 5-6t6 6l1 17 1-22q1-6 6-5 5 0 5 6l-1 22 4-17q2-6 7-4 4 2 2 8l-5 25q-2 11-12 14z"/>`,
 };
 return `<svg viewBox="0 0 90 82" role="img" aria-label="Illustration of ${o.label}"><ellipse cx="45" cy="72" rx="26" ry="5" fill="#08070b" opacity=".42"/>${shapes[o.shape]}</svg>`;
}
function renderScene(){const sc=practice[sceneIndex%practice.length];selected=null;$('#instruction').textContent=sc.instruction;$('#stepLabel').textContent=`SCENE ${String(sceneIndex%practice.length+1).padStart(2,'0')} — ${practice.length}`;$('#feedback').className='feedback';$('#feedback').textContent='Choose the object the instruction names.';$('#checkPick').disabled=true;$('#correctionPanel').hidden=true;$('#scene').innerHTML=sc.objects.map(id=>{const o=OBJECTS.find(x=>x.id===id);return `<button class="object" data-id="${id}" aria-label="Select ${o.label}">${objectSvg(o)}<span>${o.label}</span></button>`}).join('');document.querySelectorAll('.object').forEach(el=>el.addEventListener('click',()=>{document.querySelectorAll('.object').forEach(x=>x.classList.remove('selected'));el.classList.add('selected');selected=el.dataset.id;$('#checkPick').disabled=false;const target=sc.target;const f=$('#feedback');f.className='feedback';f.textContent=`Selected ${OBJECTS.find(o=>o.id===selected).label}. Ask the baseline or check your pick.`}));}
function checkPick(){const sc=practice[sceneIndex%practice.length];const f=$('#feedback');const chosen=OBJECTS.find(o=>o.id===selected);f.className=`feedback ${selected===sc.target?'good':'bad'}`;f.textContent=selected===sc.target?`Correct: ${chosen.label} is the target.`:`Not this time: ${chosen.label} is a distractor. The instruction targets ${OBJECTS.find(o=>o.id===sc.target).label}.`; }
function showModel(){const sc=practice[sceneIndex%practice.length];const objects=sc.objects.map(id=>OBJECTS.find(o=>o.id===id));const out=predict(sc.instruction,objects,'baseline',{});const f=$('#feedback');const ok=out.chosenId===sc.target;f.className=`feedback ${ok?'good':'bad'}`;f.textContent=`Baseline: ${out.chosenId?OBJECTS.find(o=>o.id===out.chosenId).label:'no match'} · ${ok?'correct':'miss'} — ${out.explanation}`;$('#correctionPanel').hidden=ok;if(!ok){$('#phraseInput').focus()}}
function renderEval(){const b=evaluate('baseline',{}),g=evaluate('grounded',learned);$('#scores').innerHTML=[['BASELINE · EXACT LABELS',b,'Canonical object names only.'],['GROUNDPICK · EXPLICIT SYNONYMS',g,'Canonical names plus documented synonym table.']].map(([title,r,desc])=>`<article class="score-card"><div class="score-head"><strong>${title}</strong><span>${r.correct}/${r.total}</span></div><small>${desc} · ${(r.accuracy*100).toFixed(0)}% on this synthetic set</small><div class="meter"><i style="width:${r.accuracy*100}%"></i></div></article>`).join('');$('#resultsBody').innerHTML=b.rows.map((r,i)=>{const x=g.rows[i];const label=id=>id?OBJECTS.find(o=>o.id===id).label:'no match';return `<tr><td>${String(i+1).padStart(2,'0')}</td><td>${r.instruction}</td><td>${label(r.target)}</td><td class="${r.correct?'good':'bad'}">${label(r.predicted)} ${r.correct?'✓':'×'}</td><td class="${x.correct?'good':'bad'}">${label(x.predicted)} ${x.correct?'✓':'×'}</td></tr>`}).join('')}
$('#nextScene').addEventListener('click',()=>{sceneIndex++;renderScene()});$('#checkPick').addEventListener('click',checkPick);$('#askRobot').addEventListener('click',showModel);$('#runEval').addEventListener('click',renderEval);$('#saveCorrection').addEventListener('click',()=>{const target=$('#targetSelect').value;try{const [phrase,id]=resolveCorrection($('#phraseInput').value,target);learned[phrase]=id;$('#phraseInput').value='';$('#learnedList').textContent=`SESSION MAPPING ADDED: “${phrase}” → ${OBJECTS.find(o=>o.id===id).label}`;$('#feedback').textContent='Correction saved for this browser session. Run the benchmark to inspect changed results.';$('#feedback').className='feedback good';renderEval()}catch(e){$('#learnedList').textContent=e.message}});
$('#targetSelect').innerHTML=OBJECTS.map(o=>`<option value="${o.id}">${o.label}</option>`).join('');renderScene();renderEval();
