/* DCBB Teamcaptain – statische PWA.
   Fachlogik (Kennzahlen, Prognose, Vorschläge, Regelprüfung) 1:1 aus dem Prototyp übernommen.
   Daten: data/reports.json, data/matches.json, data/kader.json, data/meta.json (nur lesen).
   Setzlisten-Planung: lokal pro Gerät in localStorage (Schlüssel dcbb-p-<Spiel-ID>). */
(()=>{
'use strict';
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CLUB='DC Board Bros NBG',L4=['A','B','C','D'],RANK={A:0,B:1,C:2,D:3};
const ours=n=>typeof n==='string'&&n.startsWith(CLUB+' ')&&L4.includes(n.slice(-1));
const ourName=L=>CLUB+' '+L;
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const f1=v=>v==null||isNaN(v)?'–':v.toFixed(1).replace('.',',');
const pct=v=>Math.round(v*100)+' %';
const fd=d=>d?d.split('-').reverse().join('.'):'';
const short=n=>{n=String(n||'');if(/^\?\d$/.test(n))return'unbekannt';const p=n.trim().split(/\s+/);return p.length>1?p[0][0]+'. '+p.slice(1).join(' '):n};
const res=(a,b)=>`<span class="res ${a>b?'w':a<b?'l':''}">${a}:${b}</span>`;
const teamLabel=n=>ours(n)?'DCBB '+n.slice(-1):n;
const S={reports:[],kader:{teams:{A:[],B:[],C:[],D:[]},fest:{}},matches:[],meta:{},kaderOk:false,loaded:false};
const store={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};

/* ---------- Spielbericht-Logik (DVWE) ---------- */
function slot(i,s){if(i<4)return{p:i+1};if(i==4)return{p:1};if(i==5)return{p:2};
  if(i<10)return{p:s=='h'?i-5:((i-5)%4)+1};if(i==10)return{p:s=='h'?1:2};return{p:s=='h'?2:1}}
function teamData(name){
  const T={name,matches:[],pl:{},pairs:{},best:[]},gp=n=>T.pl[n]??={n,e:[],dg:0,dw:0,m:new Set(),pos:{}};
  for(const r of S.reports){
    const s=r.heim===name?'h':r.gast===name?'g':null;if(!s)continue;const o=s=='h'?'g':'h';
    const M={id:r.id,opp:s=='h'?r.gast:r.heim,tag:s=='h'?'Heim':'Auswärts',datum:r.datum||'',pts:[0,0],legs:[0,0],e:[],d:[]};
    (r.games||[]).forEach((g,i)=>{
      const me=g[s]||[],th=g[o]||[],lm=+g['l'+s]||0,lt=+g['l'+o]||0,am=g['a'+s],at=g['a'+o],win=lm>lt,sl=slot(i,s);
      M.pts[win?0:1]++;M.legs[0]+=lm;M.legs[1]+=lt;
      if(i<4)M.e[sl.p-1]=me[0]||'';if(i==4||i==5)M.d[sl.p-1]=me.join(' & ');
      if(!me.length)return;
      if(me.length==1){const P=gp(me[0]);P.e.push({w:win,lm,lt,a:am,pos:sl.p,opp:th.join(' & '),oa:at,dt:M.datum,ot:M.opp,gi:i});P.m.add(r.id);P.pos[sl.p]=(P.pos[sl.p]||0)+1}
      else{const ps=[...me].sort(),k=ps.join(' & '),Q=T.pairs[k]??={n:k,ps,w:0,l:0,a:[]};win?Q.w++:Q.l++;if(am!=null)Q.a.push(am);
        me.forEach(n=>{const P=gp(n);P.dg++;if(win)P.dw++;P.m.add(r.id);(P.dl??=[]).push({w:win,lm,lt,a:am,mate:me.filter(x=>x!==n).join(' & '),opp:th.join(' & '),dt:M.datum,ot:M.opp,gi:i})})}
    });
    // Bestleistungen: nur Seiten aus best_seiten gelten als erfasst (fehlend = unbekannt, nicht 0)
    M.bestRec=Array.isArray(r.best_seiten)&&r.best_seiten.includes(s);
    if(M.bestRec)for(const b of(Array.isArray(r.best)?r.best:[])){if(!b||b.seite!==s)continue;
      const e={art:b.art,wert:+b.wert,anz:+b.anzahl||1,dt:M.datum,ot:M.opp,sp:Array.isArray(b.spieler)?b.spieler:[]};T.best.push(e);
      if(b.art==='Shortgame Doppel'){const k=[...e.sp].sort().join(' & '),Q=T.pairs[k];if(Q&&(Q.sg==null||e.wert<Q.sg))Q.sg=e.wert;
        e.sp.forEach(n=>{const P=T.pl[n];if(P)(P.bl??=[]).push({...e,mate:e.sp.filter(x=>x!==n).join(' & ')})})}
      else e.sp.forEach(n=>{const P=T.pl[n];if(P)(P.bl??=[]).push(e)})}
    T.matches.push(M);
  }
  T.matches.sort((a,b)=>(a.datum||'').localeCompare(b.datum||''));
  for(const P of Object.values(T.pl))Object.assign(P,bestStats(P.bl||[]));
  Object.assign(T,bestStats(T.best,true));T.bestRec=T.matches.filter(m=>m.bestRec).length;
  for(const P of Object.values(T.pl)){const av=P.e.map(x=>x.a).filter(x=>x!=null);P.avg=mean(av);P.best=av.length?Math.max(...av):null;
    P.w=P.e.filter(x=>x.w).length;P.l=P.e.length-P.w;P.lf=P.e.reduce((a,x)=>a+x.lm,0);P.la=P.e.reduce((a,x)=>a+x.lt,0);
    const dec=P.e.filter(x=>x.lm+x.lt==5);P.dec=[dec.filter(x=>x.w).length,dec.filter(x=>!x.w).length];P.n_m=P.m.size}
  for(const Q of Object.values(T.pairs))Q.avg=mean(Q.a);
  T.avg=mean(Object.values(T.pl).flatMap(P=>P.e.map(x=>x.a).filter(x=>x!=null)));
  T.w=T.matches.filter(m=>m.pts[0]>6).length;T.d=T.matches.filter(m=>m.pts[0]==6).length;T.l=T.matches.length-T.w-T.d;
  T.pts=T.matches.reduce((a,m)=>[a[0]+m.pts[0],a[1]+m.pts[1]],[0,0]);T.legs=T.matches.reduce((a,m)=>[a[0]+m.legs[0],a[1]+m.legs[1]],[0,0]);
  return T;
}
function club(){
  const C={pl:{},pairs:{}};
  for(const r of S.reports)for(const s of['h','g']){
    const tn=s=='h'?r.heim:r.gast;if(!ours(tn))continue;const L=tn.slice(-1),o=s=='h'?'g':'h';
    (r.games||[]).forEach(g=>{const me=g[s]||[];if(!me.length)return;
      me.forEach(n=>{const P=C.pl[n]??={n,a:[],w:0,g:0,app:{A:new Set(),B:new Set(),C:new Set(),D:new Set()}};P.app[L].add(r.id)});
      if(me.length==1){const P=C.pl[me[0]];P.g++;if(+g['l'+s]>+g['l'+o])P.w++;if(g['a'+s]!=null)P.a.push(g['a'+s])}
      else{const k=[...me].sort().join(' & '),Q=C.pairs[k]??={a:[],w:0,g:0};Q.g++;if(+g['l'+s]>+g['l'+o])Q.w++;if(g['a'+s]!=null)Q.a.push(g['a'+s])}
    })}
  for(const P of Object.values(C.pl))P.avg=mean(P.a);for(const Q of Object.values(C.pairs))Q.avg=mean(Q.a);
  return C;
}
function stamm(n){const f=S.kader.fest?.[n];if(f)return f;for(const L of L4)if((S.kader.teams?.[L]||[]).includes(n))return L;return null}
const pLeg=d=>1/(1+Math.exp(-d/10));
function pWin(a,b){if(a==null||b==null)return .5;const p=pLeg(a-b),q=1-p;return p**3*(1+3*q+6*q*q)}
function allTeams(){const s=new Set();S.reports.forEach(r=>{s.add(r.heim);s.add(r.gast)});S.matches.forEach(m=>s.add(m.opp));return[...s].filter(Boolean).sort((a,b)=>a.localeCompare(b,'de'))}
function ligaOf(t){const r=S.reports.find(r=>r.heim===t||r.gast===t);return r?.liga||''}
const repsOf=t=>S.reports.filter(r=>r.heim===t||r.gast===t).length;

/* ---------- Bestleistungen (nur Anzeige, fließen nicht in Prognosen ein) ---------- */
const isFinish=a=>a==='Highfinish'||a==='Bullfinish',isSG=a=>a==='Shortgame'||a==='Shortgame Doppel';
function bestStats(L,withDouble){let n180=0,nhs=0,bf=null,sg=null;
  for(const e of L){if(!(e.wert>0))continue;
    if(e.art==='Highscore'){if(e.wert>=180)n180+=e.anz;else nhs+=e.anz}
    else if(isFinish(e.art)){if(!bf||e.wert>bf.wert)bf=e}
    else if(e.art==='Shortgame'||(withDouble&&e.art==='Shortgame Doppel')){if(!sg||e.wert<sg.wert)sg=e}}
  return{n180,nhs,bf,sg}}
const bVal=e=>isSG(e.art)?`${e.wert} Darts`:String(e.wert);
const dash=v=>v?v:'–';
const fdShort=d=>d?d.split('-').reverse().slice(0,2).join('.')+'.':'';
function bestList(L){return[...L].sort((x,y)=>(x.dt||'').localeCompare(y.dt||'')||x.art.localeCompare(y.art)).map(e=>`<li>${[e.dt?fdShort(e.dt):'',esc(teamLabel(e.ot)),`<b>${esc(e.art)} ${esc(bVal(e))}</b>${e.anz>1?' ×'+e.anz:''}${e.mate?` (mit ${esc(e.mate)})`:''}`].filter(Boolean).join(' · ')}</li>`).join('')}

/* ---------- Logos ---------- */
const clubOf=t=>String(t||'').trim().replace(/\s+[A-Z]$/,'');
function initials(t){const w=clubOf(t).split(/[\s-]+/).filter(Boolean),sig=w.filter(x=>!/^(SV|TuS|SuS|DC|VfL|BW|FC|SC|TSV|X|im|der|die|das|und)$/i.test(x));
  return((sig.length?sig:w).slice(0,2).map(x=>x[0]).join('')||'?').toUpperCase()}
function logo(team,cls=''){const p=S.meta.logos?.[clubOf(team)];
  return`<span class="lg ${cls}" aria-hidden="true"><span class="ini">${esc(initials(team))}</span>${p?`<img src="data/${esc(p)}" alt="" loading="lazy" decoding="async" width="128" height="128" onerror="this.remove()">`:''}</span>`}
const teamBadge=(team,cls='')=>`<span class="tb ${cls}">${logo(team)}<span class="tn">${esc(team)}</span></span>`;

/* ---------- Mannschafts-Kennzahlen ---------- */
function plDetail(p){
  const sortE=a=>[...a].sort((x,y)=>(x.dt||'').localeCompare(y.dt||'')||x.gi-y.gi);
  const g=x=>`<td class="small">${x.dt?esc(fd(x.dt)):''}<div class="mute">${esc(teamLabel(x.ot))}</div></td>`;
  let h=`<div class="pdx"><div class="small mute" style="margin:2px 0">Einzel</div><table><thead><tr><th>Datum · Team</th><th>Gegner</th><th class="r">Legs</th><th class="r">Ø</th><th class="r">Ø Geg.</th></tr></thead><tbody>${sortE(p.e).map(x=>`<tr>${g(x)}<td>${esc(x.opp||'–')}<div class="small mute">Pos. ${x.pos}</div></td><td class="r">${res(x.lm,x.lt)}</td><td class="r num">${f1(x.a)}</td><td class="r">${f1(x.oa)}</td></tr>`).join('')||'<tr><td colspan="5" class="mute">Keine Einzel</td></tr>'}</tbody></table>`;
  if(p.dl?.length)h+=`<div class="small mute" style="margin:8px 0 2px">Doppel</div><table><thead><tr><th>Datum · Team</th><th>Partner / Gegner</th><th class="r">Legs</th><th class="r">Ø</th></tr></thead><tbody>${sortE(p.dl).map(x=>`<tr>${g(x)}<td>mit ${esc(x.mate)}<div class="small mute">gegen ${esc(x.opp||'–')}</div></td><td class="r">${res(x.lm,x.lt)}</td><td class="r">${f1(x.a)}</td></tr>`).join('')}</tbody></table>`;
  if(p.bl?.length)h+=`<div class="small mute" style="margin:8px 0 2px">Bestleistungen</div><ul class="bl">${bestList(p.bl)}</ul>`;
  const av=p.e.filter(x=>x.a!=null);
  if(av.length)h+=`<div class="small mute" style="margin-top:6px">Ø ${f1(p.avg)} = Mittel aus ${av.length} Einzel${av.length==1?'':'n'} mit Average${av.length<p.e.length?` (${p.e.length-av.length} ohne Average)`:''}. Doppel zählen nicht mit.</div>`;
  h+=`<div class="row" style="margin-top:8px"><a class="btn" href="#duell" data-duel="${esc(p.n)}">Im Duell-Rechner vergleichen</a></div>`;
  return h+'</div>';
}
document.addEventListener('click',e=>{const r=e.target.closest('tr.plrow');if(!r)return;const d=r.parentNode.querySelector('#'+r.dataset.pd);if(!d)return;d.hidden=!d.hidden;r.classList.toggle('open',!d.hidden);r.setAttribute('aria-expanded',String(!d.hidden))});
document.addEventListener('keydown',e=>{const r=e.target.closest?.('tr.plrow');if(r&&(e.key==='Enter'||e.key===' ')){e.preventDefault();r.click()}});
function teamHTML(name,pfx='p'){
  const T=teamData(name),P=Object.values(T.pl).sort((a,b)=>(b.avg??0)-(a.avg??0)),Q=Object.values(T.pairs).sort((a,b)=>(b.w-b.l)-(a.w-a.l)||(b.avg??0)-(a.avg??0));
  const posTxt=p=>Object.entries(p.pos).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${k}<span class="mute">×${v}</span>`).join(' ');
  let h=`<div class="thead">${teamBadge(name,'big')}</div><div class="kpis"><div class="kpi"><b>${T.w}–${T.d}–${T.l}</b><span>Siege – Remis – Niederl.</span></div><div class="kpi"><b>${T.pts[0]}:${T.pts[1]}</b><span>Spiele</span></div><div class="kpi"><b>${T.legs[0]}:${T.legs[1]}</b><span>Legs</span></div><div class="kpi"><b>${f1(T.avg)}</b><span>Einzel-Ø</span></div>`;
  if(T.bestRec)h+=`<div class="kpi"><b>${T.n180}</b><span>180er</span></div><div class="kpi"><b>${T.nhs}</b><span>übrige Highscores</span></div><div class="kpi"><b>${T.bf?T.bf.wert:'–'}</b><span>höchstes Finish${T.bf?' · '+esc(T.bf.sp.join(' & ')):''}</span></div><div class="kpi"><b>${T.sg?T.sg.wert+' <small>Darts</small>':'–'}</b><span>bestes Shortgame${T.sg?' · '+esc(T.sg.sp.join(' & ')):''}</span></div>`;
  h+=`</div>`;
  if(T.matches.length)h+=`<p class="small mute" style="margin:-6px 0 0">${T.bestRec?`Bestleistungen erfasst in ${T.bestRec} von ${T.matches.length} Spielen.`:'Für dieses Team sind noch keine Bestleistungen erfasst.'}</p>`;
  if(!T.matches.length)return h+`<p class="note">Noch kein Spielbericht von ${esc(name)} vorhanden.</p>`;
  if(!P.length)h+=`<p class="note">Für ${esc(name)} sind nur Ergebnisse gegen uns bekannt, keine Spielernamen. Sobald Spielberichte dieses Teams eingespielt sind, erscheint hier die Spieleranalyse.</p>`;
  h+=`<h3>Ergebnisse</h3><div class="scroll"><table><thead><tr><th>Gegner</th><th>Ort</th><th class="r">Spiele</th><th class="r">Legs</th></tr></thead><tbody>${T.matches.map(m=>`<tr><td>${esc(teamLabel(m.opp))}${m.datum?`<div class="small mute">${esc(fd(m.datum))}</div>`:''}</td><td class="small">${m.tag}</td><td class="r">${res(m.pts[0],m.pts[1])}</td><td class="r">${m.legs[0]}:${m.legs[1]}</td></tr>`).join('')}</tbody></table></div>`;
  if(P.length){
    h+=`<h3>Spieler</h3><div class="scroll"><table><thead><tr><th>Spieler</th><th class="r">Ø</th><th class="r">Bestes</th><th class="r">Einzel</th><th class="r">Legs</th><th class="r">Bei 3:2</th><th class="r">Doppel</th><th class="r">180</th><th class="r">Highscores</th><th class="r">Best. Finish</th><th class="r">Shortgame</th><th>Position</th><th class="r">Spieltage</th></tr></thead><tbody>${P.map((p,pi)=>`<tr class="plrow" data-pd="${pfx}d${pi}" tabindex="0" role="button" aria-expanded="false"><td><b>${esc(p.n)}</b> <span class="mute small car">▸</span></td><td class="r num">${f1(p.avg)}</td><td class="r">${f1(p.best)}</td><td class="r">${p.w}–${p.l}</td><td class="r">${p.lf}:${p.la}</td><td class="r">${p.dec[0]}–${p.dec[1]}</td><td class="r">${p.dw}–${p.dg-p.dw}</td><td class="r">${dash(p.n180)}</td><td class="r">${dash(p.nhs)}</td><td class="r">${p.bf?p.bf.wert:'–'}</td><td class="r">${p.sg?p.sg.wert:'–'}</td><td class="small">${posTxt(p)||'–'}</td><td class="r">${p.n_m}</td></tr><tr class="pldet" id="${pfx}d${pi}" hidden><td colspan="13">${plDetail(p)}</td></tr>`).join('')}</tbody></table></div><p class="small mute" style="margin-top:4px">Auf einen Spieler tippen: alle Einzel, Doppel und Bestleistungen. 180/Highscores = Anzahl, Best. Finish = höchstes Finish, Shortgame = wenigste Darts. „–“ = keine bzw. nicht erfasst.</p>`;
    h+=`<h3>Doppel</h3><div class="scroll"><table><thead><tr><th>Paarung</th><th class="r">Bilanz</th><th class="r">Ø</th><th class="r">Shortgame</th></tr></thead><tbody>${Q.map(q=>`<tr><td>${esc(q.n)}</td><td class="r">${q.w}–${q.l}</td><td class="r">${f1(q.avg)}</td><td class="r">${q.sg!=null?q.sg+' Darts':'–'}</td></tr>`).join('')||'<tr><td colspan="4" class="mute">Keine Doppel bekannt</td></tr>'}</tbody></table></div>`;
    h+=`<h3>Setzlisten oben</h3><p class="small mute" style="margin-top:-6px">Wer wo beginnt – hilft beim Vorausahnen.</p><div class="lu">${T.matches.filter(m=>m.e.some(Boolean)).map(m=>`<div class="luc"><b>${m.tag==='Heim'?'Heim':'Ausw.'}</b> · ${esc(teamLabel(m.opp))} <span style="float:right">${res(m.pts[0],m.pts[1])}</span>${m.datum?`<div class="small mute">${esc(fd(m.datum))}</div>`:''}<ol>${m.e.map(n=>`<li>${esc(n||'–')}</li>`).join('')}</ol><div class="small">D1 ${esc(m.d[0]||'–')}<br>D2 ${esc(m.d[1]||'–')}</div></div>`).join('')}</div>`;
  }
  return h;
}
function compareHTML(M){
  const U=teamData(ourName(M.team)),T=teamData(M.opp);
  const uo=new Map(U.matches.map(m=>[m.opp,m])),rows=T.matches.filter(m=>uo.has(m.opp)&&m.opp!==ourName(M.team));
  const direct=T.matches.filter(m=>m.opp===ourName(M.team));
  return`<h3 style="font-size:16px">Vergleich mit DCBB ${M.team}</h3><div class="scroll"><table><thead><tr><th></th><th class="r">DCBB ${M.team}</th><th class="r">${esc(M.opp)}</th></tr></thead><tbody>
   <tr><td>Einzel-Ø</td><td class="r num">${f1(U.avg)}</td><td class="r num">${f1(T.avg)}</td></tr>
   <tr><td>Bilanz S–U–N</td><td class="r">${U.w}–${U.d}–${U.l}</td><td class="r">${T.w}–${T.d}–${T.l}</td></tr>
   <tr><td>Spiele</td><td class="r">${U.pts[0]}:${U.pts[1]}</td><td class="r">${T.pts[0]}:${T.pts[1]}</td></tr>
   <tr><td>Legs</td><td class="r">${U.legs[0]}:${U.legs[1]}</td><td class="r">${T.legs[0]}:${T.legs[1]}</td></tr>
   ${rows.map(m=>{const u=uo.get(m.opp);return`<tr><td>gegen ${esc(m.opp)}</td><td class="r">${res(u.pts[0],u.pts[1])}</td><td class="r">${res(m.pts[0],m.pts[1])}</td></tr>`}).join('')}
   ${direct.map(m=>`<tr><td>Direkt (${m.tag==='Heim'?'auswärts':'bei uns'})</td><td class="r">${res(m.pts[1],m.pts[0])}</td><td class="r">${res(m.pts[0],m.pts[1])}</td></tr>`).join('')}
   </tbody></table></div>${rows.length?'':'<p class="small mute">Noch keine gemeinsamen Gegner in den Daten.</p>'}`;
}

/* ---------- Mannschaften-Tab ---------- */
let gSel=store.get('dcbb-g')||'';
function renderMannschaften(){
  const teams=allTeams().filter(t=>repsOf(t));
  if(!gSel||!teams.includes(gSel))gSel=teams.find(t=>!ours(t))||teams[0]||'';
  const byL={};teams.forEach(t=>(byL[ligaOf(t)||'Ohne Liga']??=[]).push(t));
  $('#gTeam').innerHTML=Object.keys(byL).sort().map(l=>`<optgroup label="${esc(l)}">${byL[l].map(t=>`<option value="${esc(t)}" ${t===gSel?'selected':''}>${esc(t)}</option>`).join('')}</optgroup>`).join('');
  $('#gOut').innerHTML=gSel?teamHTML(gSel,'g'):'<p class="note">Noch keine Spielberichte vorhanden.</p>';
}
$('#gTeam').addEventListener('change',e=>{gSel=e.target.value;store.set('dcbb-g',gSel);renderMannschaften()});

/* ---------- Spiele ---------- */
function mTitle(M){const u='DCBB '+M.team;return M.ort==='Heim'?[u,M.opp]:[M.opp,u]}
function fullTitle(M){const u=ourName(M.team);return M.ort==='Heim'?[u,M.opp]:[M.opp,u]}
const todayISO=()=>{const t=new Date();return`${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`};
function renderSpiele(){
  const td=todayISO();
  const L=[...S.matches].sort((a,b)=>{const pa=(a.datum||'9')<td,pb=(b.datum||'9')<td;return pa-pb||(pa?(b.datum||'').localeCompare(a.datum||''):(a.datum||'9').localeCompare(b.datum||'9'))});
  const card=M=>{const[h,g]=mTitle(M),n=repsOf(M.opp),past=(M.datum||'9')<td;
    const[fh,fg]=fullTitle(M);
    return`<a class="mcard${past?' past':''}" href="#spiel-${esc(M.id)}" aria-label="${esc(h)} gegen ${esc(g)}${M.datum?', '+esc(fd(M.datum)):''}">${teamBadge(fh)}<div class="mmid"><b>${M.datum?esc(fd(M.datum)):'Datum offen'}</b><div class="small mute">${esc(M.liga||ligaOf(ourName(M.team))||'')}</div><span class="tag">${M.ort==='Heim'?'Heimspiel':'Auswärts'}</span><div class="small mute">${n} Bericht${n==1?'':'e'}${M.einschaetzung?.text?' · Einschätzung':''}</div></div>${teamBadge(fg)}</a>`};
  const up=L.filter(M=>!((M.datum||'9')<td)),past=L.filter(M=>(M.datum||'9')<td);
  $('#sList').innerHTML=!L.length?'<p class="note">Noch kein Spiel angelegt.</p>':
    `${up.length?`<div class="mlist">${up.map(card).join('')}</div>`:'<p class="note">Keine anstehenden Spiele.</p>'}${past.length?`<div class="grp-h">Vergangen</div><div class="mlist">${past.map(card).join('')}</div>`:''}`;
}

/* ---------- Spiel-Seite ---------- */
let PM=null,P=null,OT=null,C=null;
const E4=()=>['','','',''],E2=()=>['',''];
const blankL=()=>({up:E4(),lo:E4(),d1:E2(),d2:E2(),d1lo:E2(),d2lo:E2()});
function loadPlan(M){let s=null;try{s=JSON.parse(store.get('dcbb-p-'+M.id)||'null')}catch(e){}
  P={avail:null,US:blankL(),TH:blankL(),fix:{},oa:{},pool:null,...(s||{}),thLo:true}}
function savePlan(){const{_txt,_smsg,_msg,_new,_id,thLo,...k}=P;store.set('dcbb-p-'+PM.id,JSON.stringify(k))}
const isHome=()=>PM.ort==='Heim';
function eff(X,useLo=true){return{up:X.up,lo:X.up.map((n,i)=>useLo&&X.lo[i]?X.lo[i]:n),d1:X.d1,d2:X.d2,d1lo:X.d1.map((n,i)=>useLo&&X.d1lo[i]?X.d1lo[i]:n),d2lo:X.d2.map((n,i)=>useLo&&X.d2lo[i]?X.d2lo[i]:n)}}
const thEntered=()=>[...P.TH.up,...P.TH.d1,...P.TH.d2].some(Boolean);
function teamAvgOurs(){return mean(Object.values(C.pl).filter(p=>stamm(p.n)===PM.team&&p.avg!=null).map(p=>p.avg))}
function ua(x){if(Array.isArray(x)){if(x.some(n=>!n))return null;const k=[...x].sort().join(' & ');if(C.pairs[k]?.avg!=null)return C.pairs[k].avg;const m=x.map(ua);return m.includes(null)?null:mean(m)}
  return x?(C.pl[x]?.avg??teamAvgOurs()):null}
function oa(x){if(Array.isArray(x)){if(x.every(n=>!n))return OT?.avg??null;const k=x.filter(Boolean).sort().join(' & ');if(x.every(Boolean)&&OT?.pairs[k]?.avg!=null)return OT.pairs[k].avg;return mean(x.map(n=>oa(n)).filter(v=>v!=null))}
  if(!x)return OT?.avg??null;const o=P.oa[x];if(o!=null&&o!=='')return +o;return OT?.pl[x]?.avg??OT?.avg??null}
function games(h,g){return[[h.up[0],g.up[0]],[h.up[1],g.up[1]],[h.up[2],g.up[2]],[h.up[3],g.up[3]],[h.d1,g.d1],[h.d2,g.d2],
  [h.lo[0],g.lo[1]],[h.lo[1],g.lo[2]],[h.lo[2],g.lo[3]],[h.lo[3],g.lo[0]],[h.d1lo,g.d2lo],[h.d2lo,g.d1lo]]}
function memo(f){const m=new Map(),k=x=>Array.isArray(x)?x.join('&'):String(x);return(a,b)=>{const key=k(a)+'|'+k(b);let v=m.get(key);if(v===undefined){v=f(a,b);m.set(key,v)}return v}}
/* Gast-Seite wählt Einzel: Position k spielt oben gegen Heim k und unten gegen Heim k-1 */
function guestBest(home,pool,gv,sub,fixed){
  let best=null;const used=new Set(),cur=[],fx=fixed||E4();
  const rec=(k,sc)=>{if(k==4){if(!best||sc>best.s)best={s:sc,c:cur.slice()};return}
    const cands=fx[k]?[fx[k]]:pool.filter(x=>!used.has(x)&&!fx.includes(x));
    for(const x of cands){if(used.has(x))continue;const v=gv(x,home.up[k])+gv(sub?.[k]||x,home.lo[(k+3)%4]);used.add(x);cur.push(x);rec(k+1,sc+v);cur.pop();used.delete(x)}};
  rec(0,0);return best}
function pairsOf(pool){const r=[];for(let i=0;i<pool.length;i++)for(let j=i+1;j<pool.length;j++)r.push([pool[i],pool[j]]);return r}
const lowerPair=(p,sub)=>p.map((n,i)=>sub?.[i]||n);
function guestBestD(home,pool,gv,sub,fixed){
  const pr=pairsOf(pool),ok=(p,f)=>!f||f.every(n=>!n||p.includes(n));let best=null;
  for(const a of pr){if(!ok(a,fixed?.d1))continue;for(const b of pr){if(b.some(n=>a.includes(n))||!ok(b,fixed?.d2))continue;
    const v=gv(a,home.d1)+gv(lowerPair(a,sub?.d1lo),home.d2lo)+gv(b,home.d2)+gv(lowerPair(b,sub?.d2lo),home.d1lo);if(!best||v>best.s)best={s:v,a,b}}}
  return best}
function arrange(arr,key,pair){const r=['',''];[0,1].forEach(i=>{if(P.fix[key+'_'+i])r[i]=arr[i]});const rest=pair.filter(n=>!r.includes(n));[0,1].forEach(i=>{if(!r[i])r[i]=rest.shift()});return r}
function pool(){let p=(P.pool||[]).filter(Boolean);while(p.length<4)p.push('?'+(p.length+1));return p}
function themResp(U){ // ungünstigste Gast-Antwort auf unsere Heim-Setzliste
  const gv=memo((x,h)=>1-pWin(ua(h),oa(x))),pl=pool();
  const s=guestBest(U,pl,gv),d=guestBestD(U,pl,gv);
  return s&&d?{up:s.c,lo:s.c,d1:d.a,d2:d.b,d1lo:d.a,d2lo:d.b}:null}
function optimize(){
  const A=(P.avail||[]).slice(),G=P.US;if(A.length<4)return'Mindestens 4 verfügbare Spieler wählen.';
  const fx=[0,1,2,3].map(k=>P.fix['up'+k]?G.up[k]:''),fxd={d1:G.d1.map((n,i)=>P.fix['d1_'+i]?n:''),d2:G.d2.map((n,i)=>P.fix['d2_'+i]?n:'')};
  if(!isHome()){ // Gast: gegen bekannte Heim-Setzliste
    if(!P.TH.up.some(Boolean)&&!P.TH.d1.some(Boolean)&&!P.TH.d2.some(Boolean))P._hint='Tipp: Erst die Heim-Setzliste eintragen – sonst rechnet der Vorschlag mit dem Team-Schnitt.';
    const H=eff(P.TH,P.thLo),gv=memo((x,h)=>pWin(ua(x),oa(h)));
    const s=guestBest(H,A,gv,G.lo,fx);if(!s)return'Kein gültiger Einzel-Vorschlag.';
    const d=guestBestD(H,A,gv,{d1lo:G.d1lo,d2lo:G.d2lo},fxd);if(!d)return'Kein gültiger Doppel-Vorschlag.';
    G.up=s.c;G.d1=arrange(G.d1,'d1',d.a);G.d2=arrange(G.d2,'d2',d.b);return''}
  // Heim: Maximin – beste Setzliste, wenn der Gast optimal gegensetzt
  const pl=pool(),gv=memo((x,h)=>1-pWin(ua(h),oa(x)));
  let best=null;const used=new Set(),cur=[];
  const rec=k=>{if(k==4){const U={up:cur.slice(),lo:cur.map((n,i)=>G.lo[i]||n)};const r=guestBest(U,pl,gv);const v=8-r.s;if(!best||v>best.v)best={v,c:cur.slice()};return}
    const cands=fx[k]?[fx[k]]:A.filter(x=>!used.has(x)&&!fx.includes(x));for(const x of cands){if(used.has(x))continue;used.add(x);cur.push(x);rec(k+1);cur.pop();used.delete(x)}};
  rec(0);if(!best)return'Kein gültiger Einzel-Vorschlag.';
  const pr=pairsOf(A),ok=(p,f)=>f.every(n=>!n||p.includes(n)),gpr=pairsOf(pl);let bd=null;
  for(const a of pr){if(!ok(a,fxd.d1))continue;for(const b of pr){if(b.some(n=>a.includes(n))||!ok(b,fxd.d2))continue;
    const U={d1:a,d2:b,d1lo:lowerPair(a,G.d1lo),d2lo:lowerPair(b,G.d2lo)};let worst=-1;
    for(const x of gpr){for(const y of gpr){if(y.some(n=>x.includes(n)))continue;const v=gv(x,U.d1)+gv(x,U.d2lo)+gv(y,U.d2)+gv(y,U.d1lo);if(v>worst)worst=v}}
    const v=4-worst;if(!bd||v>bd.v)bd={v,a,b}}}
  if(!bd)return'Kein gültiger Doppel-Vorschlag.';
  G.up=best.c;G.d1=arrange(G.d1,'d1',bd.a);G.d2=arrange(G.d2,'d2',bd.b);return'';
}
/* Gast, zweite Hälfte: bester Wechsel gegen die (ggf. geänderte) Heim-Setzliste */
function suggestSubs(){
  const G=P.US,H=eff(P.TH,true),A=P.avail||[];
  if(![...G.up,...G.d1,...G.d2].every(Boolean))return'Erst die erste Hälfte vollständig setzen.';
  if(!P.TH.up.every(Boolean))return'Erst die Heim-Setzliste eintragen.';
  const subs=A.filter(n=>!G.up.includes(n)),opp=k=>H.lo[(k+3)%4];let best=null;const cur=[];
  const rec=(k,used,sc)=>{if(k==4){if(!best||sc>best.s+1e-9)best={s:sc,c:cur.slice()};return}
    for(const x of[G.up[k],...subs.filter(n=>!used.has(n))]){const v=pWin(ua(x),oa(opp(k)));used.add(x);cur.push(x);rec(k+1,used,sc+v);cur.pop();used.delete(x)}};
  rec(0,new Set(),0);
  const free=A.filter(n=>![...G.d1,...G.d2].includes(n)),c1=[...G.d1,...free],c2=[...G.d2,...free];
  let bd=null;
  for(const a of pairsOf(c1))for(const b of pairsOf(c2)){if(b.some(n=>a.includes(n)))continue;
    const v=pWin(ua(a),oa(H.d2lo))+pWin(ua(b),oa(H.d1lo));if(!bd||v>bd.s+1e-9)bd={s:v,a,b}}
  const keepSlots=(up,pair)=>{const r=['',''],rest=pair.filter(n=>!up.includes(n));up.forEach((n,i)=>{if(!pair.includes(n))r[i]=rest.shift()});return r};
  const before=[...G.lo],b1=[...G.d1lo],b2=[...G.d2lo];
  G.lo=best.c.map((n,k)=>n===G.up[k]?'':n);if(bd){G.d1lo=keepSlots(G.d1,bd.a);G.d2lo=keepSlots(G.d2,bd.b)}
  const n=[...G.lo,...G.d1lo,...G.d2lo].filter(Boolean).length,changed=JSON.stringify([before,b1,b2])!==JSON.stringify([G.lo,G.d1lo,G.d2lo]);
  return n?`Vorschlag: ${n} Wechsel${changed?'':' (unverändert)'} – siehe unten.`:'Kein Wechsel lohnt sich – so weiterspielen.';
}
function rules(g=eff(P.US),ours=true){
  const R=[],T=PM.team,used=new Set(),add=(l,t)=>R.push({l,t});
  const sing=[...g.up.map((n,k)=>[n,k+1]),...g.lo.map((n,k)=>[n,k+1])];
  if(sing.some(x=>!x[0])||[...g.d1,...g.d2].some(n=>!n))add('err','Setzliste unvollständig.');
  const pos={};sing.forEach(([n,p])=>{if(!n)return;used.add(n);(pos[n]??=[]).push(p)});
  for(const[n,ps]of Object.entries(pos)){const nums=new Set(ps);if(nums.size>1)add('err',`${n} spielt Einzel auf Position ${[...nums].join(' und ')} – im unteren Block nur auf derselben Position erlaubt.`);if(ps.length>2)add('err',`${n} ist mehr als zweimal im Einzel gesetzt.`)}
  for(const[a,b,lbl]of[[g.d1,g.d2,'oben'],[g.d1lo,g.d2lo,'unten']]){
    if(a[0]&&a[0]===a[1]||b[0]&&b[0]===b[1])add('err',`Doppel ${lbl}: ein Spieler steht zweimal in derselben Paarung.`);
    if(a.some(n=>n&&b.includes(n)))add('err',`Doppel ${lbl}: ein Spieler steht in D1 und D2.`)}
  g.d1.forEach(n=>{if(n&&g.d2lo.includes(n))add('err',`${n} spielt oben D1 – unten nur D1 oder auswechseln.`)});
  g.d2.forEach(n=>{if(n&&g.d1lo.includes(n))add('err',`${n} spielt oben D2 – unten nur D2 oder auswechseln.`)});
  [...g.d1,...g.d2,...g.d1lo,...g.d2lo].forEach(n=>n&&used.add(n));
  if(used.size>8)add('err',`${used.size} Spieler im Einsatz – maximal 8 erlaubt.`);else if(used.size&&used.size<4)add('err','Mindestens 4 Spieler müssen spielen.');else if(used.size)add('ok',`${used.size} Spieler im Einsatz (4–8 erlaubt).`);
  for(const n of ours?used:[]){const st=stamm(n);
    if(!st){add('warn',`${n} ist in keinem Kader gemeldet.`);continue}
    if(RANK[st]<RANK[T]){add('err',`${n} gehört zu Team ${st} – Aushelfen ist nur in höheren Teams erlaubt.`);continue}
    if(RANK[st]>RANK[T]){const app=new Set();L4.filter(L=>RANK[L]<RANK[st]).forEach(L=>C.pl[n]?.app[L].forEach(id=>app.add(id)));const k=app.size+1;
      if(k>=3)add('err',`${n} (Team ${st}): ${k}. Einsatz in höheren Teams – wäre danach in Team ${T} festgespielt.`);else if(k==2)add('warn',`${n} (Team ${st}): 2. Aushilfe-Einsatz – beim nächsten festgespielt.`);else add('ok',`${n} (Team ${st}): 1. Aushilfe-Einsatz.`)}}
  if(!R.some(r=>r.l!='ok')&&used.size)add('ok','Setzliste regelkonform.');
  return R;
}
function dist(ps){let d=[1];for(const p of ps){const n=Array(d.length+1).fill(0);d.forEach((v,i)=>{n[i]+=v*(1-p);n[i+1]+=v*p});d=n}return d}
function allOurs(){const s=new Set();L4.forEach(L=>(S.kader.teams?.[L]||[]).forEach(n=>s.add(n)));Object.keys(C.pl).forEach(n=>s.add(n));
  return[...s].sort((a,b)=>(RANK[stamm(a)]??9)-(RANK[stamm(b)]??9)||(C.pl[b]?.avg??0)-(C.pl[a]?.avg??0))}
const optOurs=(sel,lbl)=>`<option value="">${lbl}</option>`+(P.avail||[]).map(n=>`<option value="${esc(n)}" ${n===sel?'selected':''}>${esc(n)} · ${f1(C.pl[n]?.avg)}</option>`).join('');
function oppSel(key,i,empty){const v=P.TH[key][i],names=Object.values(OT?.pl||{}).filter(p=>p.e.length||p.dg).sort((a,b)=>(b.avg??0)-(a.avg??0)).map(p=>p.n),custom=v&&!names.includes(v);
  return`<div class="osel"><select data-th="${key}" data-i="${i}" aria-label="Gegner ${key} ${i+1}"><option value="">${esc(empty)}</option>${names.map(n=>`<option value="${esc(n)}" ${n===v?'selected':''}>${esc(n)} · ${f1(OT.pl[n].avg)}</option>`).join('')}${custom?`<option value="${esc(v)}" selected>${esc(v)}</option>`:''}<option value="__new">Anderer Spieler …</option></select>${P._new===key+i?`<input data-thnew="${key}" data-i="${i}" placeholder="Vor- und Nachname, dann Enter" aria-label="Neuer Gegner" enterkeyhint="done" autocomplete="off">`:''}</div>`}
const thIn=(key,i)=>oppSel(key,i,'Spieler wählen');
function oaIn(n){if(!n)return'<span></span>';const ph=OT?.pl[n]?.avg??OT?.avg;return`<input data-oa="${esc(n)}" inputmode="decimal" value="${esc(P.oa[n]??'')}" placeholder="${f1(ph)}" aria-label="Average ${esc(n)}">`}
const paras=t=>String(t||'').trim().split(/\n\s*\n/).map(p=>`<p>${esc(p).replace(/\n/g,'<br>')}</p>`).join('');

function renderSpiel(id){
  PM=S.matches.find(m=>m.id===id);
  if(!PM){$('#mHead').innerHTML='<p class="note">Spiel nicht gefunden.</p>';['#mMeta','#mText','#mCmp','#mTeam','#mPlan'].forEach(s=>$(s).innerHTML='');return}
  C=club();OT=teamData(PM.opp);if(!P||P._id!==PM.id){loadPlan(PM);P._id=PM.id}
  const[h,g]=mTitle(PM);
  document.title=`${h} – ${g} · DC.BB.NBG`;
  const[fh,fg]=fullTitle(PM);
  $('#mHead').innerHTML=`<div class="side"><small>Heim</small>${teamBadge(fh,'big')}</div><div class="vs">vs</div><div class="side"><small>Gast</small>${teamBadge(fg,'big')}</div>`;
  $('#mMeta').textContent=[PM.datum?fd(PM.datum):'Datum offen',PM.liga||ligaOf(ourName(PM.team)),PM.ort==='Heim'?'Heimspiel':'Auswärtsspiel'].filter(Boolean).join(' · ');
  const E=PM.einschaetzung;
  $('#mText').innerHTML=(E?.text?`<div class="claude">${paras(E.text)}</div><p class="small mute" style="margin:12px 0 0">Stand: ${E.stand!=null?`${esc(E.stand)} Bericht${E.stand==1?'':'e'}`:''}${E.stand!=null&&E.at?' · ':''}${esc(E.at||'')}</p>`:`<p class="mute" style="margin:0">Die Einschätzung folgt, sobald die Gegnerberichte ausgewertet sind.</p>`);
  $('#mCmp').innerHTML=compareHTML(PM);
  $('#mTeam').innerHTML=teamHTML(PM.opp,'m');
  renderPlan();
}

function renderPlan(){
  const home=isHome(),everyone=allOurs(),G=P.US;
  if(!P.avail&&S.kaderOk){const d=everyone.filter(n=>stamm(n)===PM.team);P.avail=d.length<=8?d:[]}
  P.avail=(P.avail||[]).filter(n=>everyone.includes(n));
  const oppPl=Object.values(OT.pl).filter(p=>p.e.length).sort((a,b)=>b.n_m-a.n_m||(b.avg??0)-(a.avg??0));
  if(!P.pool)P.pool=oppPl.slice(0,8).map(p=>p.n);
  P.pool=P.pool.filter(n=>OT.pl[n]);
  const chips=everyone.map(n=>{const on=P.avail.includes(n),st=stamm(n);if(!on&&st&&RANK[st]<RANK[PM.team])return'';
    return`<button class="chip" data-av="${esc(n)}" aria-pressed="${on}">${esc(short(n))}<small>${st&&st!==PM.team?st+' · ':''}${f1(C.pl[n]?.avg)}</small></button>`}).join('');
  const sel=(key,i,lbl)=>{const fk=key+(key==='up'?'':'_')+i;return`<select data-g="${key}" data-i="${i}" class="${P.fix[fk]?'fix':''}" aria-label="Unsere Setzliste ${key==='up'?'Einzel':key.toUpperCase()} ${i+1}">${optOurs(G[key][i],lbl)}</select>`};
  const canShare=!!navigator.share;
  const usBox=`<div class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Unsere Setzliste · ${home?'Heim':'Gast'}</h3><button class="btn pri" data-act="calc">${home?'Abgesicherter Vorschlag':'Vorschlag berechnen'}</button></div>
    ${home?`<div class="pool"><div class="row" style="justify-content:space-between"><b>1. Gegner, mit denen wir rechnen</b><span class="small mute">${P.pool.length} gewählt</span></div><p class="small mute" style="margin:2px 0 8px">Wer bei ${esc(PM.opp)} sicher fehlt, abwählen – dann neu berechnen.</p><div class="chips">${oppPl.map(p=>`<button class="chip" data-pool="${esc(p.n)}" aria-pressed="${P.pool.includes(p.n)}">${esc(p.n)}<small>${f1(p.avg)}</small></button>`).join('')||'<span class="small mute">Keine Spieler bekannt – es wird mit dem Team-Schnitt gerechnet.</span>'}</div></div><b style="display:block;margin:14px 0 4px">2. Unsere Setzliste</b>`:''}
    ${P.avail.length<4?'<p class="note">Erst oben unter „Verfügbar“ mindestens 4 Spieler antippen – dann erscheinen sie hier in der Auswahl.</p>':''}
    <p class="small mute" style="margin:6px 0 6px">${home?'Wir setzen zuerst. Der Vorschlag hält am besten, wenn der Gast optimal gegensetzt.':'Wir setzen gegen die Heim-Setzliste.'} Gewählte Spieler bleiben fest, „Auto“ füllt der Vorschlag. Die zweite Hälfte wird automatisch gleich gesetzt.</p>
    ${[0,1,2,3].map(i=>`<div class="grid2b"><span class="slot">${i+1}</span>${sel('up',i,'Auto')}</div>`).join('')}
    <p class="small mute" style="margin:10px 0 6px">Doppel</p>
    ${['d1','d2'].map(k=>`<div class="grid3"><span class="slot">${k.toUpperCase()}</span>${sel(k,0,'Auto')}${sel(k,1,'Auto')}</div>`).join('')}
    <div class="row" style="margin-top:10px"><button class="btn" data-act="reset">Leeren</button><button class="btn" data-act="copy">Als Text kopieren</button>${canShare?'<button class="btn" data-act="share">Teilen</button>':''}<span id="pMsg" class="small mute" aria-live="polite">${esc(P._msg||'')}</span></div>${P._hint?`<p class="small mute" style="margin:8px 0 0">${esc(P._hint)}</p>`:''}</div>`;
  const thBox=`<div class="card"><h3>${home?'Gast-Setzliste (optional)':'Heim-Setzliste'}</h3><p class="small mute" style="margin:-4px 0 8px">${home?'Sobald der Gast gesetzt hat: Positionen wie auf dem Spielbericht eintragen. Bis dahin rechnen wir mit seiner stärksten Antwort.':'Zuerst eintragen, wie auf dem Spielbericht – dann „Vorschlag berechnen“. Ø-Feld überschreibt den Average.'}</p>
    ${[0,1,2,3].map(i=>`<div class="grid2"><span class="slot">${i+1}</span>${thIn('up',i)}${oaIn(P.TH.up[i])}</div>`).join('')}
    ${['d1','d2'].map(k=>`<div class="grid3"><span class="slot">${k.toUpperCase()}</span>${thIn(k,0)}${thIn(k,1)}</div>`).join('')}
    ${thEntered()?'<div class="row" style="margin-top:8px"><button class="btn" data-act="thclear">Gegner-Setzliste leeren</button></div>':''}</div>`;
  // Zweite Hälfte: erst Heim, dann Gast wechseln
  const[hn,gn]=mTitle(PM),U=eff(P.US),T=eff(P.TH,false);
  const ourSub=(key,i,upName)=>`<select data-g="${key}" data-i="${i}" aria-label="Wechsel ${key} ${i+1}"><option value="">unverändert${upName?' ('+esc(short(upName))+')':''}</option>${(P.avail||[]).map(n=>`<option value="${esc(n)}" ${n===G[key][i]?'selected':''}>${esc(n)} · ${f1(C.pl[n]?.avg)}</option>`).join('')}</select>`;
  const thSub=(key,i,upName)=>oppSel(key,i,'unverändert'+(upName?' ('+upName+')':''));
  const subBlock=(isUs,title)=>{const up=isUs?U:T,f=isUs?ourSub:thSub,guest=isUs!==home;
    const ord=guest?[1,2,3,0]:[0,1,2,3],dbl=guest?[['d2','d2lo'],['d1','d1lo']]:[['d1','d1lo'],['d2','d2lo']];
    return`<div class="sub2"><b>${esc(title)}</b>${guest?'<p class="small mute" style="margin:-2px 0 6px">Reihenfolge wie auf dem Spielbericht: 2-3-4-1, D2-D1</p>':''}${ord.map(i=>`<div class="${isUs?'grid2b':'grid2'}"><span class="slot">${i+1}</span>${f('lo',i,up.up[i])}${isUs?'':oaIn(P.TH.lo[i])}</div>`).join('')}
      ${dbl.map(([k,kl])=>`<div class="grid3"><span class="slot">${k.toUpperCase()}</span>${f(kl,0,up[k][0])}${f(kl,1,up[k][1])}</div>`).join('')}</div>`};
  const usT=home?hn:gn,thT=home?gn:hn,nSub=[...P.US.lo,...P.US.d1lo,...P.US.d2lo,...P.TH.lo,...P.TH.d1lo,...P.TH.d2lo].filter(Boolean).length;
  const secBox=`<details class="card sec2" id="sec2" ${P.open2?'open':''}><summary><b>Zweite Hälfte: Wechsel</b> <span class="small mute">${nSub?nSub+' Wechsel eingetragen':'erst nach Spiel 6'}</span></summary>
    <p class="small mute" style="margin:6px 0 10px">Nur ausfüllen, wenn nach der ersten Hälfte gewechselt wird. Erst setzt Heim, dann Gast. Leer = unverändert. Die Chancen rechnen sofort neu.</p>
    ${home?subBlock(true,'Heim · '+usT)+subBlock(false,'Gast · '+thT):subBlock(false,'Heim · '+thT)+`<div class="row" style="margin-top:12px"><button class="btn pri" data-act="subsug">Wechsel-Vorschlag für uns</button><span class="small mute">${esc(P._smsg||'')}</span></div>`+subBlock(true,'Gast · '+usT)}
    ${nSub?'<div class="row" style="margin-top:8px"><button class="btn" data-act="subclear">Wechsel zurücksetzen</button></div>':''}</details>`;
  const avBox=`<div class="card"><h3>Verfügbar <span class="mute small">${P.avail.length} von max. 8</span></h3><div class="chips">${chips}</div></div>`;
  $('#mPlan').innerHTML=`<div class="plan"><div class="stackc">${avBox}${home?usBox+thBox:thBox+usBox}${secBox}</div><div><div class="big" id="pBig"></div><div class="scroll"><table class="sheet" id="pSheet"></table></div><h3>Regelprüfung</h3><ul class="chk" id="pRules"></ul><p class="small mute">Prognose: Siegchance je Spiel aus dem Average-Unterschied (Best of 5 Legs). Unbekannte Gegner bekommen den Team-Schnitt. Eine Orientierung, kein Ergebnis.</p></div></div>`;
  $('#sec2').addEventListener('toggle',e=>{P.open2=e.target.open;savePlan()});
  renderSheet();savePlan();
}
function renderSheet(){
  const home=isHome(),U=eff(P.US),full=[...U.up,...U.d1,...U.d2].every(Boolean);
  let TH=eff(P.TH,P.thLo),assumed=false;
  if(home&&!thEntered()&&full){const r=themResp(U);if(r){TH=r;assumed=true}}
  const[h,g]=home?[U,TH]:[TH,U],G=games(h,g),nmU=x=>Array.isArray(x)?x.filter(Boolean).map(short).join(' & '):short(x),nmT=x=>{const f=n=>/^\?\d$/.test(n)?'unbekannt':n;return Array.isArray(x)?x.filter(Boolean).map(f).join(' & '):f(x||'')},nmH=home?nmU:nmT,nmG=home?nmT:nmU;
  const rows=G.map(([hh,gg])=>{const us=home?hh:gg,th=home?gg:hh,ok=Array.isArray(us)?us.every(Boolean):!!us;return{hh,gg,ha:home?ua(hh):oa(hh),ga:home?oa(gg):ua(gg),p:ok?pWin(ua(us),oa(th)):null}});
  const ps=rows.map(r=>r.p??.5),d=dist(ps),ex=ps.reduce((a,b)=>a+b,0);
  const win=d.slice(7).reduce((a,b)=>a+b,0),draw=d[6],loss=d.slice(0,6).reduce((a,b)=>a+b,0),mode=d.indexOf(Math.max(...d));
  const sc=home?`${mode}:${12-mode}`:`${12-mode}:${mode}`;
  $('#pBig').innerHTML=`<div><b>${sc}</b><span class="small mute">wahrscheinlichstes Ergebnis (Heim:Gast)</span></div><div><b>${ex.toFixed(1).replace('.',',')}</b><span class="small mute">erwartete Punkte für uns${assumed?' – selbst bei stärkster Gast-Antwort':''}</span></div><div><b style="color:var(--green)">${pct(win)}</b><span class="small mute">Sieg · Remis ${pct(draw)} · Niederl. ${pct(loss)}</span></div>`;
  const lbl=['Einzel 1','Einzel 2','Einzel 3','Einzel 4','Doppel 1','Doppel 2','Einzel 1–2','Einzel 2–3','Einzel 3–4','Einzel 4–1','D1–D2','D2–D1'];
  const cls=(side)=>assumed&&((home&&side==='g')||(!home&&side==='h'))?' assumed':'';
  const tr=(r,i)=>`<tr><td class="${cls('h')}"><div class="nm">${esc(nmH(r.hh)||'–')}</div><div class="av">Ø ${f1(r.ha)}</div></td><td class="mid"><div class="small mute">${i+1} · ${lbl[i]}</div>${r.p==null?'<span class="mute">–</span>':`<div class="pct" style="color:${r.p>=.55?'var(--green)':r.p<=.45?'var(--red)':'inherit'}">${pct(r.p)}</div><div class="bar"><i style="width:${Math.round(r.p*100)}%;${home?'':'margin-left:auto'}"></i></div>`}</td><td class="gast${cls('g')}"><div class="nm">${esc(nmG(r.gg)||'–')}</div><div class="av">Ø ${f1(r.ga)}</div></td></tr>`;
  const[hn,gn]=mTitle(PM);
  $('#pSheet').innerHTML=`<thead><tr><th>Heim · ${esc(hn)}</th><th class="mid">Unsere Chance</th><th class="gast">Gast · ${esc(gn)}</th></tr></thead><tbody>${assumed?'<tr class="sep"><td colspan="3">Gast kursiv = angenommene stärkste Antwort</td></tr>':''}<tr class="sep"><td colspan="3">Oberer Block</td></tr>${rows.slice(0,6).map(tr).join('')}<tr class="sep"><td colspan="3">Unterer Block</td></tr>${rows.slice(6).map((r,i)=>tr(r,i+6)).join('')}</tbody>`;
  const li=R=>R.map(r=>`<li class="${r.l}">${esc(r.t)}</li>`).join(''),ourR=`<li class="hd">Unsere Setzliste · DCBB ${PM.team}</li>`+li(rules()),
    thName=home?gn:hn,thR=`<li class="hd">Gegner · ${esc(thName)}</li>`+(thEntered()?li(rules(eff(P.TH,true),false)):`<li class="info">${home?'Noch keine Gast-Setzliste eingetragen.':'Noch keine Heim-Setzliste eingetragen.'}</li>`);
  $('#pRules').innerHTML=home?ourR+thR:thR+ourR;
  P._txt=`${hn} – ${gn}${PM.datum?' ('+fd(PM.datum)+')':''}\n`+G.map(([a,b],i)=>`${String(i+1).padStart(2)} ${lbl[i]}: ${nmH(a)||'–'} vs ${nmG(b)||'–'}`).join('\n')+`\nPrognose ${sc} · Sieg ${pct(win)} · Remis ${pct(draw)}`;
}
/* Kopieren: Clipboard-API, sonst Fallback über markiertes Textfeld (ältere Android-Browser, http) */
async function copyText(t){
  try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(t);return true}}catch(e){}
  const ta=document.createElement('textarea');ta.value=t;ta.setAttribute('readonly','');ta.style.cssText='position:fixed;top:0;left:0;opacity:0;font-size:16px';
  document.body.appendChild(ta);ta.focus();ta.select();ta.setSelectionRange(0,t.length);let ok=false;try{ok=document.execCommand('copy')}catch(e){}ta.remove();return ok}
$('#mPlan').addEventListener('click',async e=>{const b=e.target.closest('button,[data-act]');if(!b)return;
  if(b.dataset.av!=null){const n=b.dataset.av;P._msg='';if(P.avail.includes(n))P.avail=P.avail.filter(x=>x!==n);else{if(P.avail.length>=8){P._msg='Maximal 8 Spieler.';renderPlan();return}P.avail.push(n)}
    for(const k of['up','lo','d1','d2','d1lo','d2lo'])P.US[k]=P.US[k].map(x=>P.avail.includes(x)?x:'');renderPlan()}
  else if(b.dataset.pool!=null){const n=b.dataset.pool;P.pool=P.pool.includes(n)?P.pool.filter(x=>x!==n):[...P.pool,n];renderPlan()}
  else if(b.dataset.act==='calc'){P._hint='';P._msg='Rechne …';$('#pMsg').textContent=P._msg;b.disabled=true;await new Promise(r=>setTimeout(r,30));P._msg=optimize()||'Vorschlag berechnet.';renderPlan()}
  else if(b.dataset.act==='reset'){P.US=blankL();P.fix={};P._msg='';P._hint='';renderPlan()}
  else if(b.dataset.act==='thclear'){P.TH=blankL();renderPlan()}
  else if(b.dataset.act==='subsug'){P._smsg=suggestSubs();renderPlan()}
  else if(b.dataset.act==='subclear'){for(const X of[P.US,P.TH]){X.lo=E4();X.d1lo=E2();X.d2lo=E2()}P._smsg='';renderPlan()}
  else if(b.dataset.act==='copy'){const ok=await copyText(P._txt);$('#pMsg').textContent=ok?'Kopiert – jetzt z. B. in WhatsApp einfügen.':'Kopieren nicht möglich – bitte „Teilen“ nutzen.'}
  else if(b.dataset.act==='share'){try{await navigator.share({text:P._txt})}catch(x){}}});
$('#mPlan').addEventListener('change',e=>{const t=e.target;
  if(t.dataset.th){if(t.value==='__new'){P._new=t.dataset.th+t.dataset.i;renderPlan();document.querySelector('[data-thnew]')?.focus();return}P._new=null;P.TH[t.dataset.th][+t.dataset.i]=t.value.trim();renderPlan()}
  else if(t.dataset.thnew){const v=t.value.trim();P._new=null;if(v)P.TH[t.dataset.thnew][+t.dataset.i]=v;renderPlan()}
  else if(t.matches('[data-oa]')){const v=t.value.replace(',','.').trim();if(v===''||isNaN(+v))delete P.oa[t.dataset.oa];else P.oa[t.dataset.oa]=+v;renderPlan()}
  else if(t.dataset.g){const k=t.dataset.g,i=+t.dataset.i;P.US[k][i]=t.value;P.fix[k+(k==='up'?'':'_')+i]=!!t.value;renderPlan()}});
$('#mPlan').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset.thnew)e.target.blur()});

/* ---------- Duell-Rechner ---------- */
let PLX=null; // Index aller Spieler aus allen Berichten (wird bei neuen Daten neu gebaut)
function playerIndex(){
  if(PLX)return PLX;const G={};
  for(const r of S.reports)for(const s of['h','g']){
    const team=s=='h'?r.heim:r.gast,ot=s=='h'?r.gast:r.heim,o=s=='h'?'g':'h',dt=r.datum||'';
    const gp=n=>{const X=G[n]??={n,tm:{},e:[],bl:[]};const t=X.tm[team]??={c:new Set(),dt:''};t.c.add(r.id);if(dt>t.dt)t.dt=dt;return X};
    (r.games||[]).forEach((g,i)=>{const me=g[s]||[],th=g[o]||[];if(!me.length)return;const lm=+g['l'+s]||0,lt=+g['l'+o]||0;
      me.forEach(gp);
      if(me.length==1)G[me[0]].e.push({w:lm>lt,lm,lt,a:g['a'+s],oa:g['a'+o],opp:th.join(' & '),dt,mt:team,ot,gi:i,rid:r.id})});
    if(Array.isArray(r.best_seiten)&&r.best_seiten.includes(s))for(const b of(Array.isArray(r.best)?r.best:[])){if(!b||b.seite!==s)continue;
      const sp=Array.isArray(b.spieler)?b.spieler:[];sp.forEach(n=>{const X=G[n];if(X)X.bl.push({art:b.art,wert:+b.wert,anz:+b.anzahl||1,dt,ot,sp,mate:sp.length>1?sp.filter(x=>x!==n).join(' & '):''})})}
  }
  for(const X of Object.values(G)){
    const tl=Object.entries(X.tm).sort((a,b)=>b[1].c.size-a[1].c.size||b[1].dt.localeCompare(a[1].dt));X.team=tl[0]?.[0]||'';
    const av=X.e.map(x=>x.a).filter(x=>x!=null);X.avg=mean(av);X.nA=av.length;X.w=X.e.filter(x=>x.w).length;X.l=X.e.length-X.w;
    X.lf=X.e.reduce((a,x)=>a+x.lm,0);X.la=X.e.reduce((a,x)=>a+x.lt,0);Object.assign(X,bestStats(X.bl));
    X.key=norm(X.n+' '+X.team);
  }
  return PLX=G;
}
const norm=t=>String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/ß/g,'ss');
let DU={a:'',b:''};try{DU={...DU,...JSON.parse(store.get('dcbb-duell')||'{}')}}catch(e){}
const saveDU=()=>store.set('dcbb-duell',JSON.stringify({a:DU.a,b:DU.b}));
function duSearch(q){const t=norm(q).split(/\s+/).filter(Boolean);if(!t.length)return[];
  return Object.values(playerIndex()).filter(X=>t.every(w=>X.key.includes(w))).sort((a,b)=>(norm(a.n).startsWith(t[0])?0:1)-(norm(b.n).startsWith(t[0])?0:1)||a.n.localeCompare(b.n,'de')).slice(0,10)}
function duPick(k){const X=playerIndex()[DU[k]],lbl=k==='a'?'Spieler 1':'Spieler 2';
  if(X)return`<div class="pick"><span class="small mute">${lbl}</span><div class="picked">${logo(X.team,'sm')}<div><b>${esc(X.n)}</b><div class="small mute">${esc(X.team)}</div></div><button class="btn" data-duclear="${k}" aria-label="${lbl} ändern">Ändern</button></div></div>`;
  return`<div class="pick"><label class="small mute" for="du-${k}">${lbl}</label><input id="du-${k}" type="search" data-duq="${k}" placeholder="Name tippen, z. B. „Reck“" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="search"><div class="dures" id="dures-${k}" role="listbox"></div></div>`}
function duResults(k,q){const box=$('#dures-'+k);if(!box)return;const L=duSearch(q);
  box.innerHTML=q.trim()?(L.map(X=>`<button class="dur" data-dusel="${k}" data-n="${esc(X.n)}" role="option">${logo(X.team,'sm')}<span><b>${esc(X.n)}</b> · <span class="mute">${esc(X.team)}</span></span></button>`).join('')||'<p class="small mute" style="margin:6px 0">Kein Spieler gefunden.</p>'):''}
function renderDuell(){
  const A=playerIndex()[DU.a],B=playerIndex()[DU.b];
  let h=`<div class="dupick">${duPick('a')}${duPick('b')}</div>`;
  if(A&&B&&A.n===B.n)h+='<p class="note">Bitte zwei verschiedene Spieler wählen.</p>';
  else if(A&&B){
    const p=A.avg!=null&&B.avg!=null?pWin(A.avg,B.avg):null;
    const warn=[A,B].filter(X=>X.avg!=null&&X.nA<3).map(X=>X.n);
    h+=`<div class="card duel"><div class="duhead"><div>${logo(A.team)}<b>${esc(A.n)}</b><span class="small mute">${esc(A.team)}</span></div><div class="vs">vs</div><div>${logo(B.team)}<b>${esc(B.n)}</b><span class="small mute">${esc(B.team)}</span></div></div>`;
    if(p==null)h+=`<p class="note">Keine Averages vorhanden${A.avg==null&&B.avg==null?'':' für '+esc((A.avg==null?A:B).n)} – keine Prognose möglich.</p>`;
    else h+=`<p class="small mute" style="text-align:center;margin:10px 0 2px">Siegchance im Einzel (Best of 5)</p><div class="dupct"><b style="color:${p>=.55?'var(--green)':p<=.45?'var(--red)':'inherit'}">${pct(p)}</b><b style="color:${p<=.45?'var(--green)':p>=.55?'var(--red)':'inherit'}">${pct(1-p)}</b></div><div class="bar dubar"><i style="width:${Math.round(p*100)}%"></i></div>${warn.length?`<p class="note">Wenig Daten – Prognose unsicher (${warn.map(esc).join(', ')}: weniger als 3 Einzel mit Average).</p>`:''}`;
    const row=(l,a,b)=>`<tr><td class="r">${a}</td><th>${l}</th><td>${b}</td></tr>`;
    const fin=X=>X.bf?`${X.bf.wert} <span class="small mute">(${esc(X.bf.art)})</span>`:'–',sg=X=>X.sg?`${X.sg.wert} Darts`:'–';
    h+=`<div class="scroll"><table class="dutab"><tbody>
      ${row('Ø Einzel',`<b class="num">${f1(A.avg)}</b>`,`<b class="num">${f1(B.avg)}</b>`)}
      ${row('Einzel S–N',`${A.w}–${A.l}`,`${B.w}–${B.l}`)}
      ${row('Legs',`${A.lf}:${A.la}`,`${B.lf}:${B.la}`)}
      ${row('Einzel mit Average',A.nA,B.nA)}
      ${row('180er',dash(A.n180),dash(B.n180))}
      ${row('Bestes Finish',fin(A),fin(B))}
      ${row('Bestes Shortgame',sg(A),sg(B))}
      </tbody></table></div><p class="small mute">Bestleistungen nur aus Spielen, in denen sie erfasst sind. Siegchance wie in der Setzliste: aus dem Average-Unterschied.</p>`;
    const dd=A.e.filter(x=>x.opp===B.n).sort((x,y)=>(x.dt||'').localeCompare(y.dt||''));
    h+=`<h3>Direkte Duelle</h3>`+(dd.length?`<div class="scroll"><table><thead><tr><th>Datum · Teams</th><th class="r">Legs</th><th class="r">Ø ${esc(short(A.n))}</th><th class="r">Ø ${esc(short(B.n))}</th></tr></thead><tbody>${dd.map(x=>`<tr><td class="small">${x.dt?esc(fd(x.dt)):'Datum unbekannt'}<div class="mute">${esc(x.mt)} – ${esc(x.ot)}</div></td><td class="r">${res(x.lm,x.lt)}</td><td class="r">${f1(x.a)}</td><td class="r">${f1(x.oa)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="small mute">Die beiden haben laut Spielberichten noch nicht im Einzel gegeneinander gespielt.</p>')+'</div>';
  }else h+='<p class="small mute">Zwei Spieler auswählen – dann erscheint die Siegchance im Einzel.</p>';
  $('#duOut').innerHTML=h;
}
$('#duOut').addEventListener('input',e=>{const k=e.target.dataset.duq;if(k)duResults(k,e.target.value)});
$('#duOut').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.dusel){DU[b.dataset.dusel]=b.dataset.n;saveDU();renderDuell();const nx=$('[data-duq]');if(nx&&b.dataset.dusel==='a')nx.focus()}
  else if(b.dataset.duclear){const k=b.dataset.duclear;DU[k]='';saveDU();renderDuell();$('#du-'+k)?.focus()}});
document.addEventListener('click',e=>{const a=e.target.closest('[data-duel]');if(!a)return;const n=a.dataset.duel;
  if(DU.a&&!DU.b&&DU.a!==n)DU.b=n;else if(DU.a!==n){DU.a=n;if(DU.b===n)DU.b=''}saveDU()});

/* ---------- Datenstand (Prüfansicht) ---------- */
function checkReport(r){const e=[];
  if(!r.heim||!r.gast)e.push('Heim oder Gast fehlt');
  if((r.games||[]).length!==12)e.push(`${(r.games||[]).length} statt 12 Spiele`);
  (r.games||[]).forEach((g,i)=>{const d=i==4||i==5||i==10||i==11,n=d?2:1;
    if(!(Math.max(g.lh,g.lg)==3&&Math.min(g.lh,g.lg)<3))e.push(`Spiel ${i+1}: Legs ${g.lh}:${g.lg}`);
    for(const s of['h','g'])if(g[s].length&&g[s].length!==n)e.push(`Spiel ${i+1}: ${g[s].length} Namen (${s=='h'?'Heim':'Gast'})`)});
  return e}
function renderDaten(){
  const L=[...S.reports].sort((a,b)=>(a.liga||'').localeCompare(b.liga||'')||a.id.localeCompare(b.id));
  const issues=L.map(r=>[r,checkReport(r)]);const bad=issues.filter(x=>x[1].length);
  let h=`<div class="kpis"><div class="kpi"><b>${S.reports.length}</b><span>Spielberichte</span></div><div class="kpi"><b>${S.matches.length}</b><span>Spiele</span></div><div class="kpi"><b>${L4.reduce((a,l)=>a+(S.kader.teams?.[l]||[]).length,0)}</b><span>Spieler im Kader</span></div><div class="kpi"><b>${esc(S.meta.stand?fd(S.meta.stand):'–')}</b><span>Datenstand</span></div></div>`;
  h+=bad.length?`<p class="note">${bad.length} Bericht${bad.length==1?'':'e'} mit Auffälligkeiten – siehe unten.</p>`:'<p class="small mute">Alle Berichte haben 12 Spiele mit gültigen Legs.</p>';
  h+=`<div class="row" style="margin:8px 0 4px"><button class="btn" id="dExp">Alles als JSON herunterladen</button></div>`;
  h+=`<h3>Spielberichte</h3>`+issues.map(([r,e])=>{const p=r.games.reduce((a,g)=>(g.lh>g.lg?a[0]++:a[1]++,a),[0,0]);
    return`<div class="rep"><div><b>${esc(r.heim)}</b> – <b>${esc(r.gast)}</b> <span class="res">${p[0]}:${p[1]}</span><div class="small mute">${esc(r.liga)}${r.datum?' · '+esc(fd(r.datum)):''} · <code>${esc(r.id)}</code></div>${e.length?`<div class="small" style="color:var(--red)">${esc(e.join(' · '))}</div>`:''}</div></div>`}).join('');
  h+=`<h3>Kader</h3><div class="lu">${L4.map(l=>`<div class="luc"><b>Team ${l}</b><ol>${(S.kader.teams?.[l]||[]).map(n=>`<li>${esc(n)}</li>`).join('')}</ol></div>`).join('')}</div>`;
  const fest=Object.entries(S.kader.fest||{});
  h+=`<h3>Festgespielt</h3>${fest.length?`<ul>${fest.map(([n,t])=>`<li>${esc(n)} → Team ${esc(t)}</li>`).join('')}</ul>`:'<p class="mute">Niemand.</p>'}`;
  $('#dOut').innerHTML=h;
  $('#dExp').addEventListener('click',()=>{const o={_info:`Export DCBB Teamcaptain-App, Stand ${fd(S.meta.stand||todayISO())}`,reports:{},matches:{},config:{kader:S.kader}};
    S.reports.forEach(({id,...r})=>o.reports[id]=r);S.matches.forEach(({id,...m})=>o.matches[id]=m);
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(o,null,1)],{type:'application/json'}));a.download='dcbb_daten_export.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)});
}

/* ---------- Routing ---------- */
function view(){const h=location.hash.slice(1);if(h.startsWith('spiel-')||h.startsWith('m-'))return'spiel';if(h==='gegner')return'mannschaften';if(h==='checkout'||h==='training'||h.startsWith('training-'))return'training';return['spiele','mannschaften','duell','daten'].includes(h)?h:'spiele'}
let lastMatch='';
function render(){const v=view();['spiele','mannschaften','duell','training','spiel','daten'].forEach(x=>$('#v-'+x).hidden=x!==v);
  document.body.classList.toggle('ct-on',v==='training');
  document.querySelectorAll('nav a').forEach(a=>{const on=a.hash==='#'+v||(v==='spiel'&&a.hash==='#spiele');if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  if(v!=='spiel')document.title='DC.BB.NBG';
  /* Training braucht keine Spielberichte – läuft auch ohne Daten */
  if(v==='training'){window.Training&&Training.show(location.hash.slice(1));return}
  window.Training&&Training.hide();
  if(!S.loaded)return;
  C=club();
  if(v==='spiele')renderSpiele();else if(v==='mannschaften')renderMannschaften();else if(v==='daten')renderDaten();else if(v==='duell')renderDuell();
  else{const h=location.hash.slice(1);if(h.startsWith('spiel-'))lastMatch=h.slice(6);renderSpiel(lastMatch)}}
document.querySelector('.sub').addEventListener('click',e=>{const a=e.target.closest('a');if(!a)return;e.preventDefault();document.getElementById(a.hash.slice(1))?.scrollIntoView({behavior:'smooth'})});
addEventListener('hashchange',()=>{const h=location.hash;if(h.startsWith('#m-')){document.getElementById(h.slice(1))?.scrollIntoView({behavior:'smooth'});return}render();scrollTo(0,0)});

/* ---------- Daten laden ---------- */
const FILES=['reports','matches','kader','meta'];
let lastSig='',lastLoad=0;
async function getJSON(f){const r=await fetch(`data/${f}.json?t=${Date.now()}`,{cache:'no-store'});if(!r.ok)throw new Error(f+': HTTP '+r.status);return{data:await r.json(),cached:r.headers.get('X-DCBB-Cache')==='1'}}
async function load(){
  const st=$('#status');
  try{
    const res=await Promise.all(FILES.map(getJSON)),[rep,mat,kad,meta]=res.map(x=>x.data),cached=res.some(x=>x.cached)||!navigator.onLine;
    const sig=JSON.stringify(res.map(x=>x.data));lastLoad=Date.now();
    S.reports=Object.entries(rep).map(([id,r])=>({id,...r}));
    S.matches=Object.entries(mat).map(([id,m])=>({id,...m}));
    S.kader={teams:{A:[],B:[],C:[],D:[],...(kad.teams||{})},fest:kad.fest||{}};S.kaderOk=true;S.meta=meta||{};
    st.textContent=`${S.reports.length} Spielberichte · ${S.matches.length} Spiele · Datenstand ${fd(S.meta.stand)||'–'}${cached?' · offline (letzter gespeicherter Stand)':''}`;
    st.classList.toggle('off',cached);
    const changed=sig!==lastSig;lastSig=sig;S.loaded=true;if(changed)PLX=null;
    const busy=document.activeElement?.matches?.('input,select,textarea');
    if(changed&&!busy&&view()!=='training')render(); // laufende Trainer-Runde nicht stören
  }catch(e){
    st.textContent=S.loaded?'Keine Verbindung – es wird der zuletzt geladene Stand angezeigt.':'Daten konnten nicht geladen werden. Bitte mit Internet einmal öffnen, danach geht es auch offline.';
    st.classList.add('off');
  }
}
$('#reload').addEventListener('click',e=>{e.preventDefault();lastSig='';load()});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&Date.now()-lastLoad>15*60*1000)load()});
/* ---------- Zugangscode ----------
   Einfache Sperre gegen zufällige Besucher – kein echter Schutz (die Daten-Dateien sind öffentlich abrufbar).
   Gespeichert ist nur der SHA-256-Hash des Codes. Code ändern: neuen Hash eintragen (siehe README). */
const CODE_HASH='0f1cce08dc9fd1d32f4f7a766f285bd0e1b998cc2b24fafcee9590a4638f5efb';
async function sha(t){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t));return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
function unlock(){document.body.classList.remove('locked');$('#gate').hidden=true;render();load()}
if(store.get('dcbb-code')===CODE_HASH)unlock();
else{$('#gate').hidden=false;setTimeout(()=>$('#gCode').focus(),50);
  $('#gate').addEventListener('submit',async e=>{e.preventDefault();const v=$('#gCode').value.trim().toLowerCase();
    if(!window.crypto?.subtle){$('#gMsg').textContent='Bitte die App über https öffnen.';return}
    if(await sha(v)===CODE_HASH){store.set('dcbb-code',CODE_HASH);unlock()}else{$('#gMsg').textContent='Code stimmt nicht.';$('#gCode').select()}})}

if('serviceWorker' in navigator&&location.protocol!=='file:')addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));

// Für Tests (Abgleich mit dem Prototyp)
window.DCBB={S,teamData,club,pWin,dist,playerIndex};
})();
