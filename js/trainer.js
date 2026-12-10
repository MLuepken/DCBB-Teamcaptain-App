/* Checkout Trainer – Bedienoberfläche (Logik: js/checkout.js)
   Ablauf: Einstellungen → Runde mit 10 Zahlen (je: Zahl, Zeitbalken, Board, Auswertung) → Ergebnis. */
(function(){
'use strict';
const CK=window.Checkout,$=s=>document.querySelector(s);
const ROUND=10,KEY_SET='dcbb-ct-set',KEY_BEST='dcbb-ct-best';
const store={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const lab=id=>CK.label(CK.field(id));
const pathTxt=ids=>ids.length?ids.map(lab).join(' · '):'–';

/* ---------- Einstellungen ---------- */
function loadSet(){let s={};try{s=JSON.parse(store.get(KEY_SET)||'{}')||{}}catch(e){}
  return{max:[130,170].includes(s.max)?s.max:130,sec:[3,6,10].includes(s.sec)?s.sec:6,vib:s.vib!==false}}
let SET=loadSet();
const saveSet=()=>store.set(KEY_SET,JSON.stringify(SET));
function bests(){try{return JSON.parse(store.get(KEY_BEST)||'{}')||{}}catch(e){return{}}}
const comboKey=()=>`${SET.max}-${SET.sec}`;
const canVibrate=()=>typeof navigator.vibrate==='function';
function buzz(p){if(SET.vib&&canVibrate()){try{navigator.vibrate(p)}catch(e){}}}

/* ---------- Zustand ---------- */
let G=null;            // laufende Runde
let mode='set';        // 'set' | 'play' | 'done'
let built=false,visible=false,raf=0;

function newRound(){
  const pool=[];for(let n=41;n<=SET.max;n++)pool.push(n);
  for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}
  G={nums:pool.slice(0,ROUND),i:0,res:[],max:SET.max,sec:SET.sec};
  startNumber();mode='play';draw();
}
function startNumber(){
  Object.assign(G,{darts:[],pts:[],state:'offen',slow:false,t0:performance.now(),run:true,used:0,ev:null});
}
const cur=()=>G.nums[G.i];
const elapsed=()=>G.used+(G.run?performance.now()-G.t0:0);
function pause(){if(G&&G.run){G.used+=performance.now()-G.t0;G.run=false}}
function resume(){if(G&&!G.run&&G.state==='offen'){G.t0=performance.now();G.run=true;startTick()}}

/* ---------- Board (gemeinsames Bauteil js/board.js) ---------- */
const boardSVG=()=>Board.svg({id:'ctBoard',label:'Dartboard zum Antippen',tap:true});
function flash(id){document.querySelectorAll(`#ctBoard [data-id="${id}"]`).forEach(el=>{el.classList.remove('fl');void el.getBoundingClientRect();el.classList.add('fl')})}
function svgPoint(svg,e){const m=svg.getScreenCTM();if(!m)return null;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());return[p.x,p.y]}
function drawDots(){const g=$('#ctBoard .b-dots');if(!g)return;g.innerHTML=G.pts.map(([x,y])=>`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="7" class="dot"/>`).join('')}
function drawMarks(route){const g=$('#ctBoard .b-marks');if(!g)return;
  /* empfohlener Weg: gelbe Punkte 1–2–3 mittig im Feld; gleiches Feld zweimal → seitlich versetzt */
  g.innerHTML=route?route.ids.map((id,k)=>Board.marker(Board.pos(id,{same:route.ids.slice(0,k).filter(x=>x===id).length}),k+1,'rec')).join(''):''}

/* ---------- Eingabe ---------- */
function onBoard(e){
  if(mode!=='play'||G.state!=='offen')return;
  e.preventDefault();
  const pt=svgPoint(e.currentTarget,e);if(!pt)return;
  const id=CK.hit(pt[0],pt[1]);if(!id)return;   // Zahlenring/außerhalb: zählt nicht
  if(G.darts.length>=3)return;
  G.darts.push(id);G.pts.push(pt);flash(id);buzz(12);
  const ev=CK.evaluate(cur(),G.darts,false);
  if(ev.state==='fertig')finish(ev);else drawPlay();
}
function undo(){if(mode!=='play'||G.state!=='offen'||!G.darts.length)return;G.darts.pop();G.pts.pop();drawPlay()}
function bogey(){if(mode!=='play'||G.state!=='offen')return;finish(CK.evaluate(cur(),[],true))}
function finish(ev){
  pause();G.state='fertig';G.ev=ev;
  if(G.used>G.sec*1000)G.slow=true;
  const n=cur(),ok=ev.result==='richtig'&&!G.slow;
  G.res.push({n,darts:G.darts.slice(),bogey:ev.reason==='bogey-ok'||ev.reason==='kein-bogey',result:ev.result,slow:G.slow,ok});
  buzz(ok?30:[70,50,70]);
  drawPlay();
}
function next(){if(G.state!=='fertig')return;if(G.i+1>=ROUND){endRound();return}G.i++;startNumber();drawPlay();scrollTop()}
function scrollTop(){const s=$('#v-training');if(s&&s.getBoundingClientRect().top<0)s.scrollIntoView()}

/* ---------- Zeitbalken ---------- */
function tick(){raf=0;if(!visible||mode!=='play'||!G||!G.run)return;
  const t=elapsed(),lim=G.sec*1000,f=Math.max(0,1-t/lim),bar=$('#ctBar');
  if(bar)bar.style.transform=`scaleX(${f.toFixed(4)})`;
  if(t>=lim&&!G.slow){G.slow=true;buzz(150);drawPlay();return}
  raf=requestAnimationFrame(tick)}
function startTick(){if(!raf)raf=requestAnimationFrame(tick)}

/* ---------- Texte zur Auswertung ---------- */
const RATING={richtig:['Richtig','ok'],schwach:['Geht, aber schwach','mid'],falsch:['Falsch','bad']};
function why(n,ev,mine,best){
  switch(ev.reason){
    case'bogey-ok':return[`${n} ist ein Bogey – mit drei Darts nicht zu checken. Gut erkannt!`];
    case'kein-bogey':return[`${n} ist kein Bogey – die Zahl lässt sich checken.`];
    case'ueberworfen':return['Überworfen: Es wurde mehr geworfen als übrig war.'];
    case'rest1':return['Rest 1 – die kann man nicht mehr checken (kein Doppel für 1).'];
    case'kein-doppel':return['Der letzte Dart muss ein Doppel oder das Bull sein.'];
    case'bogey-uebersehen':return[`${n} ist ein Bogey – mit drei Darts nicht zu checken. Richtig wäre der Knopf „Bogey“.`];
    case'kein-finish':return['Mit drei Darts nicht ausgecheckt.'];
    case'finish':return ev.result==='richtig'?[mine&&mine.bullStart?'Start auf 25 bzw. Bull – in Ordnung.':'Guter Weg.']:CK.reasons(n,mine,best);
  }return[]}
function fbHTML(){
  const n=cur(),ev=G.ev,rec=CK.isBogey(n)?[]:CK.recommended(n),best=rec[0],mine=ev.route;
  const sameAsRec=mine&&rec.some(x=>x.ids.join()===mine.ids.join());
  const recTxt=CK.isBogey(n)?'<b>Bogey</b>':rec.map((x,k)=>`<span class="${k?'':'ct-r1'}">${esc(x.path.map(CK.label).join(' · '))}</span>`).join('<span class="mute"> oder </span>');
  const reasons=why(n,ev,mine,best).map(t=>`<li>${esc(t)}</li>`).join('');
  const tip=best?CK.missTip(n,best):'';
  return`<div class="ct-fb" aria-live="polite">
    <div class="ct-rec"><span class="mute small">${sameAsRec?'Empfohlen (dein Weg ist dabei)':'Empfohlen'}</span><span>${recTxt}</span></div>
    ${reasons?`<ul class="ct-why">${reasons}</ul>`:''}
    ${tip?`<p class="ct-tip"><b>Fehlwurf-Tipp:</b> ${esc(tip)}</p>`:''}
  </div>`;
}

/* ---------- Zeichnen ---------- */
function drawSettings(){
  const b=bests(),bv=b[comboKey()];
  const ch=(grp,val,txt,on)=>`<button type="button" class="chip" data-g="${grp}" data-v="${val}" aria-pressed="${on}">${txt}</button>`;
  $('#ctOut').innerHTML=`
  <a href="#training" class="back">← Training</a>
  <h2>Checkout-Trainer</h2>
  <p class="mute small" style="margin:0 0 14px">10 Zahlen, Double Out. Tippe für jede Zahl deinen Weg auf das Board – jeder Tipp ist ein Dart. Geht die Zahl nicht mit drei Darts, drücke „Bogey“.</p>
  <div class="card ct-set">
    <div class="ct-opt"><span>Zahlenbereich</span><div class="chips">${ch('max',130,'41 – 130',SET.max===130)}${ch('max',170,'41 – 170',SET.max===170)}</div></div>
    <div class="ct-opt"><span>Zeit pro Zahl</span><div class="chips">${[3,6,10].map(s=>ch('sec',s,s+' Sek.',SET.sec===s)).join('')}</div></div>
    ${canVibrate()?`<div class="ct-opt"><span>Vibration</span><div class="chips">${ch('vib',1,'An',SET.vib)}${ch('vib',0,'Aus',!SET.vib)}</div></div>`:''}
    <p class="small mute" style="margin:4px 0 0">${bv!=null?`Dein Bestwert hier: <b>${bv} von ${ROUND}</b>`:'Noch kein Bestwert für diese Einstellung.'}</p>
  </div>
  <div class="row" style="margin-top:16px"><button type="button" class="btn pri ct-big" id="ctStart">Runde starten</button></div>`;
}
const okCount=()=>G.res.filter(r=>r.ok).length;
/* Kopfzeile während einer Runde: ‹ Zurück + 3/10 links, Zahl groß in der Mitte, x richtig rechts */
const headRow=(n,right)=>`<div class="tr-head"><span class="tr-hl"><button type="button" class="tr-back" data-abort>‹ Zurück</button><span>${G.i+1}/${ROUND}</span></span>
  <div class="tr-mid"><small>Zahl</small><b class="num">${n}</b></div><span class="tr-right">${right}</span></div>`;
function drawPlay(){
  const n=cur(),done=G.state==='fertig';
  const chips=[0,1,2].map(k=>`<span class="ct-dart${G.darts[k]?'':' e'}">${G.darts[k]?esc(lab(G.darts[k])):'–'}</span>`).join('');
  if(done){
    const ev=G.ev,r=G.slow?['Zu langsam','bad']:RATING[ev.result];
    $('#ctOut').innerHTML=`${headRow(n,`${okCount()} richtig`)}
    <div class="ct-top"><div class="ct-res ${r[1]}"><b>${r[0]}</b>${G.slow?`<span>${ev.result==='richtig'?'Richtiger Weg – aber zu langsam':'Und: '+RATING[ev.result][0]}</span>`:''}</div>
      <button type="button" class="btn pri ct-big" id="ctNext">${G.i+1>=ROUND?'Zum Ergebnis':'Weiter'}</button></div>
    ${fbHTML()}
    <div class="ct-darts"><span class="mute small">Dein Weg</span>${ev.reason==='bogey-ok'||ev.reason==='kein-bogey'?'<span class="ct-dart">Bogey</span>':chips}</div>
    <div class="ct-board done">${boardSVG()}</div>
    <button type="button" class="btn tr-end" data-abort>Training beenden</button>`;
    drawDots();drawMarks(CK.isBogey(n)?null:CK.recommended(n)[0]);
    window.Training&&Training.fit();return;
  }
  /* Kein Rest-Hinweis während der Zahl: Den Rest rechnet man im Kopf. */
  $('#ctOut').innerHTML=`<div class="tp ct-play">
    ${headRow(n,G.slow?'<b class="tr-late">Zu langsam</b>':`${okCount()} richtig`)}
    <div class="tr-bar${G.slow?' over':''}"><i id="ctBar" style="transform:scaleX(${Math.max(0,1-elapsed()/(G.sec*1000)).toFixed(4)})"></i></div>
    <div class="tr-bw ct-bw">${boardSVG()}</div>
    <div class="ct-darts">${chips}</div>
    <div class="ct-btns"><button type="button" class="btn" id="ctUndo"${G.darts.length?'':' disabled'}>⌫ Dart löschen</button><button type="button" class="btn" id="ctBogey">Bogey</button></div>
  </div>`;
  $('#ctBoard').addEventListener('pointerdown',onBoard);
  drawDots();window.Training&&Training.fit();startTick();
}
function endRound(){
  mode='done';const x=G.res.filter(r=>r.ok).length,b=bests(),k=`${G.max}-${G.sec}`,prev=b[k];
  G.newBest=prev==null?x>0:x>prev;if(prev==null||x>prev){b[k]=x;store.set(KEY_BEST,JSON.stringify(b))}
  G.score=x;draw();scrollTop();
}
function drawDone(){
  const x=G.score;
  const rows=G.res.map(r=>{const rec=CK.isBogey(r.n)?'Bogey':pathTxt(CK.recommended(r.n)[0]?.ids||[]);
    const rt=r.slow?(r.result==='richtig'?['Zu langsam','bad','richtiger Weg']:['Zu langsam','bad',RATING[r.result][0]]):[...RATING[r.result],''];
    return`<tr><td class="num">${r.n}</td><td>${esc(r.bogey?'Bogey':pathTxt(r.darts))}</td><td>${esc(rec)}</td><td><span class="ct-tag ${rt[1]}">${rt[0]}</span>${rt[2]?`<div class="small mute">${esc(rt[2])}</div>`:''}</td></tr>`}).join('');
  $('#ctOut').innerHTML=`
  <div class="ct-score"><b>${x} von ${ROUND}</b><span>richtig</span>${G.newBest?'<div class="ct-newbest">Neuer Bestwert!</div>':''}
    <div class="small mute">Bereich 41–${G.max} · ${G.sec} Sek. pro Zahl · Bestwert ${bests()[`${G.max}-${G.sec}`]??x} von ${ROUND}</div></div>
  <div class="ct-tw"><table class="ct-tab"><thead><tr><th>Zahl</th><th>Dein Weg</th><th>Empfohlen</th><th>Bewertung</th></tr></thead><tbody>${rows}</tbody></table></div>
  <div class="row" style="margin-top:16px;gap:10px"><button type="button" class="btn pri ct-big" id="ctAgain">Neue Runde</button><button type="button" class="btn" id="ctSettings">Einstellungen</button><a class="btn" href="#training">Zur Übersicht</a></div>`;
}
function draw(){document.body.classList.toggle('tplay',mode==='play');if(mode==='set')drawSettings();else if(mode==='play')drawPlay();else drawDone()}

/* ---------- Klicks (einmal am Container) ---------- */
function onClick(e){const t=e.target.closest('button');if(!t)return;
  if(t.dataset.g){const g=t.dataset.g,v=+t.dataset.v;SET[g]=g==='vib'?!!v:v;saveSet();if(g==='vib'&&SET.vib)buzz(20);drawSettings();return}
  switch(t.id){case'ctStart':case'ctAgain':newRound();break;case'ctSettings':mode='set';G=null;draw();break;
    case'ctUndo':undo();break;case'ctBogey':bogey();break;case'ctNext':next();break}}

/* ---------- Sichtbarkeit (von js/training.js gesteuert) ---------- */
function show(){
  if(!built){built=true;$('#ctOut').addEventListener('click',onClick)}
  visible=true;draw();if(mode==='play')resume();
}
/* Abbruch (‹ Zurück, Training beenden, Bereich verlassen): Timer stoppen, Runde verwerfen – zählt nicht für den Bestwert */
function abort(){pause();visible=false;if(raf){cancelAnimationFrame(raf);raf=0}G=null;mode='set';document.body.classList.remove('tplay')}
document.addEventListener('visibilitychange',()=>{if(!visible||mode!=='play')return;if(document.hidden)pause();else resume()});
const bestText=()=>{const v=bests()[comboKey()];return v!=null?`Bestwert ${v} von ${ROUND} (41–${SET.max}, ${SET.sec} Sek.)`:'Noch kein Bestwert'};

window.Trainer={show,abort,bestText,_state:()=>({mode,G,SET})};
})();
