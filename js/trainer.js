/* Checkout Trainer – Bedienoberfläche (Logik: js/checkout.js)
   Ablauf: Einstellungen → Runde mit 10 Zahlen (je: Zahl, Zeitbalken, Board, Auswertung) → Ergebnis. */
(function(){
'use strict';
const CK=window.Checkout,$=s=>document.querySelector(s),NS='http://www.w3.org/2000/svg';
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

/* ---------- Board (SVG) ---------- */
function arc(r1,r2,a1,a2){const p=(r,a)=>`${(Math.sin(a)*r).toFixed(2)} ${(-Math.cos(a)*r).toFixed(2)}`;
  return`M${p(r1,a1)}L${p(r2,a1)}A${r2} ${r2} 0 0 1 ${p(r2,a2)}L${p(r1,a2)}A${r1} ${r1} 0 0 0 ${p(r1,a1)}Z`}
function boardSVG(){const R=CK.RING,V=R.view;let s=`<svg id="ctBoard" viewBox="${-V} ${-V} ${2*V} ${2*V}" role="img" aria-label="Dartboard zum Antippen"><circle r="${V}" class="b-bg"/>`;
  CK.ORDER.forEach((n,i)=>{const a1=(i*18-9)*Math.PI/180,a2=(i*18+9)*Math.PI/180,ev=i%2===0;
    s+=`<path d="${arc(R.outerBull,R.triIn,a1,a2)}" class="seg ${ev?'s-d':'s-l'}" data-id="S${n}"/>`;
    s+=`<path d="${arc(R.triIn,R.triOut,a1,a2)}" class="seg ${ev?'r':'g'}" data-id="T${n}"/>`;
    s+=`<path d="${arc(R.triOut,R.dblIn,a1,a2)}" class="seg ${ev?'s-d':'s-l'}" data-id="S${n}"/>`;
    s+=`<path d="${arc(R.dblIn,R.dblOut,a1,a2)}" class="seg ${ev?'r':'g'}" data-id="D${n}"/>`;
    const a=i*18*Math.PI/180;s+=`<text x="${(Math.sin(a)*R.num).toFixed(1)}" y="${(-Math.cos(a)*R.num).toFixed(1)}" class="b-num">${n}</text>`});
  s+=`<circle r="${R.outerBull}" class="seg g" data-id="S25"/><circle r="${R.bull}" class="seg r" data-id="D25"/>`;
  s+=`<g id="ctDots"></g><g id="ctMarks"></g></svg>`;return s}
function flash(id){document.querySelectorAll(`#ctBoard [data-id="${id}"]`).forEach(el=>{el.classList.remove('fl');void el.getBoundingClientRect();el.classList.add('fl')})}
function svgPoint(svg,e){const m=svg.getScreenCTM();if(!m)return null;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());return[p.x,p.y]}
function drawDots(){const g=$('#ctDots');if(!g)return;g.innerHTML=G.pts.map(([x,y])=>`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="7" class="dot"/>`).join('')}
function drawMarks(route){const g=$('#ctMarks');if(!g)return;
  g.innerHTML=route?route.ids.map((id,k)=>{let[x,y]=CK.center(id);
    if(route.ids.indexOf(id)<k){x+=20;y+=20}  // gleiches Feld zweimal: leicht versetzt
    return`<g class="mk"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="17"/><text x="${x.toFixed(1)}" y="${y.toFixed(1)}">${k+1}</text></g>`}).join(''):''}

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
function back(){if(mode!=='play'||G.state!=='offen'||!G.darts.length)return;G.darts.pop();G.pts.pop();drawPlay()}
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
function scrollTop(){const s=$('#v-checkout');if(s&&s.getBoundingClientRect().top<0)s.scrollIntoView()}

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
  const mineTxt=ev.reason==='bogey-ok'||ev.reason==='kein-bogey'?'Bogey':pathTxt(G.darts);
  const sameAsRec=mine&&rec.some(x=>x.ids.join()===mine.ids.join());
  const recTxt=CK.isBogey(n)?'<b>Bogey</b>':rec.map((x,k)=>`<span class="${k?'':'ct-r1'}">${esc(x.path.map(CK.label).join(' · '))}</span>`).join('<span class="mute"> oder </span>');
  const reasons=why(n,ev,mine,best).map(t=>`<li>${esc(t)}</li>`).join('');
  const tip=best?CK.missTip(n,best):'';
  return`<div class="ct-fb" aria-live="polite">
    <div class="ct-rows">
      <div><span class="mute small">Dein Weg</span><b>${esc(mineTxt)}</b></div>
      <div><span class="mute small">${sameAsRec?'Empfohlen (auch gut)':'Empfohlen'}</span><span>${recTxt}</span></div>
    </div>
    ${reasons?`<ul class="ct-why">${reasons}</ul>`:''}
    ${tip?`<p class="ct-tip"><b>Fehlwurf-Tipp:</b> ${esc(tip)}</p>`:''}
  </div>`;
}

/* ---------- Zeichnen ---------- */
function drawSettings(){
  const b=bests(),bv=b[comboKey()];
  const ch=(grp,val,txt,on)=>`<button type="button" class="chip" data-g="${grp}" data-v="${val}" aria-pressed="${on}">${txt}</button>`;
  $('#ctOut').innerHTML=`
  <p class="mute small" style="margin:0 0 14px">10 Zahlen, Double Out. Tippe für jede Zahl deinen Weg auf das Board – jeder Tipp ist ein Dart. Geht die Zahl nicht mit drei Darts, drücke „Bogey“.</p>
  <div class="card ct-set">
    <div class="ct-opt"><span>Zahlenbereich</span><div class="chips">${ch('max',130,'41 – 130',SET.max===130)}${ch('max',170,'41 – 170',SET.max===170)}</div></div>
    <div class="ct-opt"><span>Zeit pro Zahl</span><div class="chips">${[3,6,10].map(s=>ch('sec',s,s+' Sek.',SET.sec===s)).join('')}</div></div>
    ${canVibrate()?`<div class="ct-opt"><span>Vibration</span><div class="chips">${ch('vib',1,'An',SET.vib)}${ch('vib',0,'Aus',!SET.vib)}</div></div>`:''}
    <p class="small mute" style="margin:4px 0 0">${bv!=null?`Dein Bestwert hier: <b>${bv} von ${ROUND}</b>`:'Noch kein Bestwert für diese Einstellung.'}</p>
  </div>
  <div class="row" style="margin-top:16px"><button type="button" class="btn pri ct-big" id="ctStart">Runde starten</button></div>`;
}
function drawPlay(){
  const n=cur(),done=G.state==='fertig';
  let rest=n;G.darts.forEach(id=>rest-=CK.field(id).v);
  const head=done?(()=>{const ev=G.ev,r=G.slow?['Zu langsam','bad']:RATING[ev.result];
      return`<div class="ct-res ${r[1]}"><b>${r[0]}</b>${G.slow?`<span>${ev.result==='richtig'?'Richtiger Weg – aber zu langsam':'Und: '+RATING[ev.result][0]}</span>`:''}</div>
        <button type="button" class="btn pri ct-big" id="ctNext">${G.i+1>=ROUND?'Zum Ergebnis':'Weiter'}</button>`})()
    :`<div class="ct-num"><span class="mute small">Zahl ${G.i+1} von ${ROUND}</span><b>${G.darts.length?rest:n}</b>${G.darts.length?`<span class="mute small">von ${n}</span>`:''}</div>
      ${G.slow?'<div class="ct-slow">Zu langsam</div>':''}`;
  const chips=[0,1,2].map(k=>`<span class="ct-dart${G.darts[k]?'':' e'}">${G.darts[k]?esc(lab(G.darts[k])):'–'}</span>`).join('');
  const restTxt=`Rest ${rest}`;
  $('#ctOut').innerHTML=`
  <div class="ct-top">${head}</div>
  <div class="ct-time${done?' stop':''}${G.slow?' over':''}"><i id="ctBar" style="transform:scaleX(${done?0:Math.max(0,1-elapsed()/(G.sec*1000)).toFixed(4)})"></i></div>
  <div class="ct-board${done?' done':''}">${boardSVG()}</div>
  <div class="ct-darts">${chips}<span class="ct-rest">${restTxt}</span></div>
  ${done?fbHTML():`<div class="row ct-btns"><button type="button" class="btn" id="ctBack"${G.darts.length?'':' disabled'}>← Zurück</button><button type="button" class="btn" id="ctBogey">Bogey</button></div>`}`;
  const svg=$('#ctBoard');svg.addEventListener('pointerdown',onBoard);
  drawDots();
  if(done){const rec=CK.isBogey(n)?null:CK.recommended(n)[0];drawMarks(rec)}
  else startTick();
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
  <div class="row" style="margin-top:16px;gap:10px"><button type="button" class="btn pri ct-big" id="ctAgain">Neue Runde</button><button type="button" class="btn" id="ctSettings">Einstellungen</button></div>`;
}
function draw(){if(mode==='set')drawSettings();else if(mode==='play')drawPlay();else drawDone()}

/* ---------- Klicks (einmal am Container) ---------- */
function onClick(e){const t=e.target.closest('button');if(!t)return;
  if(t.dataset.g){const g=t.dataset.g,v=+t.dataset.v;SET[g]=g==='vib'?!!v:v;saveSet();if(g==='vib'&&SET.vib)buzz(20);drawSettings();return}
  switch(t.id){case'ctStart':case'ctAgain':newRound();break;case'ctSettings':mode='set';G=null;draw();break;
    case'ctBack':back();break;case'ctBogey':bogey();break;case'ctNext':next();break}}

/* ---------- Sichtbarkeit (von app.js gesteuert) ---------- */
function show(){
  if(!built){built=true;$('#ctOut').addEventListener('click',onClick)}
  if(visible)return;visible=true;
  draw();if(mode==='play')resume(); // Zeit läuft weiter, wo sie stand
}
function hide(){if(!visible)return;pause();
  visible=false;if(raf){cancelAnimationFrame(raf);raf=0}}
document.addEventListener('visibilitychange',()=>{if(!visible||mode!=='play')return;if(document.hidden)pause();else resume()});

window.Trainer={show,hide,_state:()=>({mode,G,SET})};
})();
