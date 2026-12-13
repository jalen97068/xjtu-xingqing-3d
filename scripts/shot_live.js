const { chromium } = require('playwright-core');
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true, args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.goto('https://jalen97068.github.io/xjtu-xingqing-3d/?view=overview', { waitUntil: 'networkidle', timeout: 90000 });
  await page.waitForTimeout(9000);
  await page.screenshot({ path: 'data/live_final.png' });
  console.log(JSON.stringify({ errs }, null, 2));
  await browser.close();
})();
