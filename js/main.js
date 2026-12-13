import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildWorld } from './world.js';
import { createSky, createStars, createCloudTexture } from './materials.js';
import { addLandmarks } from './landmarks.js';
import { initExplore } from './explore.js';

const $ = (id) => document.getElementById(id);
const app = $('app');
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
const MAX_DPR = 1.0;
const MIN_DPR = 0.7;
let renderScale = Math.min(window.devicePixelRatio || 1, 0.9);
function applyRenderScale(s) {
  renderScale = Math.max(MIN_DPR, Math.min(MAX_DPR, s));
  renderer.setPixelRatio(renderScale);
}
renderer.setPixelRatio(renderScale);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
// The sun and every caster are static. Re-render the shadow map only when
// the time of day changes, not on every animation frame.
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xd3e0ea, 0.00024);
const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.25, 12000);
camera.position.set(470, 640, 790);
if (window.innerWidth < 820) camera.position.set(780, 1080, 1220);

/* ---------------- sky & lights ---------------- */
const sky = createSky();
scene.add(sky.mesh);
const stars = createStars();
scene.add(stars);
const cloudTex = createCloudTexture();
const clouds = new THREE.Group();
for (let i = 0; i < 14; i++) {
  const m = new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: 0.55, depthWrite: false, fog: false });
  const s = new THREE.Sprite(m);
  const a = Math.random() * Math.PI * 2;
  const r = 1200 + Math.random() * 2200;
  s.position.set(Math.cos(a) * r, 550 + Math.random() * 420, Math.sin(a) * r);
  const sc = 500 + Math.random() * 700;
  s.scale.set(sc, sc * 0.42, 1);
  clouds.add(s);
}
scene.add(clouds);

const hemi = new THREE.HemisphereLight(0xd6e8f7, 0x565244, 1.05);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0cf, 3.0);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -620; sun.shadow.camera.right = 620;
sun.shadow.camera.top = 620; sun.shadow.camera.bottom = -620;
sun.shadow.camera.near = 10; sun.shadow.camera.far = 2600;
sun.shadow.bias = -0.00035;
sun.shadow.normalBias = 0.05;
scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight(0x91b6d8, 0.35);
fill.position.set(-400, 300, -500);
scene.add(fill);
const moon = new THREE.DirectionalLight(0xa9c1ea, 0.0);
moon.position.set(-300, 520, -240);
scene.add(moon);

/* ---------------- world ---------------- */
let world = null;
let data = null;
let landmarkCtl = null;
let explore = null;
const clock = new THREE.Clock();
const C = new THREE.Color();

async function loadAll() {
  setLoad(4, '读取校园测绘数据…');
  data = await (await fetch('./assets/data/campus.json')).json();
  setLoad(10, '装配 Three.js 场景…');
  world = await buildWorld(scene, data, setLoad);
  setLoad(74, '安放校园地标…');
  landmarkCtl = await addLandmarks(scene, data, world);
  updateSun(state.time);
  setLoad(96, '校准日照与天空…');
  await new Promise(r => setTimeout(r, 180));
  setLoad(100, '校园已就绪');
  $('stat-buildings').textContent = data.buildings.filter(b => b.inside).length;
  $('stat-trees').textContent = data.trees.length.toLocaleString();
  $('intro-b').textContent = data.buildings.filter(b => b.inside).length;
  $('intro-t').textContent = data.trees.length.toLocaleString();
  setTimeout(() => $('loading').classList.add('done'), 420);
  setTimeout(() => showIntroIfNeeded(), 900);
  window.__ready = true;
}

function setLoad(p, stage) {
  $('load-bar').style.width = p + '%';
  $('load-pct').textContent = Math.round(p) + '%';
  if (stage) $('load-stage').textContent = stage;
}

/* ---------------- time of day ---------------- */
const state = {
  time: 14.5, auto: false, mode: 'orbit', night: 0, sunElev: 1,
  focus: null, ready: false,
};
let lastShadowAt = -1e9;
let lastAutoSun = 0;
function updateSun(t, forceShadow = true) {
  const ang = (t - 6) / 12 * Math.PI;
  const elev = Math.sin(ang);
  state.sunElev = elev;
  const x = Math.cos(ang) * 1250;
  const y = Math.max(-250, elev * 950);
  const z = 520 + 160 * Math.sin(ang);
  const dir = new THREE.Vector3(x, y, z).normalize();
  sun.position.set(x, y, z);
  sun.target.position.set(0, 0, 0);
  const day = THREE.MathUtils.smoothstep(elev, -0.06, 0.22);
  const horizon = Math.max(0, 1 - Math.abs(elev) / 0.28);
  state.night = 1 - THREE.MathUtils.smoothstep(elev, -0.02, 0.16);

  sky.uniforms.sunDir.value.copy(dir);
  sky.uniforms.night.value = state.night;
  sky.uniforms.sunIntensity.value = THREE.MathUtils.smoothstep(elev, -0.04, 0.15);
  const dayTop = new THREE.Color('#2f6fa8'), dayMid = new THREE.Color('#a9cbe4'), dayBot = new THREE.Color('#dfe8ee');
  const duskTop = new THREE.Color('#3a4d76'), duskMid = new THREE.Color('#e59a68'), duskBot = new THREE.Color('#f7d3a4');
  const nightTop = new THREE.Color('#02050c'), nightMid = new THREE.Color('#08111f'), nightBot = new THREE.Color('#142137');
  const top = dayTop.clone().lerp(duskTop, horizon * 0.85).lerp(nightTop, state.night);
  const mid = dayMid.clone().lerp(duskMid, horizon * 0.9).lerp(nightMid, state.night);
  const bot = dayBot.clone().lerp(duskBot, horizon * 0.8).lerp(nightBot, state.night);
  sky.uniforms.topColor.value.copy(top);
  sky.uniforms.midColor.value.copy(mid);
  sky.uniforms.bottomColor.value.copy(bot);
  sky.uniforms.sunColor.value.copy(new THREE.Color('#ffcf9a').lerp(new THREE.Color('#fff6df'), day));

  sun.intensity = 3.0 * THREE.MathUtils.smoothstep(elev, -0.02, 0.2);
  sun.color.copy(new THREE.Color('#ffb37a').lerp(new THREE.Color('#fff3d8'), day));
  hemi.intensity = 0.42 + 0.64 * day;
  hemi.color.copy(new THREE.Color('#33445f').lerp(new THREE.Color('#cfe4f5'), day));
  fill.intensity = 0.16 + 0.24 * day + 0.14 * state.night;
  moon.intensity = 0.55 * state.night;
  if (landmarkCtl?.gateLight) landmarkCtl.gateLight.intensity = 260 * state.night;
  if (landmarkCtl?.libLight) landmarkCtl.libLight.intensity = 110 * state.night;
  scene.fog.color.copy(bot);
  scene.fog.density = 0.00022 + state.night * 0.00024;
  stars.material.opacity = state.night * 0.9;
  clouds.children.forEach(c => { c.material.opacity = 0.50 * day; });
  const now = performance.now();
  if (forceShadow || now - lastShadowAt > 900) {
    renderer.shadowMap.needsUpdate = true;
    lastShadowAt = now;
  }
  renderer.toneMappingExposure = 1.10 - state.night * 0.30;

  // buildings / lamps
  if (world) {
    for (const m of world.facadeMats) if (m.userData.u) m.userData.u.uNight.value = state.night;
    if (world.lampInfo.material) world.lampInfo.material.emissiveIntensity = state.night * 3.2;
    if (world.env && world.env.jets) world.env.jets.visible = state.night < 0.6;
    for (const u of waterUniforms()) {
      u.uNight.value = state.night;
      u.uSun.value.copy(dir);
      u.uSunColor.value.copy(sun.color);
      u.uSky.value.copy(mid);
      u.fogColor.value.copy(bot);
      u.fogDensity.value = scene.fog.density;
    }
  }
  $('clock-label').textContent = fmtTime(t);
  $('tp-clock').textContent = fmtTime(t);
}
function fmtTime(t) {
  const h = Math.floor(t) % 24, m = Math.floor((t % 1) * 60);
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
}
function waterUniforms() {
  const arr = [];
  if (!world) return arr;
  const w = world.group.getObjectByName('water');
  if (w) arr.push(w.material.uniforms);
  if (world.env && world.env.pool) arr.push(world.env.pool.material.uniforms);
  return arr;
}

/* ---------------- orbit controls ---------------- */
const orbit = new OrbitControls(camera, canvas);
orbit.enableDamping = true;
orbit.dampingFactor = 0.06;
orbit.target.set(0, 10, 0);
orbit.minDistance = 60;
orbit.maxDistance = 2800;
orbit.maxPolarAngle = Math.PI * 0.495;
orbit.zoomSpeed = 0.85;

/* ---------------- render loop ---------------- */
let frames = 0, fpsT = 0, fps = 60;
let lastScaleCheck = 0, lastScaleUp = 0, adaptiveStart = 0, lastTreeMode = '';
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  const now = performance.now();
  if (now - fpsT > 500) {
    fps = Math.round(frames * 1000 / (now - fpsT));
    frames = 0; fpsT = now;
    $('fps').textContent = fps + ' FPS';
  }
  frames++;
  // Adaptive internal resolution: start slightly below native, wait for shader
  // compilation to finish, then step toward a steady ~55-60 FPS.
  if (window.__ready) {
    if (!adaptiveStart) adaptiveStart = now + 4500;
    if (now > adaptiveStart && now - lastScaleCheck > 1600) {
      if (fps < 54 && renderScale > MIN_DPR + 0.001) {
        applyRenderScale(renderScale - 0.05);
        lastScaleCheck = now; lastScaleUp = now;
      } else if (fps > 60 && renderScale < MAX_DPR - 0.001 && now - lastScaleUp > 6000) {
        applyRenderScale(renderScale + 0.05);
        lastScaleCheck = now; lastScaleUp = now;
      } else {
        lastScaleCheck = now;
      }
    }
  }
  if (world && state.mode !== lastTreeMode) {
    lastTreeMode = state.mode;
    world.setTreeMode(state.mode);
    renderer.shadowMap.needsUpdate = true;
  }
  if (state.auto) {
    state.time = (state.time + dt * 0.12) % 24;
    if (now - lastAutoSun > 250) {
      updateSun(state.time, false);
      lastAutoSun = now;
    }
    $('time-slider').value = state.time;
  }
  if (state.mode === 'orbit') orbit.update();
  if (explore) explore.update(dt);
  if (world && state.mode === 'walk') world.updateTreeLOD(camera.position);
  // water
  const t = clock.elapsedTime;
  for (const u of waterUniforms()) u.uTime.value = t;
  if (world?.env?.jets) {
    world.env.jets.children.forEach((j, i) => {
      const s = 0.8 + 0.25 * Math.sin(t * 3.2 + i * 1.7);
      j.scale.y = s;
      j.material.opacity = 0.24 + 0.12 * Math.sin(t * 2.1 + i);
    });
  }
  // tree wind
  if (world) {
    world.group.traverse(o => { if (o.material?.userData?.uTime) o.material.userData.uTime.value = t; });
  }
  sky.mesh.position.copy(camera.position);
  stars.position.copy(camera.position);
  renderer.render(scene, camera);
}

/* ---------------- resize ---------------- */
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(renderScale);
});

/* ---------------- boot ---------------- */
loadAll().then(() => {
  explore = initExplore({ scene, camera, renderer, canvas, orbit, world, data, landmarkCtl, state, updateSun });
  window.__explore = explore; window.__camera = camera; window.__state = state; window.__renderer = renderer;
  updateSun(state.time);
  animate();
  handleViewParam();
}).catch((e) => {
  console.error(e);
  const webgl = /WebGL|context/i.test(e.message || '');
  setLoad(100, webgl ? '当前浏览器没有可用的 WebGL。请用 Chrome / Edge 打开，或在飞书中选择“用系统浏览器打开”。' : '加载失败：' + (e.stack || e.message));
  document.getElementById('load-stage').style.whiteSpace = 'pre-wrap';
  document.getElementById('load-stage').style.maxHeight = '220px';
  document.getElementById('load-stage').style.overflow = 'auto';
});

function showIntroIfNeeded() {
  if (new URLSearchParams(location.search).get('view')) { $('intro').classList.add('hide'); $('loading').classList.add('done'); }
  else { $('intro').classList.remove('hide'); state.mode = 'orbit'; }
}

function handleViewParam() {
  const v = new URLSearchParams(location.search).get('view');
  if (!v) return;
  $('intro').classList.add('hide');
  $('intro').style.display = 'none';
  $('loading').classList.add('done');
  $('loading').style.display = 'none';
  if (new URLSearchParams(location.search).get('ui') === '0') document.body.classList.add('clean');
  if (v === 'walkgate' && explore) {
    explore.enterWalk({ x: -2, z: -548, yaw: Math.PI });
    return;
  }
  if (v === 'overview' && window.innerWidth < 820) {
    camera.position.set(780, 1080, 1220);
    explore?.focusPoint?.(0, 20);
    return;
  }
  const views = {
    overview: { pos: [340, 480, 590], target: [0, 25, 20] },
    aerial: { pos: [20, 1500, 640], target: [0, 0, -10] },
    gate: { pos: [-2, 2.8, -558], target: [-2, 6.4, -512] },
    axis: { pos: [-2, 24, -400], target: [-2, 14, 80] },
    library: { pos: [-2, 24, 52], target: [-2, 24, -80] },
    tower: { pos: [-2, 12, -198], target: [-2, 18, -246] },
    main: { pos: [-2, 34, 330], target: [-2, 50, 170] },
    south: { pos: [-2, 18, 560], target: [-2, 20, 380] },
  };
  const vv = views[v];
  if (!vv) return;
  camera.position.set(...vv.pos);
  orbit.target.set(...vv.target);
  orbit.update();
}

window.__app = { state, camera, orbit, scene, renderer, updateSun };
window.__perf = { getScale: () => renderScale, getFps: () => fps };
