const { chromium } = require('playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-gpu-sandbox'],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()); });

  const log = {};
  const click = sel => page.$eval(sel, el => el.click());
  try {
    await page.goto('http://127.0.0.1:8787/', { waitUntil: 'load' });
    await page.waitForFunction(() => window.__explore, null, { timeout: 45000 });
    await page.waitForTimeout(2500);

    log.errors0 = errors.slice();
    log.mode0 = await page.evaluate(() => window.__explore.mode);
    log.stats = await page.evaluate(() => ({
      buildings: document.querySelector('#stat-buildings').textContent,
      trees: document.querySelector('#stat-trees').textContent,
      landmarks: document.querySelectorAll('#landmark-list .lm-item').length,
    }));

    await click('#btn-enter-walk');
    await page.waitForTimeout(800);
    log.mode1 = await page.evaluate(() => window.__explore.mode);
    log.locked1 = await page.evaluate(() => !!document.pointerLockElement);
    log.pos1 = await page.evaluate(() => ({ x: window.__explore.player.x, z: window.__explore.player.z, cam: window.__camera.position.toArray() }));
    log.path = await page.evaluate(() => {
      const out = [];
      for (let z = -548; z <= -538; z += 0.5) {
        const b = window.__explore.blockedByBuilding(-2, z);
        const t = window.__explore.blockedByTree(-2, z);
        out.push({ z, ok: window.__explore.canStand(-2, z), b: b ? b.name : null, tree: t });
      }
      return out;
    });

    await page.keyboard.down('KeyW');
    await page.waitForTimeout(350);
    log.keysDown = await page.evaluate(() => window.__explore.keys);
    log.posMid = await page.evaluate(() => {
      for (let i = 0; i < 90; i++) window.__explore.update(1 / 60);
      return { x: window.__explore.player.x, z: window.__explore.player.z };
    });
    await page.waitForTimeout(500);
    await page.keyboard.up('KeyW');
    await page.waitForTimeout(300);
    log.pos2 = await page.evaluate(() => ({ x: window.__explore.player.x, z: window.__explore.player.z, cam: window.__camera.position.toArray() }));
    await page.screenshot({ path: 'data/e2e_walk.png' });

    await page.evaluate(() => document.exitPointerLock());
    await page.waitForTimeout(400);
    log.locked2 = await page.evaluate(() => !!document.pointerLockElement);
    await click('#btn-panel');
    await page.waitForTimeout(500);
    log.panelClass = await page.evaluate(() => document.querySelector('#panel').className);
    log.firstLandmark = await page.textContent('#landmark-list .lm-item');
    await click('#landmark-list .lm-item');
    await page.waitForTimeout(600);
    log.infoVisible = await page.evaluate(() => document.querySelector('#info-card').classList.contains('show'));
    log.infoName = await page.textContent('#info-name');
    await click('#btn-goto');
    await page.waitForTimeout(1000);
    log.pos3 = await page.evaluate(() => ({ mode: window.__explore.mode, x: window.__explore.player.x, z: window.__explore.player.z }));

    await page.evaluate(() => document.exitPointerLock());
    await page.waitForTimeout(300);
    const mm = await page.locator('#minimap').boundingBox();
    if (mm) {
      await page.$eval('#minimap', (el, p) => {
        const r = el.getBoundingClientRect();
        el.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + p.x, clientY: r.top + p.y }));
      }, { x: mm.width * 0.5, y: mm.height * 0.52 });
      await page.waitForTimeout(900);
    }
    log.pos4 = await page.evaluate(() => ({ x: window.__explore.player.x, z: window.__explore.player.z }));

    await click('#btn-time');
    await page.waitForTimeout(300);
    log.timePanel = await page.evaluate(() => document.querySelector('#time-panel').classList.contains('show'));
    await page.locator('#time-slider').evaluate(el => { el.value = '21'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.waitForTimeout(800);
    log.clock = await page.textContent('#clock-label');
    log.night = await page.evaluate(() => window.__state.night);
    await page.screenshot({ path: 'data/e2e_night.png' });

    await page.keyboard.press('KeyF');
    await page.waitForTimeout(600);
    log.modeFly = await page.evaluate(() => window.__explore.mode);
    const y0 = await page.evaluate(() => window.__camera.position.y);
    await page.keyboard.down('KeyE');
    await page.waitForTimeout(900);
    await page.keyboard.up('KeyE');
    log.flyY = { before: y0, after: await page.evaluate(() => window.__camera.position.y) };

    await page.keyboard.press('KeyH');
    await page.waitForTimeout(400);
    log.helpVisible = await page.evaluate(() => document.querySelector('#help-modal').classList.contains('show'));
    await page.screenshot({ path: 'data/e2e_fly.png' });
  } catch (e) {
    log.fatal = e.message;
  }
  log.errors = errors.slice();
  console.log(JSON.stringify(log, null, 2));
  await browser.close();
})();
