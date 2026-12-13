import * as THREE from 'three';

/* ------------------------------------------------------------------ */
/*  procedural textures                                               */
/* ------------------------------------------------------------------ */
function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
function finish(c, { repeat = [1, 1], srgb = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = aniso;
  return t;
}
function noise(ctx, w, h, amount, alpha, size = 1.4) {
  for (let i = 0; i < amount; i++) {
    const v = Math.random();
    ctx.fillStyle = `rgba(${v > .5 ? 255 : 0},${v > .5 ? 255 : 0},${v > .5 ? 255 : 0},${alpha * Math.random()})`;
    ctx.fillRect(Math.random() * w, Math.random() * h, size * (0.4 + Math.random()), size * (0.4 + Math.random()));
  }
}

export function asphaltTexture() {
  const [c, x] = makeCanvas(512, 512);
  x.fillStyle = '#3b3e40'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const g = 40 + Math.random() * 55;
    x.fillStyle = `rgba(${g},${g},${g + 2},${0.25 + Math.random() * 0.5})`;
    x.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
  x.strokeStyle = 'rgba(20,20,20,.25)'; x.lineWidth = 1;
  for (let i = 0; i < 14; i++) {
    x.beginPath();
    let px = Math.random() * 512, py = Math.random() * 512;
    x.moveTo(px, py);
    for (let j = 0; j < 5; j++) { px += (Math.random() - .5) * 70; py += (Math.random() - .5) * 70; x.lineTo(px, py); }
    x.stroke();
  }
  return finish(c, { repeat: [1, 1] });
}

export function grassTexture() {
  const [c, x] = makeCanvas(512, 512);
  x.fillStyle = '#5c7844'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16000; i++) {
    const h = 72 + Math.random() * 30;
    x.strokeStyle = `hsla(${h},${30 + Math.random() * 28}%,${25 + Math.random() * 22}%,${0.25 + Math.random() * 0.55})`;
    x.lineWidth = 0.8 + Math.random();
    const px = Math.random() * 512, py = Math.random() * 512;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + (Math.random() - .5) * 3, py - 2 - Math.random() * 4); x.stroke();
  }
  return finish(c, { repeat: [1, 1] });
}

export function pavingTexture() {
  const [c, x] = makeCanvas(512, 512);
  x.fillStyle = '#b7b1a3'; x.fillRect(0, 0, 512, 512);
  const s = 64;
  for (let gy = 0; gy < 8; gy++) for (let gx = 0; gx < 8; gx++) {
    const v = 172 + Math.random() * 26;
    x.fillStyle = `rgb(${v},${v - 4},${v - 14})`;
    x.fillRect(gx * s + 1, gy * s + 1, s - 2, s - 2);
  }
  x.strokeStyle = 'rgba(90,86,78,.35)'; x.lineWidth = 1.4;
  for (let i = 0; i <= 8; i++) {
    x.beginPath(); x.moveTo(i * s, 0); x.lineTo(i * s, 512); x.stroke();
    x.beginPath(); x.moveTo(0, i * s); x.lineTo(512, i * s); x.stroke();
  }
  noise(x, 512, 512, 5000, .12);
  return finish(c, { repeat: [1, 1] });
}

export function roofTexture() {
  const [c, x] = makeCanvas(256, 256);
  x.fillStyle = '#918c82'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6000; i++) {
    const g = 110 + Math.random() * 60;
    x.fillStyle = `rgba(${g},${g - 2},${g - 8},${0.25 + Math.random() * .5})`;
    x.fillRect(Math.random() * 256, Math.random() * 256, 1.6, 1.6);
  }
  for (let i = 0; i < 9; i++) {
    const g = x.createRadialGradient(Math.random() * 256, Math.random() * 256, 2, Math.random() * 256, Math.random() * 256, 30 + Math.random() * 50);
    g.addColorStop(0, 'rgba(40,40,38,.13)'); g.addColorStop(1, 'rgba(40,40,38,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  }
  return finish(c, { repeat: [1, 1] });
}

export function brickTexture() {
  const [c, x] = makeCanvas(256, 256);
  x.fillStyle = '#b7b0a5'; x.fillRect(0, 0, 256, 256);
  const bh = 16, bw = 64;
  for (let row = 0; row < 16; row++) {
    const off = (row % 2) * bw / 2;
    for (let col = -1; col < 5; col++) {
      const v = 150 + Math.random() * 40;
      x.fillStyle = `rgb(${v},${v * .92},${v * .84})`;
      x.fillRect(col * bw + off + 1, row * bh + 1, bw - 2, bh - 2);
    }
  }
  noise(x, 256, 256, 3000, .1);
  return finish(c, { repeat: [1, 1] });
}

export function stoneTexture() {
  const [c, x] = makeCanvas(256, 256);
  x.fillStyle = '#cfc4ae'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2500; i++) {
    const g = 175 + Math.random() * 50;
    x.fillStyle = `rgba(${g},${g - 4},${g - 12},${0.15 + Math.random() * .35})`;
    x.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  return finish(c, { repeat: [1, 1] });
}

export function textTexture(text, {
  width = 1024, height = 256, font = '600 150px "KaiTi","STKaiti","Songti SC",serif',
  color = '#111', align = 'center', baseline = 'middle', letterSpacing = 0, bg = null, halo = null,
} = {}) {
  const [c, x] = makeCanvas(width, height);
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, width, height); }
  x.fillStyle = color;
  x.textAlign = align; x.textBaseline = baseline;
  x.font = font;
  if (letterSpacing) {
    const chars = [...text];
    const widths = chars.map(ch => x.measureText(ch).width);
    const total = widths.reduce((a, b) => a + b, 0) + letterSpacing * (chars.length - 1);
    let px = align === 'center' ? (width - total) / 2 : 8;
    chars.forEach((ch, i) => { x.fillText(ch, px, height / 2); px += widths[i] + letterSpacing; });
  } else {
    if (halo) {
      x.strokeStyle = halo; x.lineWidth = 10; x.lineJoin = 'round';
      x.strokeText(text, width / 2, height / 2);
    }
    x.fillText(text, width / 2, height / 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/* ------------------------------------------------------------------ */
/*  facade material with procedural windows                           */
/* ------------------------------------------------------------------ */
let facadeProgramCache = 0;
let _brickTex = null, _stoneTex = null;
function getBrickTex() {
  if (!_brickTex) { _brickTex = brickTexture(); _brickTex.repeat.set(2, 2); }
  return _brickTex;
}
function getStoneTex() {
  if (!_stoneTex) { _stoneTex = stoneTexture(); _stoneTex.repeat.set(3, 3); }
  return _stoneTex;
}
export function facadeMaterial({ color, kind = 'generic', seed = 0.0, brick = false }) {
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness: brick ? 0.94 : 0.88,
    metalness: 0.02,
  });
  mat.map = brick ? getBrickTex() : getStoneTex();
  mat.userData.u = { uNight: { value: 0 }, uSeed: { value: seed % 7.0 } };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = mat.userData.u.uNight;
    shader.uniforms.uSeed = mat.userData.u.uSeed;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNrm;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vWNrm = normalize(mat3(modelMatrix) * objectNormal);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWPos; varying vec3 vWNrm;
        uniform float uNight; uniform float uSeed;
        float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453123); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 nn = normalize(vWNrm);
        float u = abs(nn.x) > abs(nn.z) ? vWPos.z : vWPos.x;
        float fh = 3.35;
        float fw = 3.4;
        float fy = mod(vWPos.y - 0.25, fh);
        float fx = mod(u + uSeed * 1.7, fw);
        float win = step(0.17, fx) * step(fx, 0.83) * step(0.24, fy) * step(fy, 0.80);
        win *= step(1.35, vWPos.y);
        float shop = step(0.06, fx) * step(fx, 0.94) * step(1.1, vWPos.y) * step(vWPos.y, 4.3);
        win = max(win, shop);
        float band = step(fract((vWPos.y - 0.25) / fh), 0.045);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.86 + vec3(0.065), band * 0.6);
        float gh = h21(floor(vec2(u / fw, vWPos.y / fh)) + uSeed);
        vec3 glass = mix(vec3(0.045, 0.075, 0.10), vec3(0.24, 0.37, 0.47), 0.55);
        glass *= 0.78 + 0.44 * gh;
        diffuseColor.rgb = mix(diffuseColor.rgb, glass, win * 0.94);
        float ledge = step(0.0, fy) * step(fy, 0.045);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.18 + vec3(0.02), ledge * 0.55);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float lit = step(0.56, gh);
        vec3 wc = mix(vec3(1.0, 0.76, 0.46), vec3(0.82, 0.90, 1.0), step(0.88, gh));
        totalEmissiveRadiance += win * lit * uNight * wc * 0.95;`);
  };
  mat.customProgramCacheKey = () => 'xjtu-facade-' + (brick ? 'b' : 's') + '-' + (facadeProgramCache++ % 1);
  return mat;
}

export function nightMaterialsUpdate(materials, night) {
  for (const m of materials) if (m.userData.u) m.userData.u.uNight.value = night;
}

/* ------------------------------------------------------------------ */
/*  sky                                                               */
/* ------------------------------------------------------------------ */
export function createSky() {
  const uniforms = {
    topColor: { value: new THREE.Color('#2f6ea6') },
    midColor: { value: new THREE.Color('#9fc6e4') },
    bottomColor: { value: new THREE.Color('#e6e2d6') },
    sunDir: { value: new THREE.Vector3(0.3, 0.8, 0.4) },
    sunColor: { value: new THREE.Color('#fff3d6') },
    sunIntensity: { value: 1.0 },
    night: { value: 0.0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform vec3 topColor, midColor, bottomColor, sunColor, sunDir;
      uniform float sunIntensity, night;
      varying vec3 vDir;
      float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      void main(){
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.12, 1.0);
        vec3 col = mix(bottomColor, midColor, smoothstep(-0.02, 0.24, h));
        col = mix(col, topColor, smoothstep(0.18, 0.85, h));
        float sd = max(dot(d, normalize(sunDir)), 0.0);
        col += sunColor * pow(sd, 900.0) * 2.2 * sunIntensity;
        col += sunColor * pow(sd, 14.0) * 0.16 * sunIntensity;
        float horizonGlow = pow(1.0 - clamp(abs(d.y), 0.0, 1.0), 7.0);
        col += sunColor * horizonGlow * 0.10 * sunIntensity;
        col = mix(col, vec3(0.012,0.018,0.035), night * 0.94);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(5200, 48, 32), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1000;
  return { mesh, uniforms };
}

export function createStars() {
  const N = 1800;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const u = Math.random() * Math.PI * 2;
    const v = Math.random() * 0.92 + 0.02;
    const r = 4600;
    const y = v;
    const rr = Math.sqrt(1 - y * y);
    pos[i * 3] = Math.cos(u) * rr * r;
    pos[i * 3 + 1] = y * r;
    pos[i * 3 + 2] = Math.sin(u) * rr * r;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ color: 0xdfe9ff, size: 2.4, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  return p;
}

export function createCloudTexture() {
  const [c, x] = makeCanvas(512, 256);
  x.clearRect(0, 0, 512, 256);
  for (let i = 0; i < 46; i++) {
    const cx = 90 + Math.random() * 330;
    const cy = 90 + Math.random() * 80;
    const r = 30 + Math.random() * 70;
    const g = x.createRadialGradient(cx, cy, 1, cx, cy, r);
    g.addColorStop(0, 'rgba(255,255,255,.30)');
    g.addColorStop(.55, 'rgba(255,255,255,.14)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 512, 256);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ------------------------------------------------------------------ */
/*  water                                                             */
/* ------------------------------------------------------------------ */
export function createWaterMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color('#264d46') },
      uShallow: { value: new THREE.Color('#5f8f82') },
      uSky: { value: new THREE.Color('#b9d6e6') },
      uSun: { value: new THREE.Vector3(0.3, 0.8, 0.4) },
      uSunColor: { value: new THREE.Color('#fff2cf') },
      uNight: { value: 0 },
      fogColor: { value: new THREE.Color('#b9c9d2') },
      fogDensity: { value: 0.0004 },
    },
    vertexShader: `
      varying vec3 vW; varying vec2 vUv;
      void main(){ vUv=uv; vec4 wp=modelMatrix*vec4(position,1.0); vW=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: `
      uniform float uTime, uNight, fogDensity; uniform vec3 uDeep,uShallow,uSky,uSun,uSunColor,fogColor;
      varying vec3 vW; varying vec2 vUv;
      void main(){
        vec3 view = normalize(cameraPosition - vW);
        vec2 p = vW.xz * 0.28;
        float w = sin(p.x*1.4 + uTime*0.9) * 0.5 + sin(p.y*2.1 - uTime*1.15) * 0.5
                + sin((p.x+p.y)*0.75 + uTime*0.55) * 0.35 + sin(length(p)*1.3 - uTime*0.7)*0.25;
        vec3 col = mix(uDeep, uShallow, 0.45 + 0.22*w);
        float fres = pow(1.0 - clamp(view.y, 0.0, 1.0), 2.2);
        col = mix(col, uSky, fres * 0.62);
        vec3 r = reflect(-normalize(uSun), vec3(0.0,1.0,0.0));
        float spec = pow(max(dot(r, view), 0.0), 160.0);
        col += uSunColor * spec * 1.6;
        float glint = pow(max(dot(r, view), 0.0), 12.0) * (0.5 + 0.5*sin(p.x*7.0 - uTime*2.0));
        col += uSunColor * glint * 0.10;
        col = mix(col, vec3(0.02,0.035,0.05), uNight * 0.75);
        float fogF = 1.0 - exp(-fogDensity*fogDensity*dot(cameraPosition-vW,cameraPosition-vW));
        col = mix(col, fogColor, clamp(fogF,0.0,1.0));
        gl_FragColor = vec4(col, 0.90);
      }`,
  });
}

/* ------------------------------------------------------------------ */
/*  tree materials                                                    */
/* ------------------------------------------------------------------ */
export function createTreeMaterials() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#c8d2b8'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    const g = 70 + Math.random() * 90;
    x.fillStyle = `rgba(${g * 0.72 | 0},${g | 0},${g * 0.55 | 0},${0.25 + Math.random() * 0.5})`;
    x.beginPath(); x.ellipse(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 3.2, 0.7 + Math.random() * 2.2, Math.random() * 3, 0, 6.3); x.fill();
  }
  const leafTex = new THREE.CanvasTexture(c);
  leafTex.wrapS = leafTex.wrapT = THREE.RepeatWrapping; leafTex.repeat.set(2, 2);
  leafTex.colorSpace = THREE.SRGBColorSpace; leafTex.anisotropy = 4;

  const b = document.createElement('canvas'); b.width = 64; b.height = 256;
  const bx = b.getContext('2d');
  bx.fillStyle = '#8b7459'; bx.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 180; i++) {
    const g = 40 + Math.random() * 60;
    bx.strokeStyle = `rgba(${g},${g * 0.78 | 0},${g * 0.55 | 0},${0.2 + Math.random() * 0.5})`;
    bx.lineWidth = 0.5 + Math.random() * 1.6;
    bx.beginPath(); const px = Math.random() * 64; bx.moveTo(px, 0);
    bx.bezierCurveTo(px + Math.random() * 12 - 6, 80, px + Math.random() * 12 - 6, 170, px + Math.random() * 10 - 5, 256); bx.stroke();
  }
  const barkTex = new THREE.CanvasTexture(b);
  barkTex.wrapS = barkTex.wrapT = THREE.RepeatWrapping; barkTex.repeat.set(1.5, 2);
  barkTex.colorSpace = THREE.SRGBColorSpace; barkTex.anisotropy = 4;

  const canopy = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.9, metalness: 0.0, flatShading: false, map: leafTex,
  });
  canopy.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = { value: 0 };
    canopy.userData.uTime = shader.uniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float ph = instanceMatrix[3].x * 0.06 + instanceMatrix[3].z * 0.04;
          transformed.x += sin(uTime * 1.15 + ph) * 0.035 * max(position.y - 4.0, 0.0);
          transformed.z += cos(uTime * 0.95 + ph) * 0.028 * max(position.y - 4.0, 0.0);
        #endif`);
  };
  const trunk = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, map: barkTex });
  return { canopy, trunk };
}

export function createTreeTexture() { return null; }

/* fine-grained ground bump so satellite imagery is not glassy up close */
export function groundDetailTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#808080'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 22000; i++) {
    const g = 90 + Math.random() * 90;
    x.fillStyle = `rgba(${g},${g},${g},${0.18 + Math.random() * 0.35})`;
    const s = 0.6 + Math.random() * 2.2;
    x.fillRect(Math.random() * 256, Math.random() * 256, s, s);
  }
  for (let i = 0; i < 120; i++) {
    x.strokeStyle = `rgba(${70 + Math.random() * 50},${70 + Math.random() * 50},${70 + Math.random() * 50},.25)`;
    x.lineWidth = 0.5 + Math.random();
    x.beginPath();
    const px = Math.random() * 256, py = Math.random() * 256;
    x.moveTo(px, py); x.lineTo(px + Math.random() * 40 - 20, py + Math.random() * 40 - 20); x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(90, 90);
  return t;
}
