/* Gemeinsames Dartboard für alle Übungen im Bereich „Training“.
   Geometrie aus js/checkout.js (RING, ORDER) – damit sehen Checkout-Trainer (zum Antippen)
   und Rechen-Übungen (zur Anzeige der Treffer) genau gleich aus. */
(function(){
'use strict';
const CK=window.Checkout,R=CK.RING;
const f2=v=>v.toFixed(1);
function arc(r1,r2,a1,a2){const p=(r,a)=>`${(Math.sin(a)*r).toFixed(2)} ${(-Math.cos(a)*r).toFixed(2)}`;
  return`M${p(r1,a1)}L${p(r2,a1)}A${r2} ${r2} 0 0 1 ${p(r2,a2)}L${p(r1,a2)}A${r1} ${r1} 0 0 0 ${p(r1,a1)}Z`}

/* Segmente einmal vorberechnen (gleich für jedes Board) */
const SEGS=(()=>{let s=`<circle r="${R.view}" class="b-bg"/>`;
  CK.ORDER.forEach((n,i)=>{const a1=(i*18-9)*Math.PI/180,a2=(i*18+9)*Math.PI/180,ev=i%2===0;
    s+=`<path d="${arc(R.outerBull,R.triIn,a1,a2)}" class="seg ${ev?'s-d':'s-l'}" data-id="S${n}"/>`;
    s+=`<path d="${arc(R.triIn,R.triOut,a1,a2)}" class="seg ${ev?'r':'g'}" data-id="T${n}"/>`;
    s+=`<path d="${arc(R.triOut,R.dblIn,a1,a2)}" class="seg ${ev?'s-d':'s-l'}" data-id="S${n}"/>`;
    s+=`<path d="${arc(R.dblIn,R.dblOut,a1,a2)}" class="seg ${ev?'r':'g'}" data-id="D${n}"/>`;
    const a=i*18*Math.PI/180;s+=`<text x="${f2(Math.sin(a)*R.num)}" y="${f2(-Math.cos(a)*R.num)}" class="b-num">${n}</text>`});
  s+=`<circle r="${R.outerBull}" class="seg g" data-id="S25"/><circle r="${R.bull}" class="seg r" data-id="D25"/>`;
  return s})();

/* Board als SVG-Text. tap:true = zum Antippen (Checkout-Trainer) */
function svg({id,label,tap=false}){
  return`<svg id="${id}" class="dboard${tap?' tap':''}" viewBox="${-R.view} ${-R.view} ${2*R.view} ${2*R.view}" role="img" aria-label="${label||'Dartboard'}">${SEGS}<g class="b-dots"></g><g class="b-marks"></g></svg>`}

/* Mitte eines Feldes: Mitte des Winkels und Mitte des Rings.
   outer:true = äußeres Einfach-Feld.
   same = wievielter Treffer im selben Feld (0, 1, 2): der zweite rückt schräg nach innen/links,
   der dritte schräg nach außen/rechts – der Punkt bleibt immer im richtigen Segment. */
const RAD=Math.PI/180,HALF=Math.sin(9*RAD);
function pos(id,{outer=false,same=0}={}){
  const sg=same===1?-1:same===2?1:0;
  if(id==='D25')return[sg*13,0];
  if(id==='S25'){const r=(R.bull+R.outerBull)/2,a=sg*0.5;return[Math.sin(a)*r,-Math.cos(a)*r]}
  const f=CK.field(id),i=CK.ORDER.indexOf(f.n);
  const[rin,rout]=f.k==='T'?[R.triIn,R.triOut]:f.k==='D'?[R.dblIn,R.dblOut]:outer?[R.triOut,R.dblIn]:[R.outerBull,R.triIn];
  const r=(rin+rout)/2+sg*(rout-rin)*0.45,a=i*18*RAD+sg*0.85*HALF*(r-11)/r;   // schräg: fast bis zum Ringrand, seitlich bis kurz vor den Draht
  return[Math.sin(a)*r,-Math.cos(a)*r];
}

/* Nummerierter Trefferpunkt (weiß mit dunklem Rand, „einschlagend“ animiert) */
function marker([x,y],nr,cls='hit'){
  return`<g class="bm ${cls}"><circle cx="${f2(x)}" cy="${f2(y)}" r="11.5"/><text x="${f2(x)}" y="${f2(y)}">${nr}</text></g>`}

window.Board={svg,pos,marker};
})();
