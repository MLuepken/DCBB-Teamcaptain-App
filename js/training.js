/* Bereich „Training“: Übersicht mit vier Übungen und Umschalten zwischen ihnen.
   Adressen: #training (Übersicht), #training-checkout, #training-rest, #training-score, #training-frei.
   Verlassen einer Übung (‹ Zurück, Training beenden, anderer Bereich) bricht die Runde ab. */
(function(){
'use strict';
const $=s=>document.querySelector(s);
const SUBS=['checkout','rest','score','frei'];
let cur=null;

function tiles(){
  const T=[
    ['checkout','Checkout-Trainer','Den Weg zum Finish aufs Board tippen – Double Out, Bogeys erkennen.',Trainer.bestText()],
    ...['rest','score','frei'].map(a=>[a,Rechnen.INFO[a].name,Rechnen.INFO[a].text,Rechnen.bestText(a)])];
  $('#trOver').innerHTML=`<h2>Training</h2>
  <p class="mute small" style="margin:0 0 14px">Kurz üben, 10 Aufgaben pro Runde. Bestwerte bleiben nur auf diesem Handy.</p>
  <div class="tr-tiles">${T.map(([k,n,t,b])=>`<a class="tr-tile" href="#training-${k}"><b>${n}</b><span>${t}</span><small>${b}</small></a>`).join('')}</div>`;
}
function leave(sub){if(sub==='checkout')Trainer.abort();else if(SUBS.includes(sub))Rechnen.abort();document.body.classList.remove('tplay')}

/* h = Adresse ohne „#“ */
function show(h){
  const sub=h==='checkout'?'checkout':h.startsWith('training-')&&SUBS.includes(h.slice(9))?h.slice(9):'';
  if(cur!==null&&cur!==sub)leave(cur);
  cur=sub;
  $('#trOver').hidden=sub!=='';$('#ctOut').hidden=sub!=='checkout';$('#rrOut').hidden=!['rest','score','frei'].includes(sub);
  if(sub==='')tiles();else if(sub==='checkout')Trainer.show();else Rechnen.open(sub);
  document.title=(sub==='checkout'?'Checkout-Trainer':sub?Rechnen.INFO[sub].name:'Training')+' · DC.BB.NBG';
}
function hide(){if(cur!==null)leave(cur);cur=null}

/* Während einer Aufgabe: Spielfläche genau auf die Bildschirmhöhe bringen (nichts scrollen) */
function fit(){const el=document.querySelector('#v-training .tp');if(!el||el.offsetParent===null)return;
  const top=el.getBoundingClientRect().top+scrollY,h=Math.max(380,(window.visualViewport?.height||innerHeight)-top-6);
  el.style.height=h+'px'}
addEventListener('resize',fit);

/* ‹ Zurück / Training beenden: zurück zur Übersicht (bricht die Runde ab) */
document.addEventListener('click',e=>{if(!e.target.closest('[data-abort]'))return;e.preventDefault();location.hash='#training'});

window.Training={show,hide,fit};
})();
