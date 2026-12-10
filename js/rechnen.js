/* Rechen-Übungen im Bereich „Training“ (aus dem abgestimmten Prototyp rechen_trainer_prototyp.html):
   rest  = Neuer Rest           – Rest 40–350, drei Darts, neuen Rest eintippen; überworfen → „Bust“
   score = Scoring mit Checkout – Rest 2–170, Darts aufs Board, Score eintippen; ausgecheckt → „Check“
   frei  = Scoring ohne Checkout – Anfängerübung: drei zufällige Darts, nur zusammenzählen
   Ablauf je Aufgabe: Darts erscheinen im Abstand von 1,5 s → erst dann Zeitbalken + Ziffernblock frei. */
(function(){
'use strict';
const $=s=>document.querySelector(s);
const N=10,ZEITEN=[5,10,15],STEP=1500;
const INFO={
  rest:{name:'Neuer Rest',text:'Rest 40–350, drei Darts aufs Board – neuen Rest eintippen. Überworfen? „Bust“.'},
  score:{name:'Scoring mit Checkout',text:'Rest 2–170, Darts aufs Board – geworfenen Score eintippen. Ausgecheckt? „Check“.'},
  frei:{name:'Scoring ohne Checkout',text:'Anfängerübung: drei zufällige Darts ohne Rest – nur zusammenzählen und eintippen.'}};
const ls={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const canVibrate=()=>typeof navigator.vibrate==='function';

let AUF=null,S=null,R=null,Q=null,timer=null,view='set',built=false;
const setKey=a=>'dcbb-rr-set-'+a,bestKey=(a,z)=>`dcbb-rr-best-${a}-${z}`;
function loadSet(a){const s=ls.get(setKey(a),{})||{};return{zeit:ZEITEN.includes(s.zeit)?s.zeit:10,vib:s.vib!==false}}
function buzz(p){if(S&&S.vib&&canVibrate()){try{navigator.vibrate(p)}catch(e){}}}

/* ---------- Würfe erzeugen (realistische Streuung, wie Prototyp) ---------- */
const NB={20:[1,5],19:[7,3],18:[4,1],17:[3,2],16:[8,7],15:[10,2]};
const ORD=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
const rnd=n=>Math.floor(Math.random()*n),pick=a=>a[rnd(a.length)];
function throwAt(t){const r=Math.random();
  if(r<.28)return{m:3,n:t};if(r<.72)return{m:1,n:t};if(r<.92)return{m:1,n:pick(NB[t])};return{m:3,n:pick(NB[t])}}
const throwSingle=t=>{const r=Math.random();if(r<.7)return{m:1,n:t};if(r<.9)return{m:1,n:pick(NB[t]||[t])};return{m:3,n:t}};
const val=d=>d.n===25?(d.m===2?50:25):d.m*d.n;
const lbl=d=>d.n===25?(d.m===2?'Bull':'25'):(d.m===3?'T':d.m===2?'D':'S')+d.n;
const fid=d=>d.n===25?(d.m===2?'D25':'S25'):(d.m===3?'T':d.m===2?'D':'S')+d.n;
const DBL=[20,16,8,18,12,10,4,14,6,2,19,17,15,13,11,9,7,5,3,1];
function makeScoreQ(tries=0){
  if(Math.random()<.35){ // Checkout über ein Doppel mit 1–3 Darts
    const k=1+rnd(3),darts=[];
    for(let i=0;i<k-1;i++){const r=Math.random();darts.push(r<.45?{m:3,n:pick([20,20,19,18,17])}:r<.85?{m:1,n:pick([20,19,18,17,16,15,12,10])}:{m:1,n:25})}
    darts.push(Math.random()<.08?{m:2,n:25}:{m:2,n:DBL[rnd(Math.random()<.7?10:20)]});
    const sum=darts.reduce((a,x)=>a+val(x),0);
    if(sum>170||sum<2)return makeScoreQ(tries);
    return{rest:sum,darts,sum,check:true};
  }
  const rest=2+rnd(169),darts=[];
  const t=rest>100?(Math.random()<.7?20:19):pick([20,19,18,17,16,15,12,10]);
  for(let i=0;i<3;i++)darts.push(rest>100?throwAt(t):throwSingle(t));
  const sum=darts.reduce((a,x)=>a+val(x),0);
  if(rest-sum<2)return makeScoreQ(tries<60?tries+1:0); // nie Bust, nie zufälliger Check
  return{rest,darts,sum,check:false};
}
function makeFreeQ(){
  const darts=[0,1,2].map(()=>{const r=Math.random(),n=ORD[rnd(20)];return r<.05?{m:Math.random()<.5?2:1,n:25}:r<.6?{m:1,n}:r<.82?{m:3,n}:{m:2,n}});
  const sum=darts.reduce((a,x)=>a+val(x),0);return{rest:null,darts,sum,check:false};
}
function makeRestQ(){
  const bust=Math.random()<.15;let rest,darts=[];
  if(bust){
    rest=40+rnd(60);
    for(let k=0;k<3;k++){const d=throwAt(pick([20,20,19]));darts.push(d);const left=rest-darts.reduce((a,x)=>a+val(x),0);
      if(left<0||left===1||(left===0&&d.m!==2))break}
  }else{
    rest=40+rnd(311);
    const t=Math.random()<.65?20:Math.random()<.7?19:pick([18,17,16,15]);
    for(let k=0;k<3;k++)darts.push(throwAt(t));
    if(Math.random()<.08)darts[2]={m:1,n:25};
  }
  const sum=darts.reduce((a,x)=>a+val(x),0),left=rest-sum,isBust=left<0||left===1||(left===0&&darts[darts.length-1].m!==2);
  if(!bust&&(isBust||left<2))return makeRestQ();
  return{rest,darts,sum,bust:isBust,ans:isBust?rest:left};
}
function makeQ(){
  const q=AUF==='frei'?makeFreeQ():AUF==='score'?makeScoreQ():makeRestQ();
  /* Einfach-Felder: zufällig inneres oder äußeres Feld; gleiches Feld → seitlich versetzt */
  q.darts.forEach((d,k)=>{d.outer=Math.random()<.5;d.same=q.darts.slice(0,k).filter(x=>fid(x)===fid(d)).length});
  return q;
}

/* ---------- Einstellungen ---------- */
function drawSettings(){
  const ch=(g,v,t,on)=>`<button type="button" class="chip" data-g="${g}" data-v="${v}" aria-pressed="${on}">${t}</button>`;
  const b=ls.get(bestKey(AUF,S.zeit),null);
  $('#rrOut').innerHTML=`
  <a href="#training" class="back">← Training</a>
  <h2>${INFO[AUF].name}</h2>
  <p class="mute small" style="margin:0 0 14px">${INFO[AUF].text} 10 Aufgaben pro Runde.</p>
  <div class="card ct-set">
    <div class="ct-opt"><span>Zeit pro Aufgabe</span><div class="chips">${ZEITEN.map(z=>ch('zeit',z,z+' Sek.',S.zeit===z)).join('')}</div></div>
    ${canVibrate()?`<div class="ct-opt"><span>Vibration beim Tippen</span><div class="chips">${ch('vib',1,'An',S.vib)}${ch('vib',0,'Aus',!S.vib)}</div></div>`:''}
    <p class="small mute" style="margin:4px 0 0">${b==null?'Noch kein Bestwert für diese Einstellung.':`Dein Bestwert hier: <b>${b} von ${N}</b>`}</p>
  </div>
  <div class="row" style="margin-top:16px"><button type="button" class="btn pri ct-big" id="rrStart">Runde starten</button></div>`;
}

/* ---------- Runde ---------- */
function clearTimers(){clearTimeout(timer);timer=null;if(Q)(Q.tm||[]).forEach(clearTimeout)}
function start(){clearTimers();R={i:0,list:[],ok:0,auf:AUF,zeit:S.zeit};ls.set(setKey(AUF),S);next()}
function next(){
  if(R.i>=N)return end();
  Q=makeQ();Q.input='';Q.late=false;Q.ready=false;Q.tm=[];Q.msg='Achtung, es wird geworfen …';
  view='play';document.body.classList.add('tplay');
  const pad=[1,2,3,'del',4,5,6,0,7,8,9,'ok'].map(k=>k==='del'?'<button type="button" data-k="del" aria-label="Löschen">⌫</button>':k==='ok'?'<button type="button" data-k="ok" class="ok">OK</button>':`<button type="button" data-k="${k}">${k}</button>`).join('');
  const x=AUF==='frei'?'':`<button type="button" class="rr-x${AUF==='score'?' chk':''}" id="rrX" disabled>${AUF==='score'?'Check':'Bust'}</button>`;
  $('#rrOut').innerHTML=`<div class="tp rr-play">
    <div class="tr-head"><span class="tr-hl"><button type="button" class="tr-back" data-abort>‹ Zurück</button><span>${R.i+1}/${N}</span></span>
      <div class="tr-mid"><small>${Q.rest==null?'Zusammenzählen':'Rest'}</small><b class="num">${Q.rest??''}</b></div><span class="tr-right">${R.ok} richtig</span></div>
    <div class="tr-bar" id="rrBar"><i id="rrBarI"></i></div>
    <div class="tr-bw">${Board.svg({id:'rrBoard',label:'Dartboard mit den drei Treffern'})}</div>
    <div class="rr-arow"><div class="rr-ans" id="rrAns"></div>${x}</div>
    <div class="rr-pad" id="rrPad">${pad}</div>
  </div>`;
  setPad(false);renderAns();window.Training&&Training.fit();
  /* Darts nacheinander einblenden; bei Bust/Check nur die tatsächlich geworfenen */
  Q.darts.forEach((d,k)=>Q.tm.push(setTimeout(()=>{
    const g=$('#rrBoard .b-marks');if(!g)return;
    g.insertAdjacentHTML('beforeend',Board.marker(Board.pos(fid(d),{outer:d.outer,same:d.same}),k+1));
    Q.msg=`Dart ${k+1} …`;renderAns()},STEP*(k+1))));
  Q.tm.push(setTimeout(go,STEP*Q.darts.length+400));
}
function setPad(on){document.querySelectorAll('#rrPad button,#rrX').forEach(b=>b.disabled=!on)}
function go(){
  if(!Q||view!=='play')return;
  Q.ready=true;setPad(true);
  Q.msg=AUF!=='rest'?'Score eintippen':Q.darts.length<3?'Neuer Rest? (nicht alle Darts geworfen)':'Neuen Rest eintippen';renderAns();
  const bi=$('#rrBarI');if(bi){bi.offsetWidth;bi.style.transition=`transform ${S.zeit}s linear`;bi.style.transform='scaleX(0)'}
  clearTimeout(timer);timer=setTimeout(()=>{if(!Q)return;Q.late=true;$('#rrBar')?.classList.add('late');buzz(150);renderAns()},S.zeit*1000);
}
function renderAns(){const el=$('#rrAns');if(!el||!Q)return;
  el.innerHTML=(Q.input?`<span class="num">${Q.input}</span>`:`<span class="ph">${Q.msg||''}</span>`)+(Q.late?'<span class="lt">Zu langsam</span>':'')}
function key(k){
  if(!Q||!Q.ready)return;buzz(12);
  if(k==='del'){Q.input=Q.input.slice(0,-1);renderAns()}
  else if(k==='ok'){if(Q.input!=='')answer(+Q.input,false)}
  else if(Q.input.length<3){Q.input=(Q.input==='0'?'':Q.input)+k;renderAns()}
}

/* ---------- Auswertung ---------- */
function answer(v,saidX){
  clearTimers();Q.ready=false;
  if(AUF!=='rest')return answerScore(v,saidX);
  const correct=Q.bust?saidX:(!saidX&&v===Q.ans),st=correct&&!Q.late?'r':correct?'l':'f';
  if(st==='r')R.ok++;
  R.list.push({rest:Q.rest,wurf:Q.darts.map(lbl).join(' '),soll:Q.bust?'Bust':String(Q.ans),du:saidX?'Bust':String(v),st});R.i++;
  const parts=Q.darts.map(val),sumTxt=parts.join(' + ')+' = '+Q.sum;
  let calc,tip='';
  if(Q.bust){const left=Q.rest-Q.sum;
    calc=`${Q.rest} − ${Q.sum} = ${left} → <b>überworfen</b>, Rest bleibt <b>${Q.rest}</b>`;
    tip=left<0?'Mehr geworfen als noch übrig war.':left===1?'Rest 1 lässt sich nicht mit einem Doppel beenden.':'Die 0 wurde nicht mit einem Doppel erreicht.';
  }else{
    calc=`${Q.rest} − (${sumTxt}) = <b>${Q.ans}</b>`;
    if(!correct){const t=Math.round(Q.sum/10)*10;tip=Q.sum!==t?`Tipp: Erst zur runden Zahl rechnen – ${Q.rest} − ${t} = ${Q.rest-t}, dann ${Q.sum>t?'noch '+(Q.sum-t)+' abziehen':'wieder '+(t-Q.sum)+' dazu'}.`:`Tipp: ${Q.rest} − ${t} direkt rechnen.`}
  }
  const head={r:'Richtig',l:'Richtig – aber zu langsam',f:Q.bust&&!saidX?'Falsch – das war Bust':saidX&&!Q.bust?'Falsch – kein Bust':'Falsch'}[st];
  feedback(st,head,`<p class="calc">Treffer: <b>${Q.darts.map(lbl).join(' · ')}</b></p>${!correct&&!saidX?`<p class="calc">Deine Eingabe: <b>${v}</b></p>`:''}<p class="calc">${calc}</p>${tip?`<p class="tip">${tip}</p>`:''}`);
}
function answerScore(v,saidCheck){
  const correct=Q.check?saidCheck:(!saidCheck&&v===Q.sum),st=correct&&!Q.late?'r':correct?'l':'f';
  if(st==='r')R.ok++;
  R.list.push({rest:Q.rest??'–',wurf:Q.darts.map(lbl).join(' '),soll:Q.check?'Check':String(Q.sum),du:saidCheck?'Check':String(v),st});R.i++;
  const parts=Q.darts.map(val),run=[];let acc=0;parts.forEach(x=>{acc+=x;run.push(acc)});
  let calc,tip='';
  if(Q.check){calc=`${parts.join(' + ')} = <b>${Q.sum}</b> – genau der Rest, mit ${lbl(Q.darts[Q.darts.length-1])} ausgecheckt`;
    if(!saidCheck)tip='Bei einem Check zählt nur: Rest erreicht und letzter Dart im Doppel.'}
  else{calc=`${parts.join(' + ')} = <b>${Q.sum}</b>`+(Q.rest!=null?` · Rest danach ${Q.rest-Q.sum}`:'');
    if(!correct&&!saidCheck&&parts.length===3)tip=`Tipp: Schritt für Schritt – ${run.join(' → ')}.`;
    if(saidCheck)tip=`Kein Check – es bleiben noch ${Q.rest-Q.sum}.`}
  const head={r:Q.check?'Richtig – Check!':'Richtig',l:'Richtig – aber zu langsam',f:Q.check&&!saidCheck?'Falsch – das war ein Check':saidCheck&&!Q.check?'Falsch – kein Check':'Falsch'}[st];
  feedback(st,head,`<p class="calc">Treffer: <b>${Q.darts.map(lbl).join(' · ')}</b></p>${!correct&&!saidCheck?`<p class="calc">Deine Eingabe: <b>${v}</b></p>`:''}<p class="calc">${calc}</p>${tip?`<p class="tip">${tip}</p>`:''}`);
}
function feedback(st,head,body){
  view='fb';buzz(st==='r'?30:[70,50,70]);
  $('#rrOut').innerHTML=`<div class="rr-fb ${st}" aria-live="polite"><h3>${head}</h3>${body}</div>
    <button type="button" class="btn pri ct-big rr-wide" id="rrNext">${R.i>=N?'Zum Ergebnis':'Weiter'}</button>
    <button type="button" class="btn rr-wide" data-abort>Training beenden</button>`;
  scrollTo(0,0);
}
function end(){
  view='end';document.body.classList.remove('tplay');Q=null;
  const key=bestKey(R.auf,R.zeit),old=ls.get(key,null),nb=old==null||R.ok>old;if(nb)ls.set(key,R.ok);
  $('#rrOut').innerHTML=`<h2>Ergebnis</h2>
  <div class="ct-score"><b>${R.ok} von ${N}</b><span>richtig</span>${nb&&R.ok>0?'<div class="ct-newbest">Neuer Bestwert!</div>':''}
    <div class="small mute">${INFO[R.auf].name} · ${R.zeit} Sek. pro Aufgabe${old!=null?` · Bestwert ${Math.max(old,R.ok)} von ${N}`:''}</div></div>
  <div class="ct-tw"><table class="ct-tab"><thead><tr><th>Rest</th><th>Treffer</th><th class="r">Lösung</th><th class="r">Du</th></tr></thead><tbody>
  ${R.list.map(x=>`<tr><td class="num">${x.rest??'–'}</td><td>${x.wurf}</td><td class="r">${x.soll}</td><td class="r"><span class="ct-tag ${x.st==='r'?'ok':x.st==='l'?'mid':'bad'}">${x.du}${x.st==='l'?' ⏱':''}</span></td></tr>`).join('')}</tbody></table></div>
  <div class="row" style="margin-top:16px;gap:10px"><button type="button" class="btn pri ct-big" id="rrAgain">Neue Runde</button><a class="btn" href="#training">Zur Übersicht</a></div>`;
  scrollTo(0,0);
}

/* ---------- Bedienung ---------- */
function onClick(e){const b=e.target.closest('button');if(!b)return;
  if(b.dataset.g){const g=b.dataset.g,v=+b.dataset.v;S[g]=g==='vib'?!!v:v;ls.set(setKey(AUF),S);if(g==='vib'&&S.vib)buzz(20);drawSettings();return}
  if(b.dataset.k!=null){key(b.dataset.k);return}
  switch(b.id){case'rrStart':case'rrAgain':start();break;case'rrNext':next();break;
    case'rrX':if(Q&&Q.ready){buzz(12);answer(null,true)}break}}
document.addEventListener('keydown',e=>{if(view!=='play'||!Q||!Q.ready||$('#rrOut')?.hidden)return;
  if(/^\d$/.test(e.key))key(+e.key);else if(e.key==='Backspace')key('del');else if(e.key==='Enter')key('ok')});

/* ---------- Von js/training.js gesteuert ---------- */
function open(auf){
  if(!built){built=true;$('#rrOut').addEventListener('click',onClick)}
  if(AUF===auf&&view!=='set')return;   // läuft schon
  abort();AUF=auf;S=loadSet(auf);view='set';drawSettings();
}
/* Abbruch: alle Timer stoppen, Runde verwerfen (zählt nicht für den Bestwert) */
function abort(){clearTimers();Q=null;R=null;view='set';document.body.classList.remove('tplay')}
function bestText(auf){const z=loadSet(auf).zeit,b=ls.get(bestKey(auf,z),null);return b==null?'Noch kein Bestwert':`Bestwert ${b} von ${N} (${z} Sek.)`}

window.Rechnen={open,abort,bestText,INFO,_state:()=>({AUF,S,R,Q,view})};
})();
