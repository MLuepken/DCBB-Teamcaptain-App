/* Checkout-Logik und Board-Geometrie für den Checkout Trainer (Double Out).
   Reine Funktionen ohne DOM – im Browser als window.Checkout, in Node per require().

   Felder: {k:'S'|'D'|'T', n:1..20 oder 25, v:Punkte, id:'T20'}  – 'D25' ist das Bull (50), 'S25' die einfache 25.

   Bewertung eines Weges als Strafpunkte (kleiner = besser):
   - jeder Dart mehr als nötig: +3          (Regel 1: so wenig Darts wie möglich)
   - Fehlwurf eines Triple-Aufbaus ins Einfach-Feld: kein Finish mehr +1, bei 2-Dart-Wegen nur noch mit Triple +0,1  (Regel 2)
     Zusätzlich bei 2-Dart-Wegen: Gibt es mit zwei Darts einen sichereren Weg (nach Single-Fehlwurf bleibt Single + Doppel),
     wird der unsichere Weg „Geht, aber schwach“ (siehe routes()).
   - Doppel am Ende: D16 0, D20 0,2, D8 0,6, D18/D12/D10 1, D4 1,2, D2/D6/D14 2, ungerade Doppel 3, Bull 2,5 (Regel 3, 4)
   - Aufbau-Dart: T20–T17 0, T16–T10 0,5, T9–T1 0,9, Einfach 0,2, einfache 25 0,8, Doppel 2,5, Bull 2,5 (Regel 5, 6)
   Ein Weg gilt als „Richtig“, wenn er höchstens TOL Strafpunkte über dem besten Weg liegt, sonst „Geht, aber schwach“. */
(function(root){
'use strict';
const TOL=1.0,SAFE_TOL=2.5,EXTRA_DART=3,MISS_NONE=1,MISS_TRI=0.1;
const F=[];
for(let n=1;n<=20;n++){F.push({k:'S',n,v:n,id:'S'+n});F.push({k:'D',n,v:2*n,id:'D'+n});F.push({k:'T',n,v:3*n,id:'T'+n})}
F.push({k:'S',n:25,v:25,id:'S25'});F.push({k:'D',n:25,v:50,id:'D25'});
const BY_ID=Object.fromEntries(F.map(f=>[f.id,f]));
const DOUBLES=F.filter(f=>f.k==='D');
const field=id=>BY_ID[id]||null;
const label=f=>!f?'–':f.id==='D25'?'Bull':f.id==='S25'?'25':f.k==='S'?String(f.n):f.id;   // Anzeige: „T20“, „D16“, „20“, „25“, „Bull“
const longLabel=f=>!f?'–':f.id==='D25'?'Bull (50)':f.id==='S25'?'einfache 25':f.k==='S'?`einfache ${f.n}`:f.k==='D'?`Doppel ${f.n}`:`Triple ${f.n}`;

/* Kann n mit höchstens k Darts gecheckt werden? (Tabelle 0..170, k=1..3) */
const CAN=[[],[],[],[]];
for(let n=0;n<=180;n++){CAN[1][n]=DOUBLES.some(d=>d.v===n)}
for(let k=2;k<=3;k++)for(let n=0;n<=180;n++)CAN[k][n]=CAN[k-1][n]||F.some(f=>f.v<n&&CAN[k-1][n-f.v]);
const canFinish=(n,k=3)=>n>=2&&n<=180&&!!CAN[Math.min(3,Math.max(1,k))][n];
/* Geht n mit höchstens k Darts OHNE Triple (Einfach/25 zum Stellen, dann Doppel oder Bull)? */
const EASY=[[],[],[],[]];
for(let n=0;n<=180;n++)EASY[1][n]=CAN[1][n];
const SINGLES=F.filter(f=>f.k==='S');
for(let k=2;k<=3;k++)for(let n=0;n<=180;n++)EASY[k][n]=EASY[k-1][n]||SINGLES.some(f=>f.v<n&&EASY[k-1][n-f.v]);
const easyFinish=(n,k)=>n>=2&&n<=180&&k>=1&&!!EASY[Math.min(3,k)][n];
const isBogey=n=>n>=2&&n<=170&&!canFinish(n,3);
const minDarts=n=>canFinish(n,1)?1:canFinish(n,2)?2:canFinish(n,3)?3:null;

const DPEN={16:0,20:0.2,8:0.6,18:1,12:1,10:1,4:1.2,2:2,6:2,14:2,25:2.5};
const doublePen=f=>DPEN[f.n]??3;
function setupPen(f){
  if(f.k==='T')return f.n>=17?0:f.n>=10?0.5:0.9;
  if(f.id==='S25')return 0.8;
  if(f.k==='S')return 0.2;
  return 2.5; // Doppel oder Bull als Aufbau (für die Empfehlung; Start auf 25/Bull wird unten trotzdem als „Richtig“ gewertet)
}

/* Bewertung eines (gültigen) Checkout-Weges */
function score(n,path){
  const md=minDarts(n),last=path[path.length-1];let p=EXTRA_DART*(path.length-md)+doublePen(last),rest=n;const why=[];
  path.slice(0,-1).forEach((f,i)=>{p+=setupPen(f);
    if(f.k==='T'){const alt=rest-f.n,left=3-i-1;
      /* Fehlwurf ins Einfach-Feld: bleibt ein Weg ohne Triple (Single + Doppel)? Sonst Abzug. */
      if(!canFinish(alt,left)){p+=MISS_NONE;why.push({miss:i,alt,kind:'kein'})}
      else if(path.length===2&&!easyFinish(alt,left)){p+=MISS_TRI;why.push({miss:i,alt,kind:'triple'})}}
    rest-=f.v});
  // kleine Vorliebe: größerer Aufbau-Dart zuerst (nur Reihenfolge)
  if(path.length===3&&path[0].v<path[1].v)p+=0.05;
  return{p:Math.round(p*100)/100,unsafe:why};
}

/* Alle Checkout-Wege für n (max. 3 Darts), sortiert nach Strafpunkten, mit Einstufung */
const MEMO=new Map();
function routes(n){
  if(MEMO.has(n))return MEMO.get(n);
  const out=[];
  if(canFinish(n,3)){
    for(const d of DOUBLES){if(d.v===n)out.push([d])}
    for(const a of F)for(const d of DOUBLES)if(a.v+d.v===n)out.push([a,d]);
    for(const a of F){if(a.v>=n)continue;for(const b of F){if(a.v+b.v>=n)continue;const r=n-a.v-b.v;const d=BY_ID['D'+(r===50?25:r/2)];if(d&&d.v===r&&(r<=40||r===50))out.push([a,b,d])}}
  }
  const R=out.map(path=>({path,ids:path.map(f=>f.id),...score(n,path)})).sort((x,y)=>x.p-y.p||x.path.length-y.path.length);
  const best=R.length?R[0].p:null;
  for(const r of R)r.rating=r.p<=best+TOL+1e-9?'richtig':'schwach';
  /* Sicherheit vor Doppel-Vorliebe: Gibt es mit gleich vielen Darts einen Weg, der nach einem Fehlwurf
     ins Einfach-Feld noch „Single + Doppel“ offenlässt, ist ein Weg, der dann wieder ein Triple braucht
     (oder gar kein Finish mehr hat), nur „Geht, aber schwach“. Beispiel 90: T20 D15 statt T18 D18. */
  const sev=r=>r.unsafe.reduce((a,u)=>a+(u.kind==='kein'?2:1),0),plain=r=>r.path.slice(0,-1).every(f=>f.k==='T'||(f.k==='S'&&f.n!==25));
  for(const r of R)if(r.rating==='richtig'&&r.path.length===2&&sev(r)>0&&plain(r)){
    const safe=R.filter(x=>x.path.length===2&&plain(x)&&sev(x)<sev(r)&&x.p<=r.p+SAFE_TOL+1e-9);
    if(safe.length){r.rating='schwach';r.safer=safe[0];for(const x of safe)if(x.rating!=='richtig'){x.rating='richtig';x.safePick=true}}}
  R.sort((x,y)=>(x.rating==='richtig'?0:1)-(y.rating==='richtig'?0:1)||x.p-y.p||x.path.length-y.path.length);
  MEMO.set(n,R);
  /* Auf 25 oder Bull starten ist grundsätzlich in Ordnung: Ein Weg, der mit 25/Bull beginnt,
     gilt als „Richtig“, wenn der Rest danach gut gespielt ist (z. B. 92: 25 T17 D8, 132: Bull Bull D16). */
  for(const r of R)if(r.rating==='schwach'&&r.path.length>1&&(r.ids[0]==='S25'||r.ids[0]==='D25')){
    const left=r.path.length-1,R2=routes(n-r.path[0].v).filter(x=>x.path.length<=left),me=R2.find(x=>x.ids.join()===r.ids.slice(1).join());
    if(me&&(me.rating==='richtig'||me.p<=R2[0].p+TOL+1e-9)){r.rating='richtig';r.bullStart=true}}
  return R;
}
/* Bis zu k empfohlene Wege mit verschiedenen Feldern (Reihenfolge-Varianten zusammengefasst) */
function recommended(n,k=3){
  const seen=new Set(),res=[];
  for(const r of routes(n)){if(r.rating!=='richtig')continue;const key=[...r.ids.slice(0,-1)].sort().join(',')+'>'+r.ids[r.ids.length-1];if(seen.has(key))continue;seen.add(key);res.push(r);if(res.length>=k)break}
  return res;
}

/* Wurf auswerten: darts = Feld-IDs, bogey = Bogey-Knopf gedrückt.
   Liefert {state:'offen'|'fertig', result:'richtig'|'schwach'|'falsch', rest, reason, route} */
function evaluate(n,darts,bogey){
  const fs=darts.map(field);
  if(bogey)return{state:'fertig',result:isBogey(n)?'richtig':'falsch',rest:n,reason:isBogey(n)?'bogey-ok':'kein-bogey'};
  let rest=n;
  for(let i=0;i<fs.length;i++){const f=fs[i];rest-=f.v;
    if(rest<0)return{state:'fertig',result:'falsch',rest,reason:'ueberworfen'};
    if(rest===1)return{state:'fertig',result:'falsch',rest,reason:'rest1'};
    if(rest===0){if(f.k!=='D')return{state:'fertig',result:'falsch',rest,reason:'kein-doppel'};
      if(isBogey(n))return{state:'fertig',result:'falsch',rest,reason:'bogey-uebersehen'};
      const r=routes(n).find(x=>x.ids.join()===fs.slice(0,i+1).map(f=>f.id).join());
      return{state:'fertig',result:r?r.rating:'falsch',rest:0,reason:r?'finish':'?',route:r}}
  }
  if(fs.length>=3)return{state:'fertig',result:'falsch',rest,reason:isBogey(n)?'bogey-uebersehen':'kein-finish'};
  return{state:'offen',rest};
}

/* Bester Weg für n mit höchstens k Darts – Wege ohne Triple (Single + Doppel) bevorzugt */
function easyRoute(n,k){const A=routes(n).filter(r=>r.path.length<=k);
  return A.find(r=>r.path.slice(0,-1).every(f=>f.k==='S'))||A.find(r=>r.rating==='richtig')||A[0]||null}
const pathLabel=r=>r.path.map(label).join(' ');

/* Begründungen in Alltagssprache: warum ist best besser als mine? */
function reasons(n,mine,best){
  const out=[];if(!best)return out;
  if(mine.safer){const f=mine.path[0],sf=mine.safer.path[0],e=easyRoute(n-sf.n,2);
    out.push(`Triffst du nur die einfache ${f.n}, bleiben ${n-f.n} – dafür brauchst du wieder ein Triple.`);
    if(e)out.push(`Sicherer über ${label(sf)}: Nach einer einfachen ${sf.n} bleiben ${n-sf.n} – das geht noch mit ${pathLabel(e)}.`);
    return out}
  const ml=mine.path[mine.path.length-1],bl=best.path[best.path.length-1];
  if(mine.path.length>best.path.length)out.push(`Mit ${best.path.length===1?'einem Dart':best.path.length===2?'zwei Darts':'drei Darts'} möglich.`);
  if(mine.unsafe.length&&!best.unsafe.length)out.push('Bleibt nach einem Fehlwurf ins Einfach-Feld kein Finish mehr.');
  if(ml.id==='D25'&&bl.id!=='D25')out.push('Bull ist schwerer zu treffen – es geht auch ohne.');
  else if(doublePen(ml)>doublePen(bl)+0.5)out.push(`${label(bl)} ist sicherer als ${label(ml)}.`);
  if(mine.path.slice(0,-1).some(f=>f.k==='D')&&!best.path.slice(0,-1).some(f=>f.k==='D'))out.push('Ein Doppel als Aufbau-Dart ist unnötig riskant.');
  const smallT=mine.path.slice(0,-1).find(f=>f.k==='T'&&f.n<17),bigT=best.path.slice(0,-1).find(f=>f.k==='T'&&f.n>=17);
  if(smallT&&bigT&&!out.length)out.push(`${label(bigT)} ist bekannter und sicherer als ${label(smallT)}.`);
  if(!out.length)out.push('Der empfohlene Weg lässt sich sicherer spielen.');
  return out;
}

/* Fehlwurf-Tipp zum empfohlenen Weg */
function missTip(n,route){
  if(!route)return'';const P=route.path;let rest=n;
  for(let i=0;i<P.length-1;i++){const f=P[i];
    if(f.k==='T'){const alt=rest-f.n,left=3-i-1,nth=['erste','zweite'][i];
      if(!canFinish(alt,left))return`Geht der ${nth} Dart nur in die einfache ${f.n}, bleiben ${alt} – dann ist mit ${left===1?'einem Dart':'zwei Darts'} kein Finish mehr möglich.`;
      const b=easyRoute(alt,left),tri=b.path.some(x=>x.k==='T');
      return`Geht der ${nth} Dart nur in die einfache ${f.n}, bleiben ${alt} – dann ${pathLabel(b)}${tri?' (dafür wieder ein Triple nötig)':''}.`}
    rest-=f.v}
  const d=P[P.length-1],left=3-P.length;
  if(d.id!=='D25'&&left>0){const r=d.n;const nx=routes(r).filter(x=>x.path.length<=left);const b=nx.find(x=>x.rating==='richtig')||nx[0];
    if(b)return`Landet der Doppel-Dart nur in der einfachen ${d.n}, bleiben ${r} – dann ${b.path.map(label).join(' ')}.`}
  if(d.id==='D25')return'Das Bull ist das schwerste Doppel – hier gibt es keinen sichereren Weg.';
  return'';
}

/* ---------- Board-Geometrie (Einheiten des SVG, Mittelpunkt 0/0) ----------
   Alle vier Ringe (Single innen, Triple, Single außen, Doppel) gleich breit – gut zu treffen und nicht verwirrend. */
const ORDER=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
const RING={bull:20,outerBull:40,triIn:80,triOut:120,dblIn:160,dblOut:200,num:211,view:222}; // Single, Triple, Single, Doppel: alle 40 breit
function hit(x,y){
  const r=Math.hypot(x,y);
  if(r<=RING.bull)return'D25';
  if(r<=RING.outerBull)return'S25';
  if(r>RING.dblOut)return null; // Zahlenring / außerhalb: kein Dart
  const a=(Math.atan2(x,-y)*180/Math.PI+360+9)%360,n=ORDER[Math.floor(a/18)%20];
  if(r>RING.dblIn)return'D'+n;
  if(r>RING.triIn&&r<=RING.triOut)return'T'+n;
  return'S'+n;
}
/* Mittelpunkt eines Feldes (für Markierungen und Tests) */
function center(id){
  if(id==='D25')return[0,0];if(id==='S25')return[0,-(RING.bull+RING.outerBull)/2];
  const f=field(id),i=ORDER.indexOf(f.n),a=i*18*Math.PI/180;
  const r=f.k==='D'?(RING.dblIn+RING.dblOut)/2:f.k==='T'?(RING.triIn+RING.triOut)/2:(RING.outerBull+RING.triIn)/2;
  return[Math.sin(a)*r,-Math.cos(a)*r];
}

const API={FIELDS:F,field,label,longLabel,canFinish,isBogey,minDarts,routes,recommended,evaluate,reasons,missTip,ORDER,RING,hit,center,TOL};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else root.Checkout=API;
})(typeof self!=='undefined'?self:this);
