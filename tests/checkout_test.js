/* Selbsttest Checkout-Logik:  node tests/checkout_test.js  */
const C=require('../js/checkout.js');
let fail=0;const ok=(c,m)=>{if(!c){fail++;console.log('FEHLER:',m)}};

/* 1) Finish möglich / unmöglich für 2–170 – unabhängig nachgerechnet (Brute Force) */
const vals=[];for(let n=1;n<=20;n++)vals.push(n,2*n,3*n);vals.push(25,50);
const dbl=[];for(let n=1;n<=20;n++)dbl.push(2*n);dbl.push(50);
const bf=n=>dbl.some(d=>d===n)||vals.some(a=>dbl.includes(n-a))||vals.some(a=>vals.some(b=>dbl.includes(n-a-b)));
const bog=[];
for(let n=2;n<=170;n++){ok(C.canFinish(n)===bf(n),'Finish '+n);if(C.isBogey(n))bog.push(n);
  if(!C.isBogey(n))ok(C.routes(n).length>0&&C.recommended(n).length>0,'Weg für '+n)}
ok(bog.join()==='159,162,163,165,166,168,169','Bogeys '+bog.join());
ok(!C.canFinish(171)&&!C.canFinish(180)&&!C.canFinish(1),'über 170 / 1');

/* 2) Abnahmefälle müssen „Richtig“ sein */
const ID={Bull:'D25','25':'S25'};const ids=s=>s.split(' ').map(x=>ID[x]||(/^\d+$/.test(x)?'S'+x:x));
const cases={170:'T20 T20 Bull',167:'T20 T19 Bull',164:'T20 T18 Bull',161:'T20 T17 Bull',160:'T20 T20 D20',100:'T20 D20',60:'20 D20',41:'9 D16'};
for(const [n,p] of Object.entries(cases)){const e=C.evaluate(+n,ids(p),false);ok(e.state==='fertig'&&e.result==='richtig',`${n}: ${p} → ${e.result}`)}
/* Start auf 25/Bull ist grundsätzlich in Ordnung */
for(const [n,p] of Object.entries({132:'Bull Bull D16',92:'25 T17 D8',107:'25 Bull D16',134:'Bull T20 D12'})){const e=C.evaluate(+n,ids(p),false);ok(e.result==='richtig',`Bull-Start ${n}: ${p} → ${e.result}`)}
ok(C.evaluate(132,ids('T20 T16 D12'),false).result==='richtig','132 T20 T16 D12');
/* Sicherheit nach Single-Fehlwurf (Marco): 90 über T20, 88 über T20 oder T18 */
const rate=(n,p)=>C.evaluate(n,ids(p),false).result;
ok(rate(90,'T20 D15')==='richtig'&&rate(90,'T18 D18')==='schwach','90: T20 D15 richtig, T18 D18 schwach');
ok(rate(88,'T20 D14')==='richtig'&&rate(88,'T18 D17')==='richtig'&&rate(88,'T16 D20')==='schwach','88: T20 D14 / T18 D17 richtig, T16 D20 schwach');
ok(C.recommended(90)[0].ids.join()==='T20,D15'&&C.recommended(88)[0].ids.join()==='T20,D14','Empfehlung 90/88');
for(const n of bog){ok(C.evaluate(n,[],true).result==='richtig','Bogey-Knopf '+n);ok(C.evaluate(n,ids('T20 T20 T20'),false).result==='falsch','Bogey geworfen '+n)}
ok(C.evaluate(100,[],true).result==='falsch','Bogey-Knopf bei 100');

/* 3) Auswertung: überworfen, Rest 1, ohne Doppel, 3 Darts ohne Finish, offen */
ok(C.evaluate(60,ids('T20'),false).reason==='kein-doppel','60 T20');
ok(C.evaluate(41,ids('T20'),false).reason==='ueberworfen','41 T20');
ok(C.evaluate(41,ids('D20'),false).reason==='rest1','41 D20');
ok(C.evaluate(41,ids('9'),false).state==='offen','41 9 offen');
ok(C.evaluate(121,ids('1 1 1'),false).reason==='kein-finish','121 drei Einzel');
ok(C.evaluate(100,ids('20 T20 D10'),false).result==='schwach','100 mit drei Darts = schwach');
ok(C.evaluate(50,ids('Bull'),false).result==='richtig','50 Bull');

/* 4) Board-Treffer: Mittelpunkt jedes Feldes trifft genau dieses Feld */
for(const f of C.FIELDS){const [x,y]=C.center(f.id);ok(C.hit(x,y)===f.id,'Treffer '+f.id+' → '+C.hit(x,y))}
ok(C.hit(0,-(C.RING.dblOut+5))===null,'außerhalb');
ok(C.hit(0,-120)==='T20'&&C.hit(120,0)==='T6'&&C.hit(0,120)==='T3'&&C.hit(-120,0)==='T11','Himmelsrichtungen');

console.log(fail?`${fail} Fehler`:'Alle Checkout-Tests bestanden ✓');process.exit(fail?1:0);
