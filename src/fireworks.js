// 屋内烟花按钮 + 窗外文字烟花：按下按钮，烟花升空后拼出文字
import * as T from 'three';
import { v, mesh, box, group, rod, metal, luminous, canvasMap } from './geometry.js';

// ============ 可修改：烟花拼出的文字，每个数组元素是一行 ============
export const FIREWORK_LINES = ['祝小宝宝', '生日快乐！'];

// 按钮立柱的位置（同时用于碰撞）
export const FIREWORK_BUTTON = { x: -1.05, z: -7.25, radius: 0.17 };

// 升空到爆炸的秒数（爆炸声也按这个时间延后）
export const FIREWORK_RISE = 1.15;

// 烟花在窗外空中的位置与单字大小（米）
const SHOW = { x: 2.6, y: 10.6, z: -45, charSize: 3.4 };

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uBurst;
  uniform float uHold;
  uniform float uScale;
  uniform float uSize;
  attribute vec3 aTarget;
  attribute vec4 aSeed;
  attribute vec3 aColor;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float t = uTime - uBurst - aSeed.x;
    float k = clamp(t / 1.45, 0.0, 1.0);
    float ease = 1.0 - pow(1.0 - k, 3.0);
    vec3 p = aTarget * ease;
    // 飞行途中带一点旋转抖动，到位后归零
    float wob = (1.0 - ease) * 1.1;
    p += vec3(sin(aSeed.y * 41.0 + t * 9.0), cos(aSeed.z * 37.0 + t * 8.0), sin(aSeed.y * 23.0 + t * 7.0))
      * wob * (0.35 + aSeed.z);
    // 成形后缓慢下落并淡出
    float fall = max(0.0, t - uHold);
    p.y -= fall * fall * 1.25;
    p.x += fall * (aSeed.y - 0.5) * 0.5;
    float twinkle = 0.62 + 0.38 * sin(t * (11.0 + aSeed.y * 12.0) + aSeed.z * 6.283);
    float alpha = step(0.0, t) * twinkle * (1.0 - smoothstep(uHold, uHold + 2.4, t));
    vColor = aColor;
    vAlpha = alpha;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = t < 0.0 ? 0.0 : (uSize * (0.75 + 0.5 * aSeed.w)) * uScale / -mv.z;
  }
`;
const fragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    float a = smoothstep(1.0, 0.0, r);
    gl_FragColor = vec4(vColor * a * a * vAlpha, 1.0);
  }
`;
const trailVertex = /* glsl */ `
  uniform float uTime;
  uniform float uScale;
  attribute vec3 aStart;
  attribute vec4 aSeed;
  varying float vAlpha;
  void main() {
    float t = uTime - aSeed.x;
    vec3 p = aStart + vec3((aSeed.y - 0.5) * 0.7, -0.5, (aSeed.z - 0.5) * 0.7) * t - vec3(0.0, 1.7 * t * t, 0.0);
    vAlpha = step(0.0, t) * (1.0 - smoothstep(0.12, 0.62, t));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = t < 0.0 ? 0.0 : (0.26 + 0.16 * aSeed.w) * uScale / -mv.z;
  }
`;
const trailFragment = /* glsl */ `
  varying float vAlpha;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    float a = smoothstep(1.0, 0.0, r);
    gl_FragColor = vec4(vec3(2.6, 1.75, 0.75) * a * a * vAlpha, 1.0);
  }
`;

function additive(vertex, fragment, uniforms) {
  return new T.ShaderMaterial({
    uniforms, vertexShader: vertex, fragmentShader: fragment,
    blending: T.AdditiveBlending, transparent: true, depthWrite: false,
  });
}

// 把文字画进画布再按网格采样，得到每个烟火花要去的位置和颜色
function textTargets() {
  const lines = FIREWORK_LINES.filter((line) => line && line.trim());
  const W = 1024, H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d', { willReadFrequently: true });
  c.fillStyle = '#000';
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#fff';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const counts = lines.map((line) => [...line].length);
  const maxChars = Math.max(...counts);
  const size = Math.min((W * 0.94) / maxChars, (H * 0.92) / (lines.length * 1.14));
  const lineH = size * 1.14;
  c.font = `900 ${size}px "PingFang SC", "Microsoft YaHei", "Heiti SC", sans-serif`;
  lines.forEach((line, i) => c.fillText(line, W / 2, H / 2 + (i - (lines.length - 1) / 2) * lineH));
  const data = c.getImageData(0, 0, W, H).data;
  const step = Math.max(3, Math.round(size / 34));
  const k = SHOW.charSize / size;
  const total = lines.length * maxChars;
  const color = new T.Color();
  const targets = [], colors = [];
  lines.forEach((line, li) => {
    const startX = W / 2 - (counts[li] * size) / 2;
    const y0 = H / 2 + (li - (lines.length - 1) / 2) * lineH;
    const yEnd = Math.min(H, y0 + lineH / 2);
    for (let y = Math.max(0, Math.floor(y0 - lineH / 2)); y < yEnd; y += step) {
      for (let x = Math.max(0, Math.floor(startX)); x < Math.min(W, startX + counts[li] * size); x += step) {
        if (data[(y * W + x) * 4] < 110) continue;
        const ci = Math.min(counts[li] - 1, Math.max(0, Math.floor((x - startX) / size)));
        color.setHSL((0.02 + (0.92 * (li * maxChars + ci)) / total) % 1, 1, 0.6);
        targets.push((x - W / 2) * k, -(y - H / 2) * k, 0);
        colors.push(color.r * 2.6, color.g * 2.6, color.b * 2.6);
      }
    }
  });
  return { targets, colors };
}

// 球形炸开的小烟花
function sphereTargets(count, radius, hue) {
  const color = new T.Color();
  const targets = [], colors = [];
  for (let i = 0; i < count; i++) {
    const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u), r = radius * (0.82 + Math.random() * 0.18);
    targets.push(Math.cos(a) * s * r, u * r, Math.sin(a) * s * r * 0.4);
    color.setHSL((hue + (Math.random() - 0.5) * 0.06 + 1) % 1, 1, 0.62);
    colors.push(color.r * 2.4, color.g * 2.4, color.b * 2.4);
  }
  return { targets, colors };
}

function burstPoints({ targets, colors }, burst, hold, size) {
  const n = targets.length / 3;
  const seed = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    seed[i * 4] = Math.random() * 0.22;
    seed[i * 4 + 1] = Math.random();
    seed[i * 4 + 2] = Math.random();
    seed[i * 4 + 3] = Math.random();
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3));
  geometry.setAttribute('aTarget', new T.BufferAttribute(new Float32Array(targets), 3));
  geometry.setAttribute('aColor', new T.BufferAttribute(new Float32Array(colors), 3));
  geometry.setAttribute('aSeed', new T.BufferAttribute(seed, 4));
  const material = additive(vertexShader, fragmentShader, {
    uTime: { value: 0 }, uBurst: { value: burst }, uHold: { value: hold },
    uScale: { value: 600 }, uSize: { value: size },
  });
  const points = new T.Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

// 升空时的尾焰
function trailPoints(from, to, duration) {
  const n = 220;
  const start = new Float32Array(n * 3), seed = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const tau = (i / n) * duration;
    const k = 1 - (1 - tau / duration) ** 2;
    start[i * 3] = from.x + (Math.random() - 0.5) * 0.06;
    start[i * 3 + 1] = from.y + (to.y - from.y) * k;
    start[i * 3 + 2] = from.z + (Math.random() - 0.5) * 0.06;
    seed[i * 4] = tau;
    seed[i * 4 + 1] = Math.random();
    seed[i * 4 + 2] = Math.random();
    seed[i * 4 + 3] = Math.random();
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3));
  geometry.setAttribute('aStart', new T.BufferAttribute(start, 3));
  geometry.setAttribute('aSeed', new T.BufferAttribute(seed, 4));
  const points = new T.Points(geometry, additive(trailVertex, trailFragment, {
    uTime: { value: 0 }, uScale: { value: 600 },
  }));
  points.frustumCulled = false;
  return points;
}

function makeButton(parent, m) {
  const root = group(parent, [FIREWORK_BUTTON.x, 0, FIREWORK_BUTTON.z]);
  const walnut = metal('#4f3025', 0.49, 0.07);
  mesh(root, new T.CylinderGeometry(0.15, 0.18, 0.05, 32), walnut, [0, 0.025, 0]);
  rod(root, walnut, v(0, 0.05, 0), v(0, 0.88, 0), 0.045);
  mesh(root, new T.CylinderGeometry(0.115, 0.075, 0.07, 32), walnut, [0, 0.915, 0]);
  mesh(root, new T.CylinderGeometry(0.098, 0.098, 0.012, 32), m.brass, [0, 0.956, 0]);
  const cap = mesh(root, new T.SphereGeometry(1, 28, 16), metal('#c8202a', 0.3, 0.08), [0, 0.962, 0], [0.078, 0.036, 0.078]);
  const ring = mesh(root, new T.TorusGeometry(0.088, 0.0055, 8, 32).rotateX(Math.PI / 2), luminous('#ffcf7a', 0.45), [0, 0.964, 0]);
  const label = canvasMap(256, 128, (c, w, h) => {
    c.fillStyle = '#7c1620';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#e9c46a';
    c.lineWidth = 5;
    c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = '#f6dc9c';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '700 70px "PingFang SC", "Microsoft YaHei", sans-serif';
    c.fillText('烟花', w / 2, h / 2 + 4);
  });
  box(root, walnut, [0, 0.7, 0.048], [0.21, 0.108, 0.012]);
  mesh(root, new T.PlaneGeometry(0.2, 0.1), metal('#ffffff', 0.5, 0, { map: label }), [0, 0.7, 0.0545]);
  return { root, cap, ring };
}

export function makeFireworks(scene, parent, m) {
  const button = makeButton(parent, m);
  const center = v(SHOW.x, SHOW.y, SHOW.z);
  const show = group(scene);
  show.visible = false;

  const text = burstPoints(textTargets(), FIREWORK_RISE, 3.3, 0.34);
  text.position.copy(center);
  const left = burstPoints(sphereTargets(260, 3.4, 0.92), 0.8, 1.1, 0.3);
  left.position.set(SHOW.x - 12.5, SHOW.y + 1.5, SHOW.z);
  const right = burstPoints(sphereTargets(260, 3.4, 0.52), 1.0, 1.1, 0.3);
  right.position.set(SHOW.x + 12.5, SHOW.y + 2.5, SHOW.z);
  const trail = trailPoints(v(SHOW.x, 0.8, SHOW.z), center, FIREWORK_RISE);
  const flash = new T.Sprite(new T.SpriteMaterial({
    map: canvasMap(128, 128, (c, w, h) => {
      const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.3, 'rgba(255,225,170,0.55)');
      g.addColorStop(1, 'rgba(255,190,120,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    }),
    blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0,
  }));
  flash.position.copy(center);
  show.add(text, left, right, trail, flash);

  const sized = [text, left, right, trail];
  const size = new T.Vector2();
  const ringColor = new T.Color('#ffcf7a');
  let start = -1, active = false, press = 0;
  return {
    button: button.root,
    get active() { return active; },
    launch(t) {
      if (active) return false;
      start = t;
      active = true;
      press = 1;
      show.visible = true;
      return true;
    },
    update(t, dt, camera, renderer) {
      press = Math.max(0, press - dt * 3.2);
      button.cap.position.y = 0.962 - 0.017 * Math.sin(press * Math.PI);
      button.ring.material.color.copy(ringColor).multiplyScalar(0.45 + 2.2 * press);
      if (!active) return;
      const u = t - start;
      renderer.getDrawingBufferSize(size);
      const scale = (size.y * 0.5) / Math.tan(T.MathUtils.degToRad(camera.fov * 0.5));
      for (const points of sized) {
        points.material.uniforms.uTime.value = u;
        points.material.uniforms.uScale.value = scale;
      }
      const f = u - FIREWORK_RISE;
      flash.material.opacity = f < 0 ? 0 : 0.9 * Math.exp(-f * 5.5);
      flash.scale.setScalar(5 + Math.max(0, f) * 14);
      if (u > 7.4) {
        active = false;
        show.visible = false;
      }
    },
  };
}
