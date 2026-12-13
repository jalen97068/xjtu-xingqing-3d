import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { textTexture } from './materials.js';

const loader = new GLTFLoader();

const MODELS = {
  gate: './assets/models/north_gate.glb',
  library: './assets/models/library.glb',
  mainE: './assets/models/main_e.glb',
  tengfei: './assets/models/tengfei.glb',
  yinshui: './assets/models/yinshui.glb',
  qian: './assets/models/qian_statue.glb',
  nanyang: './assets/models/nanyang_gate.glb',
  inv0: './assets/models/invention_print.glb',
  inv1: './assets/models/invention_paper.glb',
  inv2: './assets/models/invention_compass.glb',
  inv3: './assets/models/invention_powder.glb',
};

function makeText(text, { w = 10, h = 2.5, font, color = '#1b1b1b', bg = null, spacing = 0, halo = null } = {}) {
  const tex = textTexture(text, {
    width: 1024, height: 256,
    font: font || '600 150px "KaiTi","STKaiti","Songti SC",serif',
    color, bg, letterSpacing: spacing, halo,
  });
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.renderOrder = 4;
  return mesh;
}

function loadModel(key) {
  return loader.loadAsync(MODELS[key]).then(g => g.scene).catch(e => {
    console.warn('model missing:', key, e.message);
    return null;
  });
}

function proxyBox(size, pos = [0, 0, 0], name = '') {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(size[0], size[1], size[2]),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  m.position.set(...pos);
  m.name = name;
  return m;
}

export async function addLandmarks(scene, data, world) {
  const root = new THREE.Group(); root.name = 'landmarks';
  scene.add(root);
  const pickables = [];
  const groups = {};

  const [gate, library, mainE, tengfei, yinshui, qian, nanyang, inv0, inv1, inv2, inv3] =
    await Promise.all(['gate', 'library', 'mainE', 'tengfei', 'yinshui', 'qian', 'nanyang', 'inv0', 'inv1', 'inv2', 'inv3'].map(loadModel));

  const add = (key, obj, pos, rotY = 0, scale = 1, fallbackSize = null, fallbackOffset = [0, 0, 0]) => {
    const g = new THREE.Group();
    g.name = key;
    g.position.set(pos[0], 0, pos[1]);
    g.rotation.y = rotY;
    g.scale.setScalar(scale);
    if (obj) {
      obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = true; } });
      g.add(obj);
    } else if (fallbackSize) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(fallbackSize[0], fallbackSize[1], fallbackSize[2]),
        new THREE.MeshStandardMaterial({ color: 0xc9bda6, roughness: 0.9 })
      );
      box.position.set(...fallbackOffset);
      box.castShadow = true; box.receiveShadow = true;
      g.add(box);
    }
    root.add(g);
    groups[key] = g;
    return g;
  };

  // 北门：面向北（-Z），模型正面为 +Z，因此旋转 π
  const gatePos = [-3.6, -513.5];
  const gg = add('northGate', gate, gatePos, Math.PI, 1, [56, 13, 8], [0, 6.5, 0]);
  const gateLight = new THREE.PointLight(0xffd7a2, 0, 95, 2);
  gateLight.position.set(0, 6.4, 7.0);
  gg.add(gateLight);
  const t1 = makeText('交通大学', { w: 8.2, h: 1.5, font: '600 150px "KaiTi","STKaiti","Songti SC",serif', color: '#171717' });
  t1.position.set(-6.8, 7.24, 2.06);
  t1.rotation.z = -0.076;
  gg.add(t1);
  const t2 = makeText('JIAOTONG UNIVERSITY', { w: 9.6, h: 1.0, font: '700 70px Arial,sans-serif', color: '#171717', spacing: 4 });
  t2.position.set(6.9, 8.36, 2.06);
  t2.rotation.z = 0.245;
  gg.add(t2);

  // 图书馆：正面朝南（+Z）
  const libPos = [-2.1, -99.45];
  const lib = add('library', library, libPos, 0, 1, [96, 50, 88], [0, 25, 0]);
  const libLight = new THREE.PointLight(0xffe2b8, 0, 120, 2);
  libLight.position.set(0, 16, 55);
  lib.add(libLight);
  const lt = makeText('钱学森图书馆', { w: 16, h: 2.2, font: '600 130px "KaiTi","STKaiti","Songti SC",serif', color: '#2a2620', halo: 'rgba(247,242,228,.92)' });
  lt.position.set(0, 10.9, 39.2);
  lib.add(lt);

  // 主楼E：正面朝北（-Z），旋转 π
  add('mainE', mainE, [-3.5, 164.65], Math.PI, 1, [60, 107, 40], [0, 53.7, 0]);

  // 腾飞塔
  add('tengfei', tengfei, [-2.2, -245.85], 0, 1, [8, 34, 8], [0, 17, 0]);

  // 饮水思源碑（面朝北门）
  add('yinshui', yinshui, [-3.6, -483.5], Math.PI, 1, [4, 5, 4], [0, 2.5, 0]);

  // 钱学森像（面朝南，图书馆南门外）
  add('qian', qian, [-2.1, -25.5], 0, 1, [2, 3, 2], [0, 1.5, 0]);

  // 西迁广场南洋公学纪念校门
  add('nanyang', nanyang, [-308, -326], Math.PI * 0.5, 1, [12, 9, 3], [0, 4.5, 0]);

  // 四大发明广场四角
  const plaza = [-2.1, 39];
  const invPositions = [
    [plaza[0] - 38, plaza[1] - 46, 'inv0'],
    [plaza[0] + 38, plaza[1] - 46, 'inv1'],
    [plaza[0] + 38, plaza[1] + 46, 'inv2'],
    [plaza[0] - 38, plaza[1] + 46, 'inv3'],
  ];
  const invObjs = { inv0, inv1, inv2, inv3 };
  for (const [x, z, key] of invPositions) {
    add(key, invObjs[key], [x, z], Math.PI * 0.5, 2.0, [7, 5, 7], [0, 2.5, 0]);
  }

  // pick proxies for landmarks
  for (const key of Object.keys(groups)) {
    const g = groups[key];
    const box = new THREE.Box3().setFromObject(g);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const proxy = proxyBox([Math.max(4, size.x * 0.85), Math.max(4, size.y * 0.9), Math.max(4, size.z * 0.85)], [center.x, center.y, center.z], key);
    proxy.userData.landmarkKey = key;
    root.add(proxy);
    pickables.push(proxy);
  }

  return { root, groups, pickables, gateLight, libLight };
}
