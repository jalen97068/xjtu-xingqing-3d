const { chromium } = require('playwright-core');
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true, args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await page.goto('http://127.0.0.1:8787/?view=overview', { waitUntil: 'networkidle', timeout: 90000 });
  await page.waitForFunction(() => window.__explore && window.__ready, null, { timeout: 60000 });
  await page.waitForTimeout(4000);
  await page.addStyleTag({ content: '#topbar,#minimap-wrap,#hints,.attrib,#info-card,#panel,#time-panel,#help-modal{display:none!important}' });
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'data/shot_clean.png' });
  await browser.close();
})();
