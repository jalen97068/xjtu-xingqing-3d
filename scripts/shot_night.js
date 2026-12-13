const { chromium } = require('playwright-core');
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true, args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await page.goto('http://127.0.0.1:8787/?view=walkgate', { waitUntil: 'networkidle', timeout: 90000 });
  await page.waitForFunction(() => window.__explore, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => document.querySelector('button[data-t="21.5"]').click());
  await page.waitForTimeout(2500);
  console.log(await page.evaluate(() => ({clock: document.getElementById('clock-label').textContent, night: window.__state?.night})));
  await page.screenshot({ path: 'data/shot_night_gate2.png' });
  await browser.close();
})();
