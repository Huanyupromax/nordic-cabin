// =============================================================
// 北欧木屋 · 雪夜小镇
// 原作家具/礼盒/圣诞树/玩偶 + 松木小屋 + 雪夜小镇 + 黑胶音乐角
// 支持指针锁定；不支持时自动使用「拖拽环顾 + 点击物品」。
// =============================================================
import * as T from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SparkRenderer } from '@sparkjsdev/spark';

import { makeShell } from './shell.js';
import { makeTown } from './town.js';
import { makeLivingCabin } from './living-cabin.js';
import { makeTree } from './tree.js';
import { makeGifts, plateName } from './gifts.js';
import { dressDeck } from './festive-trim.js';
import { makeStockings, makeBalloons } from './decor.js';
import { makeMusicCorner } from './music-corner.js';
import { makeCakeTable, CAKE_MESSAGES, CAKE_MESSAGE_SECONDS, CAKE_TABLE } from './cake-table.js';
import { makeFireworks, FIREWORK_BUTTON, FIREWORK_RISE } from './fireworks.js';
import { createAudio } from './audio.js';
import { group, v, cube, orb, mesh } from './geometry.js';

const dom = (id) => document.getElementById(id);
const overlay = dom('overlay');
const crosshair = dom('crosshair');
const hintEl = dom('hint');
const musicStatus = dom('musicStatus');
const cakeNote = dom('cakeNote');
const enterEl = overlay.querySelector('.enter');
const audio = createAudio();

// ============ 渲染器 / 场景 / 相机 ============
const renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
const MAX_PIXEL_RATIO = Math.min(window.devicePixelRatio || 1, 1.15);
let renderPixelRatio = MAX_PIXEL_RATIO;
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(renderPixelRatio);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
// 场景以静态家具为主，阴影按较低频率刷新即可，避免每帧重复绘制整张阴影图。
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = T.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const scene = new T.Scene();
scene.background = new T.Color(0x081426);
scene.fog = new T.FogExp2(0x0b1b32, 0.0115);

const camera = new T.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.085, 1300);
camera.position.set(0.4, 1.65, -1.1);
camera.rotation.order = 'YXZ';

const controls = new PointerLockControls(camera, document.body);

const pmrem = new T.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.037).texture;
scene.environmentIntensity = 0.35;
pmrem.dispose();

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new T.Vector2(1, 1), 0.18, 0.43, 1.18);
composer.addPass(bloom);
composer.addPass(new OutputPass());
function changePixelRatio(next) {
  renderPixelRatio = T.MathUtils.clamp(next, 0.8, MAX_PIXEL_RATIO);
  renderer.setPixelRatio(renderPixelRatio);
  composer.setPixelRatio(renderPixelRatio);
}

const spark = new SparkRenderer({
  renderer, encodeLinear: true, enableLod: true,
  // 小于 2 像素的高斯点不再单独绘制（官方说明此范围通常肉眼无差别），减少爆开时的填充与排序量。
  lodRenderScale: 2.0,
  lodSplatScale: 0.6,
  // 排序最多 30 次/秒，镜头转动时仍然足够平滑，但不再每帧重排全部点。
  minSortIntervalMs: 33,
});
spark.renderOrder = 4;
scene.add(spark);

// ============ 搭建场景 ============
const shell = makeShell(scene);
const town = makeTown(scene, shell.snowMat);
const cabin = group(scene);
const details = makeLivingCabin(cabin, shell.m);
const tree = makeTree(cabin, [-1.63, 0.003, -1.94], 0.871);
const socks = makeStockings(details.rail);
const floaters = makeBalloons(cabin);
dressDeck(cabin);
const music = makeMusicCorner(cabin, shell.m);
const cakeTable = makeCakeTable(cabin, shell.m);
const fireworks = makeFireworks(scene, cabin, shell.m);
let track = 0;
let giftFX = null;
const beadTargets = [];

// ============ 灯光 ============
scene.add(new T.HemisphereLight('#f5c796', '#71432c', 0.36));
const warm1 = new T.PointLight('#ffc083', 13.8, 4.75, 2);
warm1.position.set(2.43, 2.03, -1.36);
scene.add(warm1);
const warm2 = new T.PointLight('#ffbe7c', 9.4, 3.15, 2);
warm2.position.set(-2.75, 1.74, -2.54);
scene.add(warm2);
const key = new T.SpotLight('#ffbd7d', 36, 7.4, 0.76, 0.63, 2);
key.position.set(0.3, 3.84, -4.95);
key.target.position.set(-0.54, 0.25, -2.94);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.near = 0.34;
key.shadow.camera.far = 7.4;
key.shadow.bias = -0.00015;
key.shadow.normalBias = 0.022;
scene.add(key, key.target);
const windowFill = new T.PointLight('#6cb8ff', 5.2, 5.15, 2);
windowFill.position.set(1.07, 2.62, -7.6);
scene.add(windowFill);
const moonLight = new T.DirectionalLight('#9db8ee', 1.1);
moonLight.position.set(-18, 26, -30);
scene.add(moonLight);

// ============ 拾取 ============
const pickables = [];
const pickData = new Map();
const ray = new T.Raycaster();
const mouse = new T.Vector2();
const centerAim = new T.Vector2(0, 0);
const noPaint = new T.MeshBasicMaterial({ visible: false, side: T.DoubleSide });

function register(object, kind, index = 0, enabled) {
  pickData.set(object, { kind, index, enabled });
  pickables.push(object);
}
function target(parent, kind, index, position, size, geometry = orb) {
  const proxy = mesh(parent, geometry, noPaint, position, size);
  register(proxy, kind, index);
  return proxy;
}
function registerInteractions() {
  if (!giftFX) return;
  const { gifts, beads } = giftFX;
  for (const [i, g] of gifts.entries()) {
    const [w, h, d] = g.spec.size;
    target(g.wrapped, 'gift', i, [0, (h + 0.071) * 0.5, 0], [w, h + 0.19, d], cube);
    const [sx, sy, sz] = g.reveal.dimensions;
    target(g.actor, 'plush', i, [0, sy / 2, 0], [sx, sy, sz], cube);
  }
  target(tree.star, 'star', 0, [0, 0, 0], [0.46, 0.49, 0.36]);
  tree.hangings.forEach(({ item }, i) =>
    target(item, tree.hangings[i].bell ? 'bell' : 'ornament', i, [0, -0.121, 0], [0.17, 0.179, 0.166]));
  target(tree.tree, 'tree', 0, [0, 1.48, 0], [1, 1, 1],
    new T.ConeGeometry(1.18, 3.28, 20).translate(0, 0.42, 0));
  socks.forEach(({ p }, i) => target(p, 'sock', i, [-0.076, -0.225, 0], [0.36, 0.53, 0.19], cube));
  floaters.forEach(({ p }, i) => target(p, 'balloon', i, [0, 0, 0], [0.27, 0.34, 0.27]));
  // 糖珠本身很小，使用稍大的隐形拾取区，画面大小不变但更容易点中。
  beads.all.forEach((b, index) => {
    const proxy = target(cabin, 'bead', index, [0, 0, 0], [0.18, 0.18, 0.18]);
    proxy.visible = false;
    beadTargets.push({ proxy, bead: b });
  });
  target(music.deck, 'vinyl', 0, [0, 0.102, 0], [0.674, 0.20, 0.514], cube);
  target(cakeTable.cake, 'cake', 0, [0, 0.11, 0], [0.42, 0.36, 0.42], cube);
  target(fireworks.button, 'firework', 0, [0, 0.97, 0], [0.3, 0.24, 0.3], cube);

  const duvet = details.duvet;
  register(duvet.mesh, 'duvet');
  register(duvet.postcard, 'duvet', 0, () => duvet.fold > 0);
  details.drawers.forEach(({ front, handle, present }, index) => {
    register(front, 'drawer', index);
    register(handle, 'drawer', index);
    if (present) {
      const prop = target(present, 'mini', index, [0, 0.025, 0], [0.185, 0.172, 0.183], cube);
      pickData.get(prop).enabled = () => details.drawers[index].travel > 0.59;
    }
  });
}
function visible(object) {
  for (let part = object; part; part = part.parent) if (!part.visible) return false;
  return pickData.get(object).enabled?.() ?? true;
}
function pointer(x, y) {
  const bounds = renderer.domElement.getBoundingClientRect();
  return mouse.set(((x - bounds.left) / bounds.width) * 2 - 1,
    1 - ((y - bounds.top) / bounds.height) * 2);
}
function hit(point) {
  camera.updateMatrixWorld();
  // 渲染循环已更新场景矩阵；这里不再为每次瞄准重复遍历整棵场景树。
  ray.setFromCamera(point, camera);
  const candidates = [], intersections = [];
  for (const object of pickables) {
    const data = pickData.get(object);
    if (data.kind === 'plush') continue;
    if (visible(object)) candidates.push(object);
  }
  const picked = ray.intersectObjects(candidates, false, intersections)[0];
  if (!picked) return null;
  const data = pickData.get(picked.object);
  if (data.kind !== 'duvet') return data;
  const localPoint = details.duvet.mesh.worldToLocal(picked.point.clone());
  return { ...data, localPoint, surface: picked.object === details.duvet.postcard ? 'postcard' : 'fabric' };
}

// ============ 互动动作与声音 ============
function openGift(i) {
  if (!giftFX) return;
  if (giftFX.open(i, t)) {
    audio.play('open', i);
    hintEl.textContent = plateName[giftFX.gifts[i].spec.kind] + ' · 正在成形';
  }
}
function resetGifts() {
  if (!giftFX) return;
  giftFX.reset();
  tree.resetBells();
}
function syncMusicStatus() {
  const playing = music.playing;
  musicStatus.style.display = playing ? 'block' : 'none';
  musicStatus.textContent = playing ? `♪ 《${audio.tracks[track]}》播放中 · 点击唱片机暂停 · 按 M 切歌` : '';
}
function toggleVinyl() {
  const playing = music.toggle();
  audio.setVinyl(playing);
  syncMusicStatus();
  hintEl.textContent = playing ? `唱片机开始播放《${audio.tracks[track]}》，唱针已落下` : '唱片机已暂停';
}
function nextTrack() {
  track = (track + 1) % audio.tracks.length;
  music.setTrack(track);
  audio.unlock();
  if (!music.playing) music.toggle();
  audio.setVinyl(true, track);
  syncMusicStatus();
  hintEl.textContent = `唱片机换碟：《${audio.tracks[track]}》`;
}
// 点击蛋糕：弹出一条祝福语（文字在 cake-table.js 的 CAKE_MESSAGES 里改）
let cakeNoteUntil = 0, cakeNoteIndex = 0;
const cakeAnchor = v();
function popCake() {
  cakeTable.bounce();
  audio.play('tree', 2);
  cakeNote.textContent = CAKE_MESSAGES[cakeNoteIndex++ % CAKE_MESSAGES.length];
  cakeNote.style.display = 'block';
  cakeNoteUntil = t + CAKE_MESSAGE_SECONDS;
}
function updateCakeNote() {
  const left = cakeNoteUntil - t;
  if (left <= 0) {
    if (cakeNote.style.display !== 'none') cakeNote.style.display = 'none';
    return;
  }
  cakeAnchor.copy(cakeTable.anchor).project(camera);
  if (cakeAnchor.z > 1) { cakeNote.style.opacity = '0'; return; }
  const bounds = canvas.getBoundingClientRect();
  // 弹出用回弹缓动，消失前淡出；用场景时间驱动，不依赖 CSS 动画。
  const appear = Math.min(1, (CAKE_MESSAGE_SECONDS - left) / 0.28);
  const ease = 1 + 2.70158 * (appear - 1) ** 3 + 1.70158 * (appear - 1) ** 2;
  cakeNote.style.opacity = (Math.min(1, appear * 2.2) * Math.min(1, left / 0.35)).toFixed(3);
  cakeNote.style.transform = `translate(-50%, -100%) scale(${(0.5 + 0.5 * ease).toFixed(3)})`;
  // 较长的祝福语靠近屏幕边缘时会被裁掉，这里把气泡限制在画面内。
  const half = cakeNote.offsetWidth / 2 + 10;
  const x = bounds.left + (cakeAnchor.x * 0.5 + 0.5) * bounds.width;
  cakeNote.style.left = `${T.MathUtils.clamp(x, bounds.left + half, Math.max(bounds.left + half, bounds.right - half))}px`;
  cakeNote.style.top = `${bounds.top + (0.5 - cakeAnchor.y * 0.5) * bounds.height}px`;
}
// 底部提示条上的临时消息（几秒后自动恢复为操作提示）
let notice = '', noticeUntil = 0;
function notify(text, seconds = 4) {
  notice = text;
  noticeUntil = t + seconds;
  hintEl.textContent = text;
}
function select(data) {
  if (!data) return;
  audio.unlock();
  const { kind, index } = data;
  if (kind === 'gift') openGift(index);
  else if (kind === 'star') {
    if (tree.resetBells()) { audio.play('tree', 4); hintEl.textContent = '铃铛已挂回树枝'; }
  } else if (kind === 'ornament' || kind === 'bell') {
    tree.chime(index, t); audio.play('tree', index);
  } else if (kind === 'sock') {
    giftFX.kickSock(index, socks[index]); audio.play('sock', index);
  } else if (kind === 'balloon') {
    const b = floaters[index];
    giftFX.kickBalloon(b, t); audio.play('balloon', +(b.kicks >= 2));
  } else if (kind === 'bead') {
    if (giftFX.popBead(index, t)) audio.play('pop', index);
  } else if (kind === 'tree') {
    if (tree.dropBells(t)) { audio.play('tree', 1); hintEl.textContent = '铃铛从树上落下'; }
  } else if (kind === 'duvet') {
    const action = details.duvet.actionAt(data.localPoint);
    details.duvet.touch(data.localPoint);
    audio.play(action === 'press' ? 'cloth-press' : 'cloth');
  } else if (kind === 'drawer') {
    details.drawers[index].toggle(); audio.play('drawer');
  } else if (kind === 'mini') {
    giftFX.popMini(details.drawers[index].present.getWorldPosition(v()).add(v(0, 0.105, 0)));
    audio.play('mini');
  } else if (kind === 'vinyl') toggleVinyl();
  else if (kind === 'cake') popCake();
  else if (kind === 'firework') {
    if (fireworks.launch(t)) {
      audio.play('fw-launch');
      setTimeout(() => audio.play('fw-burst'), FIREWORK_RISE * 1000);
      notify('烟花升空了，抬头看窗外', 6);
    } else {
      notify('烟花还在绽放，稍等片刻', 2);
    }
  }
}

const simpleActions = {
  gift: '拆开礼盒', mini: '拆开隐藏迷你礼盒', bead: '糖珠炸成爱心',
  sock: '晃动圣诞袜', balloon: '轻推气球',
  ornament: '轻拨圣诞挂饰', bell: '敲响圣诞铃铛', star: '挂回铃铛',
};
function actionLabel(data) {
  if (!data) return '';
  const { kind, index } = data;
  if (kind === 'duvet') return details.duvet.actionAt(data.localPoint) === 'press' ? '轻拍被面' : '掀开被角';
  if (kind === 'drawer') return details.drawers[index].open ? '合上抽屉' : '拉开抽屉';
  if (kind === 'tree') return '摇落圣诞铃铛';
  if (kind === 'vinyl') return music.playing ? `暂停《${audio.tracks[track]}》` : `播放《${audio.tracks[track]}》`;
  if (kind === 'cake') return '点一下生日蛋糕';
  if (kind === 'firework') return fireworks.active ? '烟花升空了，抬头看窗外' : '按下按钮，放窗外烟花';
  return simpleActions[kind] ?? '';
}
function refreshHint() {
  hintEl.textContent = locked
    ? 'WASD 移动 ｜ 鼠标环顾 ｜ 点击互动 ｜ M 切歌 ｜ Esc 退出'
    : 'WASD 移动 ｜ 按住左键拖拽环顾 ｜ 单击物品互动 ｜ M 切歌';
}

// ============ 输入：指针锁定 + 自动回退 ============
const keys = {};
let active = false;
let sceneReady = false;
let locked = false;
let fallbackLook = false;
let hover = null;
let down = null;
const canvas = renderer.domElement;

function showGame() {
  overlay.style.display = 'none';
  hintEl.style.display = 'block';
  crosshair.style.display = locked ? 'block' : 'none';
  refreshHint();
}
function enter() {
  if (!sceneReady) return;
  active = true;
  fallbackLook = true;
  showGame();
  audio.unlock();
  try {
    const p = controls.lock();
    if (p && typeof p.catch === 'function') p.catch(() => { /* 保持拖拽模式 */ });
  } catch (_) { /* 保持拖拽模式 */ }
}
controls.addEventListener('lock', () => {
  locked = true;
  fallbackLook = false;
  active = true;
  showGame();
});
controls.addEventListener('unlock', () => {
  locked = false;
  if (!fallbackLook) {
    active = false;
    overlay.style.display = 'flex';
    crosshair.style.display = 'none';
    hintEl.style.display = 'none';
  }
});
overlay.addEventListener('click', enter);

window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (!active) return;
  if (e.code === 'Space') {
    e.preventDefault();
    if (!giftFX) return;
    const next = giftFX.gifts.findIndex((g) => !g.fired);
    if (next < 0) resetGifts(); else openGift(next);
  }
  if (e.code === 'KeyR') resetGifts();
  if (e.code === 'KeyM') nextTrack();
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

canvas.addEventListener('contextmenu', (e) => e.preventDefault());
// 指针锁定后事件会发往 lock 目标（document.body），不能只监听 canvas。
// 统一在 document 接收，未锁定时则只处理画布上的输入。
document.addEventListener('pointerdown', (e) => {
  if (!active || (e.button !== 0 && e.button !== 2)) return;
  if (!locked && e.target !== canvas) return;
  down = {
    id: e.pointerId, button: e.button, x: e.clientX, y: e.clientY,
    lastX: e.clientX, lastY: e.clientY, dragged: false,
  };
  try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
  if (!locked) hover = new T.Vector2(e.clientX, e.clientY);
});
document.addEventListener('pointermove', (e) => {
  if (locked) return;
  if (e.target === canvas || down) hover = new T.Vector2(e.clientX, e.clientY);
  if (!active || !fallbackLook || !down) return;
  const dx = e.clientX - down.lastX;
  const dy = e.clientY - down.lastY;
  down.lastX = e.clientX;
  down.lastY = e.clientY;
  if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) down.dragged = true;
  if (down.dragged) {
    camera.rotation.y -= dx * 0.0032;
    camera.rotation.x = T.MathUtils.clamp(camera.rotation.x - dy * 0.0032, -1.45, 1.45);
    canvas.style.cursor = 'grabbing';
  }
});
document.addEventListener('pointerup', (e) => {
  if (!active || !down || down.id !== e.pointerId) return;
  const click = down.button === 0 && e.button === 0 && !down.dragged &&
    Math.hypot(e.clientX - down.x, e.clientY - down.y) <= 6;
  down = null;
  canvas.style.cursor = 'grab';
  if (!click) return;
  select(hit(locked ? centerAim : pointer(e.clientX, e.clientY)));
});
document.addEventListener('pointercancel', () => { down = null; });
canvas.addEventListener('pointerleave', () => { if (!down) hover = null; });

// ============ 移动与碰撞 ============
const PLAYER_RADIUS = 0.20;
const obstacles = [
  { x0: 1.48, x1: 3.86, z0: -4.32, z1: -0.30 },   // 床：被褥垂到床尾 z≈-4.30，之前误写成 -5.92，在床尾留出空气墙
  { x0: -2.73, x1: -0.56, z0: -3.18, z1: -0.84 }, // 圣诞树及树下区域
  { x0: -3.72, x1: -2.37, z0: -3.52, z1: -0.65 }, // 左侧木桌
  { x0: -3.14, x1: -2.36, z0: -7.34, z1: -6.64 }, // 左后侧唱片机边几
  { x0: 3.25, x1: 3.78, z0: -7.98, z1: -7.45 },   // 落地灯
];
// 圆边几（生日蛋糕）
const rounds = [
  { x: CAKE_TABLE.x, z: CAKE_TABLE.z, r: CAKE_TABLE.radius },
  { x: FIREWORK_BUTTON.x, z: FIREWORK_BUTTON.z, r: FIREWORK_BUTTON.radius },
];
// 斜放的扶手椅：中心、半宽、半深、朝向（与 music-corner.js 的位置和转角一致）
const oriented = [{ cx: 2.771, cz: -7.226, hx: 0.79, hz: 0.5925, cos: Math.cos(-0.24), sin: Math.sin(-0.24) }];
function collides(x, z) {
  if (x < -3.79 || x > 3.79 || z < -7.94 || z > -0.31) return true;
  const r2 = PLAYER_RADIUS ** 2;
  for (const o of obstacles) {
    const nx = T.MathUtils.clamp(x, o.x0, o.x1);
    const nz = T.MathUtils.clamp(z, o.z0, o.z1);
    if ((x - nx) ** 2 + (z - nz) ** 2 < r2) return true;
  }
  for (const c of rounds) {
    if ((x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + PLAYER_RADIUS) ** 2) return true;
  }
  for (const o of oriented) {
    const dx = x - o.cx, dz = z - o.cz;
    const lx = dx * o.cos - dz * o.sin, lz = dx * o.sin + dz * o.cos;
    const ex = Math.max(Math.abs(lx) - o.hx, 0), ez = Math.max(Math.abs(lz) - o.hz, 0);
    if (ex * ex + ez * ez < r2) return true;
  }
  return false;
}
function updateMovement(dt) {
  if (!active) return;
  const oldX = camera.position.x, oldZ = camera.position.z;
  const speed = (keys['ShiftLeft'] || keys['ShiftRight'] ? 4.4 : 2.65) * dt;
  if (keys['KeyW'] || keys['ArrowUp']) controls.moveForward(speed);
  if (keys['KeyS'] || keys['ArrowDown']) controls.moveForward(-speed);
  if (keys['KeyA'] || keys['ArrowLeft']) controls.moveRight(-speed);
  if (keys['KeyD'] || keys['ArrowRight']) controls.moveRight(speed);
  const newX = camera.position.x, newZ = camera.position.z;
  // 分轴检测，撞墙/家具后沿边缘滑动，而不是直接卡住或穿过去。
  if (collides(newX, oldZ)) camera.position.x = oldX;
  if (collides(camera.position.x, newZ)) camera.position.z = oldZ;
  camera.position.x = T.MathUtils.clamp(camera.position.x, -3.79, 3.79);
  camera.position.z = T.MathUtils.clamp(camera.position.z, -7.94, -0.31);
  camera.position.y = 1.65;
}

// ============ 主循环 ============
let t = 0;
let lastFrame = 0;
let aim = null;
let nextAim = 0;
let nextHint = 0;
let nextShadow = 0;
let slowFrames = 0, fastFrames = 0;
function adaptQuality(elapsed) {
  if (!active || elapsed <= 0 || elapsed > 0.1) return;
  if (elapsed > 1 / 26) { slowFrames++; fastFrames = 0; }
  else if (elapsed < 1 / 54) { fastFrames++; slowFrames = 0; }
  else { slowFrames = 0; fastFrames = 0; }
  if (slowFrames >= 20 && renderPixelRatio > 0.8) {
    changePixelRatio(renderPixelRatio - 0.15);
    slowFrames = 0;
  } else if (fastFrames >= 360 && renderPixelRatio < MAX_PIXEL_RATIO) {
    changePixelRatio(renderPixelRatio + 0.1);
    fastFrames = 0;
  }
}
function impactBell(index, strength) { audio.play('impact', index, strength); }

function draw(ms) {
  const elapsed = lastFrame ? (ms - lastFrame) * 0.001 : 0.016;
  lastFrame = ms;
  const dt = Math.min(elapsed, 0.05);
  if (!document.hidden) t += elapsed;
  adaptQuality(elapsed);

  updateMovement(dt);
  town.update(t, dt);
  shell.update?.(t);
  tree.update(t, dt, false, impactBell);
  details.update(t, dt);
  music.update(dt);
  cakeTable.update(t, dt);
  fireworks.update(t, dt, camera, renderer);
  for (const s of socks) {
    s.v += (-49 * s.angle - 6 * s.v) * dt;
    s.angle += s.v * dt;
    s.p.rotation.z = s.rest + s.angle;
  }
  for (const b of floaters) {
    if (!b.p.visible && t > b.respawn) {
      b.p.visible = true; b.kicks = 0;
      b.p.position.copy(b.base); b.v.set(0, 0, 0);
    }
    b.p.position.addScaledVector(b.v, dt);
    b.v.addScaledVector(v(b.base.x, b.base.y, b.base.z).sub(b.p.position), dt * 1.4);
    b.v.multiplyScalar(Math.exp(-dt * 0.81));
    b.p.rotation.z = Math.sin(t * 0.9 + b.phase) * (0.096 + Math.abs(b.v.x) * 0.21);
    b.p.position.y += Math.cos(t * 1.4 + b.phase) * dt * 0.075;
  }
  if (giftFX) giftFX.update(t, dt, false, false, false, camera);
  for (const { proxy, bead } of beadTargets) {
    proxy.position.copy(bead.m.position);
    proxy.visible = bead.m.visible;
  }

  if (t >= nextAim) {
    nextAim = t + 1 / 12;
    const pt = locked ? centerAim : hover ? pointer(hover.x, hover.y) : null;
    aim = active && pt ? hit(pt) : null;
    if (locked) crosshair.dataset.hit = String(Boolean(actionLabel(aim)));
    if (!locked && active) canvas.style.cursor = down?.dragged ? 'grabbing' : actionLabel(aim) ? 'pointer' : 'grab';
  }
  if (active && !locked && t >= nextHint) {
    nextHint = t + 0.15;
    const label = actionLabel(aim);
    if (label) hintEl.textContent = label;
    else if (t < noticeUntil) hintEl.textContent = notice;
    else if (!down) refreshHint();
  } else if (active && locked && noticeUntil) {
    if (t < noticeUntil) hintEl.textContent = notice;
    else { noticeUntil = 0; refreshHint(); }
  }
  updateCakeNote();

  spark.update({ scene, camera });
  if (t >= nextShadow) {
    renderer.shadowMap.needsUpdate = true;
    nextShadow = t + 0.2;
  }
  composer.render();
}

// ============ 启动 ============
async function run() {
  giftFX = await makeGifts(cabin);
  // 礼盒均低于膝盖，不使用额外放大碰撞区，避免礼盒与家具碰撞框连成死角。
  registerInteractions();
  await spark.update({ scene, camera });
  await renderer.compileAsync(scene, camera);
  // 预热高斯网格：全透明参与一次渲染，提前完成着色器编译与缓冲上传。
  giftFX.warm();
  await spark.update({ scene, camera });
  composer.render();
  giftFX.cool();
  sceneReady = true;
  enterEl.textContent = '点 击 进 入';
  renderer.setAnimationLoop(draw);
  // 某些嵌入式浏览器会暂停 requestAnimationFrame，备用定时器保证场景可玩。
  setTimeout(() => {
    if (lastFrame || document.hidden) return;
    renderer.setAnimationLoop(null);
    setInterval(() => draw(performance.now()), 1000 / 30);
  }, 1400);
}
run().catch((err) => {
  console.error(err);
  overlay.querySelector('h1').textContent = '场景启动失败';
  overlay.querySelector('.sub').textContent = '请使用支持 WebGL2 的浏览器并刷新';
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});
