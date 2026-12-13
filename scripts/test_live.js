const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true, args: ['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1440, height: 860 } });
  const errs=[]; p.on('pageerror',e=>errs.push('PAGE '+e.message)); p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});
  await p.goto('https://jalen97068.github.io/xjtu-xingqing-3d/?view=overview', { waitUntil: 'load', timeout: 60000 });
  try { await p.waitForFunction(() => window.__explore, null, { timeout: 45000 }); } catch(e) { errs.push('NO_EXPLORE'); }
  await p.waitForTimeout(3000);
  console.log(JSON.stringify({ url:p.url(), title: await p.title(), mode: await p.evaluate(()=>window.__explore?.mode), stats: await p.evaluate(()=>({b:document.querySelector('#stat-buildings')?.textContent,t:document.querySelector('#stat-trees')?.textContent})), errs }, null, 2));
  await p.screenshot({ path: 'data/live_overview.png' });
  await b.close();
})();
