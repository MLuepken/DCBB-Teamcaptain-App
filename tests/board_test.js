/* Board-Test:  node tests/board_test.js
   Jeder Trefferpunkt (auch 2. und 3. Treffer im selben Feld, inneres/äußeres Einfach-Feld) liegt im richtigen Feld. */
global.window=global;const CK=require('../js/checkout.js');window.Checkout=CK;require('../js/board.js');
let bad=0;
for(const f of CK.FIELDS)for(const outer of [false,true])for(const same of [0,1,2]){
  const [x,y]=Board.pos(f.id,{outer,same});if(CK.hit(x,y)!==f.id){bad++;console.log('FEHLER',f.id,{outer,same},'→',CK.hit(x,y))}}
console.log(bad?bad+' Fehler':'Alle Trefferpunkte im richtigen Feld ✓');process.exit(bad?1:0);
