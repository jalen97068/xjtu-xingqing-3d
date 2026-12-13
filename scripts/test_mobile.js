const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true, args: ['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const errs=[]; p.on('pageerror',e=>errs.push('PAGE '+e.message)); p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});
  await p.goto('http://127.0.0.1:8787/', { waitUntil:'load' });
  await p.waitForFunction(()=>window.__explore, null, {timeout:45000});
  await p.waitForTimeout(2500);
  const before = await p.evaluate(()=>({panel:getComputedStyle(document.querySelector('#panel')).display, open:document.querySelector('#panel').classList.contains('open'), btn:!!document.querySelector('#btn-panel')}));
  await p.$eval('#btn-enter-orbit', el=>el.click());
  await p.waitForTimeout(1200);
  await p.$eval('#btn-panel', el=>el.click());
  await p.waitForTimeout(700);
  const after = await p.evaluate(()=>({panel:getComputedStyle(document.querySelector('#panel')).display, open:document.querySelector('#panel').classList.contains('open'), box:document.querySelector('#panel').getBoundingClientRect().toJSON(), items:document.querySelectorAll('.lm-item').length}));
  console.log(JSON.stringify({before, after, errs}, null, 2));
  await p.screenshot({path:'data/mobile.png'});
  await b.close();
})();
