/* Übung „Stell dich“ im Bereich „Training“ (aus dem abgestimmten Prototyp stell_dich_prototyp.html):
   Start mit einem Rest über 170, mit Aufnahmen auf eine Zahl bis 170 stellen – möglichst keine Bogey-Zahl.
   Freies Training ohne Runde und Bestwert; Statistik nur für die laufende Sitzung (bis „Zurück“).
   Eingabe: Schnelltasten zählen sofort als Score; Ziffern + ✓ = Score, Ziffern + „Rest-Score“ = neuer Rest. */
(function(){
'use strict';
const $=s=>document.querySelector(s);
const ls={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const KEY='dcbb-sd-set';
const BEREICHE=[['171-280','171 bis 280'],['281-350','280 bis 350'],['171-350','171 bis 350']];
const ZEITEN=[[10,'10 Min.'],[15,'15 Min.'],[20,'20 Min.'],[0,'Ohne']];
const BOGEY=[159,162,163,165,166,168,169];
const UNMOEGLICH=[163,166,169,172,173,175,176,178,179];
const SHORT=[26,81,55,41,85,57,45,100,95,60,140,180];
const canVibrate=()=>typeof navigator.vibrate==='function';

function loadSet(){const s=Object.assign({ber:'171-280',zeit:0,vib:true},ls.get(KEY,{})||{});
  if(!BEREICHE.some(b=>b[0]===s.ber))s.ber='171-280';if(!ZEITEN.some(z=>z[0]===s.zeit))s.zeit=0;s.vib=s.vib!==false;return s}
let S=loadSet(),G=null,tick=null,built=false;
const buzz=p=>{if(S.vib&&canVibrate()){try{navigator.vibrate(p)}catch(e){}}};
const fmt=s=>`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
const zone=r=>r===0?'c':r<=170?(BOGEY.includes(r)?'o':'g'):'';

/* ---------- Startbildschirm ---------- */
function drawStart(){
  const ch=(g,v,t)=>`<button type="button" class="chip" data-g="${g}" data-v="${v}" aria-pressed="${String(S[g])===String(v)}">${t}</button>`;
  $('#sdOut').innerHTML=`
  <a href="#training" class="back">← Training</a>
  <h2>Stell dich</h2>
  <p class="mute small" style="margin:0 0 14px">Rest über 170 – stell dich mit deinen Aufnahmen auf ein Finish. Bis 170 wird der Rest grün, bei einer Bogey-Zahl orange – weiterspielen oder neu starten.</p>
  <div class="card ct-set">
    <div class="ct-opt"><span>Startrest</span><div class="chips">${BEREICHE.map(([v,t])=>ch('ber',v,t)).join('')}</div></div>
    <div class="ct-opt"><span>Trainingszeit</span><div class="chips">${ZEITEN.map(([v,t])=>ch('zeit',v,t)).join('')}</div></div>
    ${canVibrate()?`<div class="ct-opt"><span>Vibration beim Tippen</span><div class="chips">${ch('vib',true,'An')}${ch('vib',false,'Aus')}</div></div>`:''}
  </div>
  <div class="row" style="margin-top:16px"><button type="button" class="btn pri ct-big" id="sdStart">Training starten</button></div>`;
}

/* ---------- Spiel ---------- */
function randRest(){const[a,b]=S.ber.split('-').map(Number);return a+Math.floor(Math.random()*(b-a+1))}
function start(){
  ls.set(KEY,S);
  G={input:'',err:'',t0:Date.now(),alarm:false,done:0,green:0,orange:0,visitsSum:0};
  document.body.classList.add('tplay');
  const RIGHT=[[1,2,3],[4,5,6],[7,8,9],['del',0,'ok']];
  const keys=[0,1,2,3].map(row=>SHORT.slice(row*3,row*3+3).map(s=>`<button type="button" class="sc" data-s="${s}">${s}</button>`).join('')+'<span class="gap"></span>'+
    RIGHT[row].map(k=>k==='del'?'<button type="button" class="del" data-k="del" aria-label="Löschen">‹</button>':k==='ok'?'<button type="button" class="ok" data-k="ok" aria-label="Bestätigen">✓</button>':`<button type="button" data-k="${k}">${k}</button>`).join('')).join('');
  $('#sdOut').innerHTML=`<div class="tp sd-play">
    <div class="sd-bar"><button type="button" class="tr-back" data-abort>‹ Zurück</button>
      <div class="sd-mid"><span>Startrest ${BEREICHE.find(b=>b[0]===S.ber)[1]}</span><b id="sdTime"></b></div>
      <button type="button" class="tr-back" id="sdNew">↻ Neustart</button></div>
    <div class="sd-alarm" id="sdAlarm" hidden><span>Zeit abgelaufen – weiterspielen oder zurück.</span><button type="button" id="sdAlarmOk">OK</button></div>
    <div class="sd-box" id="sdBox"><div class="mute small">Rest</div><span class="num" id="sdRest"></span>
      <div class="sd-state" id="sdState"></div><div class="sd-hist" id="sdHist"></div><div class="sd-stats" id="sdStats"></div></div>
    <div class="sd-in"><div class="sd-field" id="sdField"></div><button type="button" class="sd-undo" id="sdUndo">Rückgängig</button><button type="button" class="sd-undo" id="sdRestBtn">Rest-Score</button></div>
    <div class="sd-keys" id="sdKeys">${keys}</div>
  </div>`;
  newRest();window.Training&&Training.fit();
  clearInterval(tick);tick=setInterval(updTime,1000);updTime();
}
/* ↻ Neustart: neue Startzahl, Aufnahmen leeren – Statistik bleibt */
function newRest(){G.start=randRest();G.rest=G.start;G.visits=[];G.input='';G.err='';G.bust=false;render()}
function updTime(){
  if(!G)return;const el=Math.floor((Date.now()-G.t0)/1000),t=$('#sdTime');if(!t)return;
  if(S.zeit){const left=Math.max(0,S.zeit*60-el);t.textContent=fmt(left)+' übrig';
    if(left===0&&!G.alarm){G.alarm=true;$('#sdAlarm').hidden=false;buzz([200,100,200]);Training.fit()}}
  else t.textContent=fmt(el);
}
function render(){
  if(!G)return;const r=G.rest,z=zone(r);
  $('#sdRest').textContent=r;
  $('#sdBox').className='sd-box'+(z==='c'||z==='g'?' g':z==='o'?' o':'')+(G.bust?' b':'');
  $('#sdState').textContent=G.bust?'Überworfen – Rest bleibt':z==='c'?'Ausgecheckt!':z==='g'?'Finish-Bereich – checken oder weiterspielen':z==='o'?'Bogey – kein Finish mit 3 Darts':'';
  $('#sdHist').innerHTML=G.visits.map(v=>`<span>${v.bust?'Bust':v.score}</span>`).join('');
  const avg=G.done?(G.visitsSum/G.done).toFixed(1).replace('.',','):'–';
  $('#sdStats').textContent=G.done?`Durchgänge ${G.done} · grün ${G.green} · Bogey ${G.orange} · Ø ${avg} Aufnahmen bis ≤ 170`:`Start bei ${G.start}`;
  const f=$('#sdField');
  f.className='sd-field'+(G.err?' err':G.input?' has':'');
  f.textContent=G.err||G.input||(z==='c'?'↻ Neustart':'Score oder Rest …');
  $('#sdUndo').disabled=!G.visits.length;
  document.querySelectorAll('#sdKeys button,#sdRestBtn').forEach(b=>b.disabled=z==='c');
}
function enter(score){
  if(G.rest===0)return;
  if(score>180||UNMOEGLICH.includes(score)){G.err=`${score} ist mit drei Darts nicht möglich`;G.input='';render();buzz([60,60,60]);return}
  G.err='';G.input='';G.bust=false;
  const before=G.rest,left=before-score;
  if(left<0||left===1||(left===0&&zone(before)!=='g')){G.bust=true;G.visits.push({bust:true,before});buzz([60,60,60]);render();return}
  const v={score,before,mark:null};G.rest=left;G.visits.push(v);
  if(before>170&&left<=170&&!G.visits.some(x=>x.mark)){ // nur der erste Übergang in den Finish-Bereich zählt
    v.mark=zone(left)==='o'?'o':'g';G.done++;G.visitsSum+=G.visits.length;if(v.mark==='o')G.orange++;else G.green++;
  }
  buzz(left===0?[40,40,120]:zone(left)==='o'?[40,60,40]:zone(left)?40:10);
  render();
}
function enterRest(n){if(n>=G.rest){G.err=`Neuer Rest muss kleiner als ${G.rest} sein`;G.input='';render();return}enter(G.rest-n)}
function undo(){
  if(!G.visits.length)return;const v=G.visits.pop();
  if(v.mark){G.done--;G.visitsSum-=G.visits.length+1;if(v.mark==='o')G.orange--;else G.green--}
  G.rest=v.before;G.bust=false;G.err='';G.input='';render();
}
function digit(k){
  G.err='';
  if(k==='del')G.input=G.input.slice(0,-1);
  else if(k==='ok'){if(G.input!==''){enter(+G.input);return}}
  else if(G.input.length<3)G.input=(G.input==='0'?'':G.input)+k;
  render();
}

/* ---------- Bedienung ---------- */
function onClick(e){const b=e.target.closest('button');if(!b||b.disabled)return;
  if(b.dataset.g){const g=b.dataset.g,v=b.dataset.v;S[g]=g==='zeit'?+v:g==='vib'?v==='true':v;ls.set(KEY,S);if(g==='vib'&&S.vib)buzz(20);drawStart();return}
  if(b.id==='sdStart'){start();return}
  if(!G)return;
  if(b.dataset.s){buzz(10);G.input='';enter(+b.dataset.s);return}
  if(b.dataset.k!=null){buzz(10);digit(b.dataset.k);return}
  switch(b.id){
    case'sdUndo':buzz(10);undo();break;
    case'sdRestBtn':buzz(10);if(G.input===''){G.err='Erst Ziffern tippen, dann Rest-Score';render();break}enterRest(+G.input);break;
    case'sdNew':buzz(10);newRest();break;
    case'sdAlarmOk':$('#sdAlarm').hidden=true;Training.fit();break;
  }}
document.addEventListener('keydown',e=>{if(!G||$('#sdOut')?.hidden)return;
  if(/^\d$/.test(e.key)&&G.rest!==0)digit(e.key);else if(e.key==='Backspace')digit('del');else if(e.key==='Enter'&&G.input!=='')enter(+G.input)});

/* ---------- Von js/training.js gesteuert ---------- */
function open(){if(!built){built=true;$('#sdOut').addEventListener('click',onClick)}if(G)return;S=loadSet();drawStart()}
/* Zurück: Timer stoppen, Sitzung (inkl. Statistik) beenden */
function abort(){clearInterval(tick);tick=null;G=null;document.body.classList.remove('tplay')}

window.StellDich={open,abort,_state:()=>({S,G})};
})();
