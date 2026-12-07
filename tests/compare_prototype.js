// Abgleich neue App ↔ Prototyp: gleiche Eingaben → gleiche Setzlisten, Prognosen und Regelprüfung.
// Aufruf: node tests/compare_prototype.js <URL neue App> <URL Prototyp (mit Daten-Mock)>
const { chromium } = require('playwright');
const [NEW, PROTO] = process.argv.slice(2);
if (!NEW || !PROTO) { console.error('Aufruf: node tests/compare_prototype.js <neu> <prototyp>'); process.exit(2); }

// Zugangscode für die neue App vorab als eingegeben markieren
const CODE_HASH = '8e1f94bdfdee3bfd79a80be7122ec0f21cbd781665ba318cd909c80f84bc7bf7';
const unlock = p => p.addInitScript(h => localStorage.setItem('dcbb-code', h), CODE_HASH);
const blank = () => ({ up: ['', '', '', ''], lo: ['', '', '', ''], d1: ['', ''], d2: ['', ''], d1lo: ['', ''], d2lo: ['', ''] });

// Szenarien: Plan im localStorage vorbelegen, dann Knöpfe drücken.
function scenarios(opp) {
  const ahl = opp['SV Viktoria Ahlen-Steinbild B'], vik = opp['Viktoria Darters A'], pol = opp['SV Polle A'], meh = opp['SV Mehrenkamp B'];
  const TH = (p) => ({ ...blank(), up: p.slice(0, 4), d1: [p[0], p[4] || p[1]], d2: [p[2], p[5] || p[3]] });
  return [
    { name: 'Heim A gegen Polle – Standard (Maximin)', id: 'mPOLA', plan: null, acts: ['calc'] },
    { name: 'Heim A gegen Polle – Pool ohne Stärksten, ein Spieler fest', id: 'mPOLA',
      plan: { avail: ['Sebastian Reckmann', 'Evgeni Demkin', 'Andre Rosenboom', 'Marco Lüpken', 'Hannes Eilers', 'Phillip Wessels'],
        US: { ...blank(), up: ['', 'Marco Lüpken', '', ''] }, TH: blank(), fix: { up1: true }, oa: {}, pool: pol.slice(1, 7) }, acts: ['calc'] },
    { name: 'Heim A gegen Mehrenkamp – Standard + Gast-Setzliste eingetragen', id: 'mMEHA', plan: null, acts: ['calc'],
      after: { TH: TH(meh) } },
    { name: 'Gast B in Ahlen – Heim-Setzliste bekannt', id: 'mAHLB',
      plan: { avail: null, US: blank(), TH: TH(ahl), fix: {}, oa: { [ahl[0]]: 66 }, pool: null }, acts: ['calc'] },
    { name: 'Gast B in Ahlen – Wechsel-Vorschlag zweite Hälfte', id: 'mAHLB',
      plan: { avail: ['Phillip Wessels', 'Dennis Wilmes', 'Julian Huwig', 'Michael Langen', 'Marco Behrens', 'Stefan Schmitz', 'Louis Stindt'],
        US: blank(), TH: { ...TH(ahl), lo: ['', ahl[5] || '', '', ''], d2lo: [ahl[6] || '', ''] }, fix: {}, oa: {}, pool: null, open2: true }, acts: ['calc', 'subsug'] },
    { name: 'Gast D bei Viktoria – Aushilfe aus C, Festspiel-Prüfung', id: 'mVIKD',
      plan: { avail: ['Christoph Rensen', 'Nina Robben', 'Frank Albers', 'Ingo Dayen', 'Stefan Albers', 'Kerstin Antons'],
        US: blank(), TH: TH(vik), fix: {}, oa: {}, pool: null }, acts: ['calc'] },
  ];
}

async function run(url, sc) {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  await unlock(p);
  await p.goto(url + '#spiele');
  await p.waitForFunction(() => document.querySelector('#status').textContent.includes('Spielberichte'));
  if (sc.plan) await p.evaluate(([id, plan]) => localStorage.setItem('dcbb-p-' + id, JSON.stringify(plan)), [sc.id, sc.plan]);
  else await p.evaluate(id => localStorage.removeItem('dcbb-p-' + id), sc.id);
  await p.reload();
  await p.waitForFunction(() => document.querySelector('#status').textContent.includes('Spielberichte'));
  await p.evaluate(id => { location.hash = '#spiel-' + id; }, sc.id);
  await p.waitForSelector('#pSheet tbody');
  const t0 = Date.now();
  for (const a of sc.acts) {
    await p.evaluate(a => document.querySelector(`[data-act="${a}"]`).click(), a);
    await p.waitForFunction(() => !(document.querySelector('#pMsg')?.textContent || '').includes('Rechne'));
  }
  const ms = Date.now() - t0;
  if (sc.after) { // Gegner-Setzliste nachträglich eintragen (wie per Auswahl)
    await p.evaluate(([id, after]) => { const k = 'dcbb-p-' + id, s = JSON.parse(localStorage.getItem(k)); Object.assign(s, after); localStorage.setItem(k, JSON.stringify(s)); }, [sc.id, sc.after]);
    await p.reload(); await p.evaluate(id => { location.hash = '#spiel-' + id; }, sc.id); await p.waitForSelector('#pSheet tbody');
  }
  const out = await p.evaluate(id => {
    const s = JSON.parse(localStorage.getItem('dcbb-p-' + id));
    return { US: s.US, avail: s.avail, pool: s.pool, big: document.querySelector('#pBig').innerText, sheet: document.querySelector('#pSheet').innerText, rules: document.querySelector('#pRules').innerText };
  }, sc.id);
  await b.close();
  return { ...out, ms };
}

(async () => {
  // Gegnerspieler je Team (nach Spieltagen) aus der neuen App holen
  const b = await chromium.launch(); const p = await b.newPage(); await unlock(p);
  await p.goto(NEW + '#spiele');
  await p.waitForFunction(() => window.DCBB && window.DCBB.S.reports.length > 0);
  const opp = await p.evaluate(() => Object.fromEntries(['SV Viktoria Ahlen-Steinbild B', 'Viktoria Darters A', 'SV Polle A', 'SV Mehrenkamp B'].map(t => {
    const T = DCBB.teamData(t); return [t, Object.values(T.pl).filter(x => x.e.length).sort((a, b) => b.n_m - a.n_m || (b.avg ?? 0) - (a.avg ?? 0)).map(x => x.n)];
  })));
  // Stichprobe Kennzahl: Sebastian Reckmann Ø in DCBB A
  const reck = await p.evaluate(() => DCBB.teamData('DC Board Bros NBG A').pl['Sebastian Reckmann'].avg.toFixed(1));
  await b.close();
  // Hinweis: Die Spezifikation nennt 58,1 – das ist der Stand ohne Bericht A06. Mit A06 sind es 57,7 (Prototyp identisch).
  console.log('Stichprobe Sebastian Reckmann (DCBB A) Ø', reck);
  let fail = false;
  for (const sc of scenarios(opp)) {
    const [a, c] = await Promise.all([run(NEW, sc), run(PROTO, sc)]);
    const same = ['US', 'avail', 'pool', 'big', 'sheet', 'rules'].filter(k => JSON.stringify(a[k]) !== JSON.stringify(c[k]));
    console.log(`${same.length ? 'ABWEICHUNG' : 'gleich    '}  ${sc.name}  (neu ${a.ms} ms, Prototyp ${c.ms} ms)`);
    console.log('            Einzel', a.US.up.join(' | '), '· D1', a.US.d1.join(' & '), '· D2', a.US.d2.join(' & '), a.US.lo.some(Boolean) || a.US.d1lo.some(Boolean) || a.US.d2lo.some(Boolean) ? `· Wechsel ${JSON.stringify([a.US.lo, a.US.d1lo, a.US.d2lo])}` : '');
    console.log('            ' + a.big.replace(/\n/g, ' '));
    if (same.length) { fail = true; for (const k of same) console.log('   ', k, '\n     neu:', JSON.stringify(a[k]), '\n     alt:', JSON.stringify(c[k])); }
  }
  process.exit(fail ? 1 : 0);
})();
