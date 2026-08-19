const { JSDOM } = require('jsdom');
const fs = require('fs');
const html = fs.readFileSync('billetes-monedas-chile.html', 'utf8');

(async () => {
  const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true });
  const { window } = dom;
  await new Promise(r => setTimeout(r, 100));
  const doc = window.document;

  function log(label, val){ console.log(label, val); }

  // ---- LEVEL 1 test: build exact target using palette buttons ----
  function getRound(){ return window.round; }
  function clickDenom(value, kind){
    // kind 'coin'|'bill' not required, find by matching fmt text
    const btns = [...doc.querySelectorAll('.money-btn')];
    const target = btns.find(b => b.querySelector('span').textContent === ('$' + value.toLocaleString('es-CL')));
    if(!target) throw new Error('denom button not found: ' + value);
    target.dispatchEvent(new window.Event('click', {bubbles:true}));
  }
  function clickBtn(id){
    doc.getElementById(id).dispatchEvent(new window.Event('click', {bubbles:true}));
  }

  console.log('=== LEVEL 1 ===');
  console.log('level', window.level, 'target', window.round.target);
  // greedily build target using denom values available
  let remaining = window.round.target;
  const denomVals = [5000,2000,1000,500,100,50,10];
  for(const v of denomVals){
    while(remaining >= v){ clickDenom(v); remaining -= v; }
  }
  console.log('tray sum after building', window.round.tray.reduce((a,b)=>a+b,0), 'target', window.round.target);
  clickBtn('btn-check');
  console.log('feedback:', doc.getElementById('feedback').textContent);
  console.log('score after L1R1:', window.score, 'roundsDoneInLevel:', window.roundsDoneInLevel);

  await new Promise(r => setTimeout(r, 1600)); // wait for auto newRound timeout

  console.log('after wait -> level', window.level, 'roundsDoneInLevel', window.roundsDoneInLevel);

  // finish remaining rounds of level1 quickly (need 3 total)
  while(window.level === 1){
    let rem = window.round.target;
    for(const v of denomVals){ while(rem >= v){ clickDenom(v); rem -= v; } }
    clickBtn('btn-check');
    await new Promise(r => setTimeout(r, 1600));
  }
  console.log('=== moved to level', window.level, LevelNameSafe(window) , '===');

  function LevelNameSafe(w){ try { return w.document.getElementById('level-name').textContent; } catch(e){ return '?'; } }

  console.log('=== LEVEL 2 test (overpay -> change flow) ===');
  console.log('price', window.round.price, 'product', window.round.product);
  // pay with a denom bigger than price to force change stage
  const price = window.round.price;
  const biggerDenom = [10,50,100,500,1000,2000,5000].find(v => v > price) || 5000;
  // build payment exceeding price using biggerDenom repeatedly if needed then extra
  let paid = 0;
  while(paid <= price){ clickDenom(biggerDenom); paid += biggerDenom; }
  clickBtn('btn-check'); // should push to change stage since paid>price
  console.log('stage now:', window.round.stage, 'feedback:', doc.getElementById('feedback').textContent);
  if(window.round.stage === 'change'){
    let changeNeeded = paid - price;
    let rem2 = changeNeeded;
    for(const v of denomVals){ while(rem2 >= v){ clickDenom(v); rem2 -= v; } }
    clickBtn('btn-check');
    console.log('final feedback L2:', doc.getElementById('feedback').textContent, 'score', window.score);
  }

  console.log("DONE - no runtime errors thrown"); process.exit(0);
})().catch(e => { console.error('TEST FAILED:', e); process.exit(1); });
