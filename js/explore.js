import * as THREE from 'three';

const KEY2ID = {
  northGate: 'north-gate', library: 'library', mainE: 'main', tengfei: 'tengfei',
  yinshui: 'yinshui', qian: 'qian-statue', nanyang: 'xq-square',
  inv0: 'inventions', inv1: 'inventions', inv2: 'inventions', inv3: 'inventions',
};

const ICON = { 门户: '门', 地标: '塔', 雕塑: '塑', 教学: '学', 园林: '园', 体育: '场', 生活: '食', 文化: '馆', 景观: '景', 广场: '场', 文体: '体', 建筑: '楼' };

const APPROACH = {
  'north-gate': { x: -2, z: -548, yaw: Math.PI },
  'yinshui': { x: -2, z: -466, yaw: 0 },
  'science': { x: -2, z: -380, yaw: 0 },
  'tengfei': { x: -2, z: -286, yaw: Math.PI },
  'east-garden': { x: 48, z: -238, yaw: -1.2 },
  'west-garden': { x: -55, z: -268, yaw: 1.2 },
  'library': { x: -2, z: -38, yaw: 0 },
  'qian-statue': { x: -2, z: 4, yaw: 0 },
  'inventions': { x: -2, z: 100, yaw: 0 },
  'main': { x: -2, z: 248, yaw: 0 },
  'siyuan': { x: -2, z: 420, yaw: 0 },
  'south-gate': { x: -2, z: 466, yaw: Math.PI },
  'east-track': { x: 223, z: 24, yaw: 0 },
  'west-sport': { x: -308, z: 372, yaw: 0 },
  'kangqiao': { x: 182, z: 170, yaw: 0 },
  'wutong': { x: -229, z: 185, yaw: 0 },
  'museum': { x: 72, z: 474, yaw: 0 },
  'xq-square': { x: -308, z: -278, yaw: 0 },
  'wutong-ave': { x: 152, z: -40, yaw: 0 },
  'cherry-ave': { x: 68, z: -330, yaw: Math.PI },
  'south-lawn': { x: -2, z: 360, yaw: 0 },
  'east-gate': { x: 330, z: 82, yaw: -Math.PI / 2 },
};

function pointInPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
    if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / ((zj - zi) || 1e-9) + xi)) inside = !inside;
  }
  return inside;
}

export function initExplore(ctx) {
  const { scene, camera, renderer, canvas, orbit, world, data, landmarkCtl, state, updateSun } = ctx;
  const $ = (id) => document.getElementById(id);
  const PI = Math.PI;
  camera.rotation.order = 'YXZ';

  const player = { x: -2, z: -548, y: 1.7, vy: 0, yaw: PI, pitch: 0, ground: true };
  const keys = new Set();
  let mode = 'orbit';
  let locked = false;
  let selected = null;
  let toastTimer = 0;
  let mapTimer = 0;
  let bobT = 0;
  let tween = null;
  let downX = 0, downY = 0;

  /* ---------- tree spatial grid ---------- */
  const treeGrid = new Map();
  for (const t of data.trees) {
    const k = `${Math.floor(t.p[0] / 24)},${Math.floor(t.p[1] / 24)}`;
    if (!treeGrid.has(k)) treeGrid.set(k, []);
    treeGrid.get(k).push(t);
  }

  /* ---------- highlight ring ---------- */
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.92, 1.0, 72),
    new THREE.MeshBasicMaterial({ color: 0xf0c87a, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -PI / 2;
  ring.visible = false;
  ring.renderOrder = 6;
  scene.add(ring);

  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  function hideIntro() {
    const intro = $('intro');
    intro.classList.add('hide');
    setTimeout(() => { intro.style.display = 'none'; }, 850);
  }

  function requestLock() {
    if (mode === 'orbit') return;
    if (document.pointerLockElement === canvas) return;
    const p = canvas.requestPointerLock?.();
    if (p && p.catch) p.catch(() => toast('点击画面锁定鼠标'));
  }

  function exitLock() {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  /* ---------- mode ---------- */
  function setMode(m, opts = {}) {
    mode = m;
    state.mode = m;
    orbit.enabled = m === 'orbit';
    document.body.classList.toggle('walking', m !== 'orbit');
    $('walk-hints').style.display = m === 'orbit' ? 'none' : 'flex';
    $('orbit-hints').style.display = m === 'orbit' ? 'flex' : 'none';
    for (const b of document.querySelectorAll('#mode-seg button')) b.classList.toggle('active', b.dataset.mode === m);
    if (m === 'orbit') {
      exitLock();
    } else {
      $('panel')?.classList.remove('open');
      camera.rotation.order = 'YXZ';
      if (m === 'walk') {
        camera.position.set(player.x, player.y, player.z);
        camera.rotation.set(player.pitch, player.yaw, 0);
      }
      if (!opts.noLock) setTimeout(requestLock, 40);
    }
  }

  function enterWalk(spawn) {
    if (spawn) {
      player.x = spawn.x; player.z = spawn.z; player.y = 1.7; player.vy = 0; player.ground = true;
      player.yaw = spawn.yaw ?? 0; player.pitch = 0;
    }
    setMode('walk');
    camera.position.set(player.x, player.y, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0);
  }

  function enterFly() {
    setMode('fly');
    camera.position.set(player.x, Math.max(8, camera.position.y), player.z);
  }

  /* ---------- collision ---------- */
  function blockedByBuilding(x, z) {
    for (const c of world.colliders) {
      if (x < c.bb.x0 - 0.7 || x > c.bb.x1 + 0.7 || z < c.bb.z0 - 0.7 || z > c.bb.z1 + 0.7) continue;
      if (pointInPoly(x, z, c.poly)) return c;
      if (pointInPoly(x + 0.55, z, c.poly) || pointInPoly(x - 0.55, z, c.poly) ||
          pointInPoly(x, z + 0.55, c.poly) || pointInPoly(x, z - 0.55, c.poly)) return c;
    }
    return null;
  }
  function blockedByTree(x, z) {
    const cx = Math.floor(x / 24), cz = Math.floor(z / 24);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const arr = treeGrid.get(`${cx + i},${cz + j}`);
      if (!arr) continue;
      for (const t of arr) {
        const dx = x - t.p[0], dz = z - t.p[1];
        if (dx * dx + dz * dz < (0.55 * (t.s || 1) + 0.35) ** 2) return true;
      }
    }
    return false;
  }
  function blockedByWater(x, z) {
    for (const w of data.water) {
      if (w.poly.length < 3) continue;
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const p of w.poly) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
      if (x < x0 || x > x1 || z < z0 || z > z1) continue;
      if (pointInPoly(x, z, w.poly)) return true;
    }
    return false;
  }
  function canStand(x, z) {
    if (Math.abs(x) > 920 || Math.abs(z) > 940) return false;
    if (blockedByBuilding(x, z) || blockedByTree(x, z) || blockedByWater(x, z)) return false;
    return true;
  }

  /* ---------- movement ---------- */
  const fwd = new THREE.Vector3(), right = new THREE.Vector3(), move = new THREE.Vector3(), dir = new THREE.Vector3();
  function update(dt) {
    if (mode === 'orbit') {
      if (tween) {
        tween.t = Math.min(1, tween.t + dt * 1000 / tween.dur);
        const e = 1 - Math.pow(1 - tween.t, 3);
        camera.position.lerpVectors(tween.p0, tween.p1, e);
        orbit.target.lerpVectors(tween.t0, tween.t1, e);
        orbit.update();
        if (tween.t >= 1) { tween = null; orbit.enabled = true; }
      }
      return;
    }

    const run = keys.has('ShiftLeft') || keys.has('ShiftRight');
    if (mode === 'walk') {
      fwd.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
      right.set(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
      move.set(0, 0, 0);
      if (keys.has('KeyW') || keys.has('ArrowUp')) move.add(fwd);
      if (keys.has('KeyS') || keys.has('ArrowDown')) move.sub(fwd);
      if (keys.has('KeyD') || keys.has('ArrowRight')) move.add(right);
      if (keys.has('KeyA') || keys.has('ArrowLeft')) move.sub(right);
      if (move.lengthSq() > 0) {
        move.normalize();
        const sp = run ? 9.2 : 4.6;
        const nx = player.x + move.x * sp * dt;
        const nz = player.z + move.z * sp * dt;
        if (canStand(nx, player.z)) player.x = nx;
        if (canStand(player.x, nz)) player.z = nz;
        bobT += dt * (run ? 13 : 9);
      } else {
        bobT += dt * 2;
      }
      if (keys.has('Space') && player.ground) { player.vy = 6.2; player.ground = false; }
      player.vy -= 19 * dt;
      player.y += player.vy * dt;
      if (player.y <= 1.7) { player.y = 1.7; player.vy = 0; player.ground = true; }
      const bob = player.ground ? Math.sin(bobT) * 0.028 : 0;
      camera.position.set(player.x, player.y + bob, player.z);
      camera.rotation.set(player.pitch, player.yaw, 0);
    } else if (mode === 'fly') {
      camera.getWorldDirection(dir);
      right.crossVectors(dir, camera.up).normalize();
      move.set(0, 0, 0);
      if (keys.has('KeyW')) move.add(dir);
      if (keys.has('KeyS')) move.sub(dir);
      if (keys.has('KeyD')) move.add(right);
      if (keys.has('KeyA')) move.sub(right);
      if (keys.has('KeyE')) move.y += 1;
      if (keys.has('KeyQ')) move.y -= 1;
      if (move.lengthSq() > 0) {
        move.normalize();
        const sp = run ? 48 : 17;
        camera.position.addScaledVector(move, sp * dt);
        camera.position.y = THREE.MathUtils.clamp(camera.position.y, 1.2, 900);
        camera.position.x = THREE.MathUtils.clamp(camera.position.x, -1600, 1600);
        camera.position.z = THREE.MathUtils.clamp(camera.position.z, -1600, 1600);
        player.x = camera.position.x; player.z = camera.position.z;
      }
    }
    // ring pulse
    if (ring.visible) {
      ring.rotation.z += dt * 0.5;
      ring.material.opacity = 0.55 + 0.3 * Math.sin(performance.now() * 0.003);
    }
    // compass
    const ci = document.querySelector('#compass i');
    if (ci) ci.style.transform = `rotate(${-player.yaw}rad)`;
  }

  /* ---------- picking / info ---------- */
  const ray = new THREE.Raycaster();
  function pick(ndc) {
    ray.setFromCamera(ndc, camera);
    const objs = [...landmarkCtl.pickables, ...world.buildingMeshes];
    const hits = ray.intersectObjects(objs, false);
    for (const hit of hits) {
      let building = hit.object.userData.building || null;
      const ranges = hit.object.userData.buildingRanges;
      if (ranges && hit.faceIndex != null) {
        // Batched facades: find the source building by its face range.
        for (const r of ranges) {
          if (hit.faceIndex >= r.start && hit.faceIndex < r.end) { building = r.b; break; }
        }
      }
      if (building || hit.object.userData.landmarkKey) return { object: hit.object, building };
    }
    return null;
  }

  function landmarkById(id) { return data.landmarks.find(l => l.id === id); }

  function highlight(x, z, r) {
    ring.position.set(x, 0.3, z);
    ring.scale.setScalar(Math.max(3, Math.min(42, r)));
    ring.visible = true;
  }

  function showLandmark(l, obj) {
    selected = { type: 'landmark', item: l };
    $('info-cat').textContent = l.cat + ' · LANDMARK';
    $('info-name').textContent = l.name;
    $('info-en').textContent = (l.en || '').toUpperCase();
    $('info-desc').textContent = l.desc || '';
    $('info-meta').innerHTML = `<div><b>${l.pos[0].toFixed(0)}, ${l.pos[1].toFixed(0)}</b>校园坐标 (m)</div>
      <div><b>${l.cat}</b>地标类型</div>`;
    $('info-card').classList.add('show');
    const r = obj ? new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3()).length() / 2 : 8;
    highlight(l.pos[0], l.pos[1], r);
    for (const el of document.querySelectorAll('.lm-item')) el.classList.toggle('active', el.dataset.id === l.id);
    if (locked) exitLock();
  }

  function showBuilding(b) {
    selected = { type: 'building', item: b };
    const name = b.name || '校园建筑';
    $('info-cat').textContent = '建筑档案 · BUILDING';
    $('info-name').textContent = name;
    $('info-en').textContent = b.kind ? b.kind.toUpperCase() : 'CAMPUS BUILDING';
    const fl = b.floors ? `${b.floors} 层` : '—';
    const kindTxt = { dorm: '学生宿舍', oldbrick: '老教学楼', library: '图书馆', tower: '高层科研楼', mainblock: '主楼讲堂', pyramid: '文体活动中心', glassbox: '博物馆', lab: '实验楼', industrial: '后勤用房', wallhouse: '门房 / 围墙' }[b.kind] || '教学科研用房';
    $('info-desc').textContent = `位于兴庆校区，${kindTxt}。建筑高度约 ${b.h.toFixed(1)} 米，占地约 ${Math.round(b.area)} 平方米。轮廓来自 OpenStreetMap 实测数据，立面细部为艺术化还原。`;
    $('info-meta').innerHTML = `<div><b>${b.h.toFixed(1)} m</b>建筑高度</div><div><b>${fl}</b>层数</div><div><b>${Math.round(b.area)} ㎡</b>占地面积</div>`;
    $('info-card').classList.add('show');
    const bb = b.poly.reduce((a, p) => ({ x0: Math.min(a.x0, p[0]), x1: Math.max(a.x1, p[0]), z0: Math.min(a.z0, p[1]), z1: Math.max(a.z1, p[1]) }), { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 });
    highlight((bb.x0 + bb.x1) / 2, (bb.z0 + bb.z1) / 2, Math.max(bb.x1 - bb.x0, bb.z1 - bb.z0) * 0.55);
    for (const el of document.querySelectorAll('.lm-item')) el.classList.remove('active');
    if (locked) exitLock();
  }

  function handlePick(hit) {
    if (!hit) { toast('这里没有可查看的对象'); return; }
    const obj = hit.object;
    if (obj.userData.landmarkKey) {
      const id = KEY2ID[obj.userData.landmarkKey];
      const l = landmarkById(id);
      if (l) { showLandmark(l, landmarkCtl.groups[obj.userData.landmarkKey]); return; }
    }
    if (hit.building) { showBuilding(hit.building); return; }
  }

  /* ---------- camera moves ---------- */
  function flyTo(pos, target, dur = 900) {
    tween = { p0: camera.position.clone(), p1: new THREE.Vector3(...pos), t0: orbit.target.clone(), t1: new THREE.Vector3(...target), t: 0, dur };
    orbit.enabled = false;
  }

  function focusOn(l) {
    setMode('orbit', { noLock: true });
    const t = [l.pos[0], 10, l.pos[1]];
    flyTo([l.pos[0] + 105, 82, l.pos[1] + 135], t);
    highlight(l.pos[0], l.pos[1], 12);
  }

  function focusPoint(x, z) {
    if (mode === 'orbit') {
      flyTo([x + 100, 85, z + 130], [x, 6, z]);
      highlight(x, z, 8);
    } else {
      if (!canStand(x, z)) { toast('该位置在建筑或水面内，无法到达'); return; }
      player.x = x; player.z = z; player.y = 1.7; player.vy = 0;
      camera.position.set(x, 1.7, z);
      toast(`已移动到 ${x.toFixed(0)}, ${z.toFixed(0)}`);
    }
  }

  function teleportTo(l) {
    const a = APPROACH[l.id] || { x: l.pos[0], z: l.pos[1] + 35, yaw: 0 };
    enterWalk(a);
    toast('已传送到 ' + l.name);
  }

  /* ---------- panel ---------- */
  const cats = ['全部', ...Array.from(new Set(data.landmarks.map(l => l.cat)))];
  let cat = '全部';
  let query = '';

  function renderCats() {
    const box = $('cats');
    box.innerHTML = '';
    for (const c of cats) {
      const b = document.createElement('button');
      b.textContent = c;
      b.className = c === cat ? 'active' : '';
      b.onclick = () => { cat = c; renderCats(); renderList(); };
      box.appendChild(b);
    }
  }

  function renderList() {
    const box = $('landmark-list');
    box.innerHTML = '';
    const q = query.trim().toLowerCase();
    const list = data.landmarks.filter(l => (cat === '全部' || l.cat === cat) &&
      (!q || (l.name + ' ' + (l.en || '') + ' ' + (l.desc || '')).toLowerCase().includes(q)));
    if (!list.length) { box.innerHTML = '<div style="padding:20px;color:#71808c;font-size:11px">没有匹配的地标</div>'; return; }
    for (const l of list) {
      const el = document.createElement('div');
      el.className = 'lm-item'; el.dataset.id = l.id;
      el.innerHTML = `<div class="lm-icon">${ICON[l.cat] || '·'}</div><div class="lm-body"><b>${l.name}</b><span>${(l.en || l.cat).toUpperCase()}</span></div>`;
      el.onclick = () => { showLandmark(l, landmarkCtl.groups[objectKey(l.id)]); focusOn(l); };
      box.appendChild(el);
    }
  }

  function objectKey(id) {
    for (const [k, v] of Object.entries(KEY2ID)) if (v === id) return k;
    return null;
  }

  $('search').addEventListener('input', e => { query = e.target.value; renderList(); });
  $('panel-close').onclick = () => $('panel').classList.remove('open');
  $('btn-panel').onclick = () => $('panel').classList.toggle('open');

  /* ---------- info card ---------- */
  $('info-close').onclick = () => { $('info-card').classList.remove('show'); ring.visible = false; };
  $('btn-goto').onclick = () => { if (selected?.type === 'landmark') teleportTo(selected.item); else if (selected?.type === 'building') { const b = selected.item; const bb = b.poly.reduce((a, p) => ({ z1: Math.max(a.z1, p[1]) }), { z1: -1e9 }); const l = { id: '__b', name: b.name || '建筑', pos: [b.poly[0][0], bb.z1] }; teleportTo(l); } };
  $('btn-focus').onclick = () => { if (selected?.type === 'landmark') focusOn(selected.item); else if (selected?.type === 'building') { const b = selected.item; const bb = b.poly.reduce((a, p) => ({ x0: Math.min(a.x0, p[0]), x1: Math.max(a.x1, p[0]), z0: Math.min(a.z0, p[1]), z1: Math.max(a.z1, p[1]) }), { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }); focusPoint((bb.x0 + bb.x1) / 2, (bb.z0 + bb.z1) / 2); } };

  /* ---------- mode buttons / intro ---------- */
  for (const b of document.querySelectorAll('#mode-seg button')) {
    b.onclick = () => {
      if (b.dataset.mode === 'orbit') setMode('orbit');
      else if (b.dataset.mode === 'walk') enterWalk();
      else enterFly();
    };
  }
  $('btn-enter-walk').onclick = () => { hideIntro(); enterWalk({ x: -2, z: -548, yaw: PI }); toast('WASD 行走 · 鼠标转头 · Shift 加速'); };
  $('btn-enter-orbit').onclick = () => { hideIntro(); setMode('orbit'); flyTo([470, 640, 790], [0, 10, 20], 1100); };

  /* ---------- pointer lock ---------- */
  document.addEventListener('pointerlockchange', () => {
    locked = document.pointerLockElement === canvas;
    canvas.classList.toggle('pointerlocked', locked);
    if (!locked && mode !== 'orbit') toast('鼠标已释放 · 点击画面继续');
  });
  document.addEventListener('mousemove', e => {
    if (!locked) return;
    player.yaw -= e.movementX * 0.0022;
    player.pitch -= e.movementY * 0.0022;
    player.pitch = THREE.MathUtils.clamp(player.pitch, -1.45, 1.45);
    camera.rotation.set(player.pitch, player.yaw, 0);
  });
  canvas.addEventListener('click', () => { if (mode !== 'orbit' && !locked) requestLock(); });

  /* ---------- canvas picking ---------- */
  canvas.addEventListener('pointerdown', e => { downX = e.clientX; downY = e.clientY; });
  canvas.addEventListener('pointerup', e => {
    if (mode !== 'orbit') return;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5) return;
    const ndc = new THREE.Vector2((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    handlePick(pick(ndc));
  });

  /* ---------- keyboard ---------- */
  window.addEventListener('keydown', e => {
    if (e.target && /input|textarea/i.test(e.target.tagName)) return;
    keys.add(e.code);
    if (e.code === 'Space') e.preventDefault();
    if (e.code === 'KeyF') { if (mode === 'walk') enterFly(); else if (mode === 'fly') enterWalk(); }
    if (e.code === 'KeyM') $('minimap-wrap').classList.toggle('hide');
    if (e.code === 'KeyT') $('time-panel').classList.toggle('show');
    if (e.code === 'KeyH') $('help-modal').classList.toggle('show');
    if (e.code === 'KeyP') $('panel').classList.toggle('open');
    if (e.code === 'KeyR') enterWalk({ x: -2, z: -548, yaw: PI });
    if (e.code === 'Escape') { $('help-modal').classList.remove('show'); $('time-panel').classList.remove('show'); $('info-card').classList.remove('show'); }
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  /* ---------- time panel ---------- */
  $('time-slider').addEventListener('input', e => { state.time = +e.target.value; updateSun(state.time); });
  $('auto-time').addEventListener('change', e => { state.auto = e.target.checked; });
  for (const b of document.querySelectorAll('.tp-presets button')) {
    b.onclick = () => { state.time = +b.dataset.t; $('time-slider').value = state.time; updateSun(state.time); };
  }
  $('btn-time').onclick = () => $('time-panel').classList.toggle('show');
  $('tp-close').onclick = () => $('time-panel').classList.remove('show');
  $('btn-share').onclick = async () => {
    const url = location.origin + location.pathname;
    const payload = { title: '西安交通大学兴庆校区 · 3D 数字沙盘', text: '可漫游的交大兴庆校区 3D 沙盘', url };
    try {
      if (navigator.share) { await navigator.share(payload); return; }
      await navigator.clipboard.writeText(url);
      toast('链接已复制，粘贴到飞书即可分享');
    } catch (e) {
      const ta = document.createElement('textarea'); ta.value = url; document.body.appendChild(ta);
      ta.select(); document.execCommand('copy'); ta.remove();
      toast('链接已复制，粘贴到飞书即可分享');
    }
  };

  /* ---------- help ---------- */
  $('btn-help').onclick = () => $('help-modal').classList.add('show');
  $('help-close').onclick = () => $('help-modal').classList.remove('show');

  /* ---------- minimap ---------- */
  const mm = $('minimap');
  const mctx = mm.getContext('2d');
  const MW = 300, MH = 330;
  mm.width = MW * 2; mm.height = MH * 2;
  mctx.scale(2, 2);
  const B = { x0: -500, x1: 500, z0: -550, z1: 550 };
  const mx = x => (x - B.x0) / (B.x1 - B.x0) * MW;
  const mz = z => (z - B.z0) / (B.z1 - B.z0) * MH;

  function drawMap() {
    mctx.clearRect(0, 0, MW, MH);
    mctx.fillStyle = '#0a1219'; mctx.fillRect(0, 0, MW, MH);
    // campus
    mctx.beginPath();
    data.campus.forEach((p, i) => i ? mctx.lineTo(mx(p[0]), mz(p[1])) : mctx.moveTo(mx(p[0]), mz(p[1])));
    mctx.closePath();
    mctx.fillStyle = '#0d1a22'; mctx.fill();
    mctx.strokeStyle = 'rgba(217,179,108,.55)'; mctx.lineWidth = 1.1; mctx.stroke();
    // green
    mctx.fillStyle = 'rgba(30,58,38,.65)';
    for (const g of data.green) {
      if (g.poly.length < 3) continue;
      mctx.beginPath();
      g.poly.forEach((p, i) => i ? mctx.lineTo(mx(p[0]), mz(p[1])) : mctx.moveTo(mx(p[0]), mz(p[1])));
      mctx.closePath(); mctx.fill();
    }
    // water
    mctx.fillStyle = '#1d4a5c';
    for (const w of data.water) {
      if (w.poly.length < 3) continue;
      mctx.beginPath();
      w.poly.forEach((p, i) => i ? mctx.lineTo(mx(p[0]), mz(p[1])) : mctx.moveTo(mx(p[0]), mz(p[1])));
      mctx.closePath(); mctx.fill();
    }
    // roads
    for (const r of data.roads) {
      if (r.ctx) continue;
      mctx.beginPath();
      r.pts.forEach((p, i) => i ? mctx.lineTo(mx(p[0]), mz(p[1])) : mctx.moveTo(mx(p[0]), mz(p[1])));
      mctx.strokeStyle = r.hw === 'footway' || r.hw === 'path' ? 'rgba(150,150,140,.35)' : 'rgba(176,170,156,.48)';
      mctx.lineWidth = Math.max(0.5, r.w * 0.12);
      mctx.stroke();
    }
    // buildings
    for (const b of data.buildings) {
      if (!b.inside) continue;
      const col = b.kind === 'dorm' || b.kind === 'oldbrick' ? '#74453b' : b.kind === 'wallhouse' ? '#5f5b50' : b.hero ? '#d8c89a' : '#3f4c56';
      mctx.fillStyle = col;
      mctx.beginPath();
      b.poly.forEach((p, i) => i ? mctx.lineTo(mx(p[0]), mz(p[1])) : mctx.moveTo(mx(p[0]), mz(p[1])));
      mctx.closePath(); mctx.fill();
    }
    // landmarks
    for (const l of data.landmarks) {
      mctx.beginPath(); mctx.arc(mx(l.pos[0]), mz(l.pos[1]), 1.8, 0, 7); mctx.fillStyle = '#e8c17c'; mctx.fill();
    }
    // player
    const px = mx(player.x), pz = mz(player.z);
    const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
    mctx.save();
    mctx.translate(px, pz);
    mctx.fillStyle = 'rgba(240,214,164,.14)';
    mctx.beginPath(); mctx.moveTo(0, 0); mctx.arc(0, 0, 22, Math.atan2(fz, fx) - 0.55, Math.atan2(fz, fx) + 0.55); mctx.closePath(); mctx.fill();
    mctx.rotate(Math.atan2(fz, fx));
    mctx.fillStyle = '#f0d6a4';
    mctx.beginPath(); mctx.moveTo(6, 0); mctx.lineTo(-4, 3.6); mctx.lineTo(-2, 0); mctx.lineTo(-4, -3.6); mctx.closePath(); mctx.fill();
    mctx.restore();
    // frame
    mctx.strokeStyle = 'rgba(255,255,255,.06)'; mctx.lineWidth = 1; mctx.strokeRect(0.5, 0.5, MW - 1, MH - 1);
    $('minimap-coord').textContent = `${player.x.toFixed(0)} , ${player.z.toFixed(0)}`;
  }

  mm.addEventListener('click', e => {
    const r = mm.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width * MW;
    const py = (e.clientY - r.top) / r.height * MH;
    const x = B.x0 + px / MW * (B.x1 - B.x0);
    const z = B.z0 + py / MH * (B.z1 - B.z0);
    focusPoint(x, z);
  });

  /* ---------- public ---------- */
  setMode('orbit');
  renderCats();
  renderList();
  drawMap();
  if (window.innerWidth <= 820) $('panel').classList.remove('open');
  if (ctx.onReady) ctx.onReady();

  return {
    update,
    setMode,
    enterWalk,
    enterFly,
    focusOn,
    teleportTo,
    showLandmark,
    drawMap,
    canStand,
    blockedByBuilding,
    blockedByTree,
    blockedByWater,
    get keys() { return [...keys]; },
    get player() { return player; },
    get mode() { return mode; },
  };
}
