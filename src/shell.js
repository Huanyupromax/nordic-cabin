// 北欧松木小屋壳体：木板房、大落地窗、褶皱窗帘、霜花、积雪与暖彩灯链
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { metal, luminous, box, group } from './geometry.js';

export const ROOM = { w: 8.3, d: 8.3, h: 4.6, x: 4.15, zf: 0, zb: -8.3 };
export const WIN = { x0: -1.75, x1: 3.25, y0: 0.55, y1: 3.85 };
export const DOOR = { x0: -0.65, x1: 0.65, y1: 2.25 };

const texLoader = new T.TextureLoader();
function loadTex(path, rx = 1, ry = 1, srgb = true) {
  const t = texLoader.load('assets/textures/' + path);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(rx, ry);
  if (srgb) t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function mergeShellMeshes(shell) {
  const buckets = new Map();
  for (const obj of [...shell.children]) {
    if (!obj.isMesh || Array.isArray(obj.material)) continue;
    obj.updateMatrix();
    const source = obj.geometry.clone();
    const geo = (source.index ? source.toNonIndexed() : source).applyMatrix4(obj.matrix);
    if (source !== geo) source.dispose();
    if (!buckets.has(obj.material.uuid)) buckets.set(obj.material.uuid, { material: obj.material, items: [] });
    buckets.get(obj.material.uuid).items.push({ obj, geo });
  }
  for (const { material, items } of buckets.values()) {
    if (items.length < 2) { items[0].geo.dispose(); continue; }
    const merged = mergeGeometries(items.map((item) => item.geo), false);
    for (const item of items) item.geo.dispose();
    if (!merged) continue;
    let cast = false, receive = false;
    for (const { obj } of items) {
      cast ||= obj.castShadow; receive ||= obj.receiveShadow;
      shell.remove(obj);
    }
    const combined = new T.Mesh(merged, material);
    combined.castShadow = cast; combined.receiveShadow = receive;
    shell.add(combined);
  }
  for (const child of shell.children) {
    if (!child.isMesh) continue;
    child.updateMatrix(); child.matrixAutoUpdate = false;
  }
}
function radialTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.18, 'rgba(255,255,255,.85)');
  r.addColorStop(0.5, 'rgba(255,255,255,.18)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(c);
}
function frostTexture() {
  const c = document.createElement('canvas'); c.width = 768; c.height = 512;
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  let seed = 731;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const corners = [[0, 0, 0], [768, 0, Math.PI / 2], [0, 512, -Math.PI / 2], [768, 512, Math.PI]];
  for (const [cx, cy, base] of corners) {
    for (let i = 0; i < 42; i++) {
      const a = base + (rand() - 0.5) * Math.PI * 0.72;
      const len = 18 + rand() * 90;
      const x = cx + Math.cos(a) * len;
      const y = cy + Math.sin(a) * len;
      g.strokeStyle = `rgba(225,242,255,${0.18 + rand() * 0.34})`;
      g.lineWidth = 0.6 + rand() * 1.2;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(x, y); g.stroke();
      for (const f of [0.45, 0.7]) {
        const bx = cx + Math.cos(a) * len * f, by = cy + Math.sin(a) * len * f;
        const bl = len * 0.18;
        for (const side of [-1, 1]) {
          g.beginPath(); g.moveTo(bx, by);
          g.lineTo(bx + Math.cos(a + side * 0.72) * bl, by + Math.sin(a + side * 0.72) * bl);
          g.stroke();
        }
      }
    }
  }
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

export function makeShell(scene) {
  const shell = group(scene);
  const floorMat = new T.MeshStandardMaterial({
    map: loadTex('floor/Wood062_1K-JPG_Color.jpg', 3, 5),
    normalMap: loadTex('floor/Wood062_1K-JPG_NormalGL.jpg', 3, 5, false),
    roughnessMap: loadTex('floor/Wood062_1K-JPG_Roughness.jpg', 3, 5, false),
    color: 0xd9b489, roughness: 0.82, metalness: 0.03,
    normalScale: new T.Vector2(0.7, 0.7),
  });
  const wallMat = new T.MeshStandardMaterial({
    map: loadTex('floor/Wood062_1K-JPG_Color.jpg', 2, 4),
    normalMap: loadTex('floor/Wood062_1K-JPG_NormalGL.jpg', 2, 4, false),
    roughnessMap: loadTex('floor/Wood062_1K-JPG_Roughness.jpg', 2, 4, false),
    color: 0xf3dec0, roughness: 0.9, metalness: 0.02,
    normalScale: new T.Vector2(0.55, 0.55),
  });
  const ceilMat = new T.MeshStandardMaterial({
    map: loadTex('floor/Wood062_1K-JPG_Color.jpg', 3, 3),
    color: 0xd9b891, roughness: 0.92, metalness: 0.02,
  });
  const snowMat = new T.MeshStandardMaterial({
    map: loadTex('snow_diff.jpg', 4, 4), normalMap: loadTex('snow_nor.jpg', 4, 4, false),
    color: 0xdfe8f6, roughness: 0.95, metalness: 0,
  });
  const frameMat = metal('#9b7047', 0.58, 0.06);
  const trimMat = metal('#6e4a2c', 0.7, 0.05);
  const glassMat = new T.MeshPhysicalMaterial({
    color: 0xd9e8f5, transparent: true, opacity: 0.055,
    roughness: 0.03, metalness: 0, envMapIntensity: 1.2, side: T.DoubleSide,
  });

  const floor = new T.Mesh(new T.PlaneGeometry(ROOM.w, ROOM.d), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, (ROOM.zf + ROOM.zb) / 2);
  floor.receiveShadow = true; shell.add(floor);
  const ceil = new T.Mesh(new T.PlaneGeometry(ROOM.w, ROOM.d), ceilMat);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, ROOM.h, (ROOM.zf + ROOM.zb) / 2);
  shell.add(ceil);
  for (const bz of [-1.2, -3.6, -6.0]) box(shell, trimMat, [0, ROOM.h - 0.09, bz], [ROOM.w, 0.18, 0.22]);

  const { x: X, zf, zb, h: H } = ROOM;
  const wW = WIN.x1 - WIN.x0;
  box(shell, wallMat, [(-X + WIN.x0) / 2, H / 2, zb], [WIN.x0 + X, H, 0.22]);
  box(shell, wallMat, [(WIN.x1 + X) / 2, H / 2, zb], [X - WIN.x1, H, 0.22]);
  box(shell, wallMat, [0, WIN.y0 / 2, zb], [wW, WIN.y0, 0.22]);
  box(shell, wallMat, [0, (H + WIN.y1) / 2, zb], [wW, H - WIN.y1, 0.22]);

  // 圆角木窗框、内外双层套线
  const fz = zb + 0.07;
  const fbox = (pos, size, mat = frameMat, radius = 0.025) => {
    const m = new T.Mesh(new RoundedBoxGeometry(...size, 2, radius), mat);
    m.position.set(...pos); m.castShadow = true; m.receiveShadow = true; shell.add(m); return m;
  };
  fbox([0, WIN.y0, fz], [wW + 0.28, 0.17, 0.3]);
  fbox([0, WIN.y1, fz], [wW + 0.28, 0.17, 0.3]);
  fbox([WIN.x0, (WIN.y0 + WIN.y1) / 2, fz], [0.17, WIN.y1 - WIN.y0, 0.3]);
  fbox([WIN.x1, (WIN.y0 + WIN.y1) / 2, fz], [0.17, WIN.y1 - WIN.y0, 0.3]);
  for (const mx of [-0.1, 1.1]) fbox([mx, (WIN.y0 + WIN.y1) / 2, fz + 0.01], [0.09, WIN.y1 - WIN.y0, 0.25], frameMat, 0.016);
  fbox([0, (WIN.y0 + WIN.y1) / 2, fz + 0.01], [wW, 0.085, 0.25], frameMat, 0.014);
  // 内侧细压条
  const beadMat = metal('#c39a6c', 0.52, 0.04);
  fbox([0, WIN.y0 + 0.13, fz + 0.17], [wW - 0.12, 0.035, 0.035], beadMat, 0.01);
  fbox([0, WIN.y1 - 0.13, fz + 0.17], [wW - 0.12, 0.035, 0.035], beadMat, 0.01);

  const glass = new T.Mesh(new T.PlaneGeometry(wW, WIN.y1 - WIN.y0), glassMat);
  glass.position.set(0, (WIN.y0 + WIN.y1) / 2, zb + 0.02); shell.add(glass);
  const frost = new T.Mesh(new T.PlaneGeometry(wW - 0.12, WIN.y1 - WIN.y0 - 0.12),
    new T.MeshBasicMaterial({ map: frostTexture(), transparent: true, opacity: 0.65, depthWrite: false }));
  frost.position.set(0, (WIN.y0 + WIN.y1) / 2, zb + 0.045); shell.add(frost);

  // 窗台板与不规则积雪
  fbox([0, WIN.y0 + 0.045, zb + 0.2], [wW + 0.52, 0.09, 0.46], frameMat, 0.03);
  const sillSnow = new T.Mesh(new RoundedBoxGeometry(wW + 0.4, 0.08, 0.24, 2, 0.035), snowMat);
  sillSnow.position.set(0, WIN.y0 + 0.13, zb - 0.14); shell.add(sillSnow);
  for (let i = 0; i < 22; i++) {
    const s = new T.Mesh(new T.SphereGeometry(1, 10, 7), snowMat);
    const r = 0.07 + (i % 5) * 0.012;
    s.scale.set(r * 1.8, r * 0.45, r);
    s.position.set(WIN.x0 - 0.12 + i * (wW + 0.24) / 21, WIN.y0 + 0.18 + Math.sin(i * 2.3) * 0.015, zb - 0.12);
    shell.add(s);
  }

  // 窗帘杆、吊环与真正的褶皱布面
  const rodMat = metal('#c9a24b', 0.35, 0.6);
  const rodY = WIN.y1 + 0.19, rodZ = zb + 0.34;
  const rod = new T.Mesh(new T.CylinderGeometry(0.024, 0.024, wW + 1.65, 16), rodMat);
  rod.rotation.z = Math.PI / 2; rod.position.set(0, rodY, rodZ); shell.add(rod);
  for (const rx of [WIN.x0 - 0.85, WIN.x1 + 0.85]) {
    const finial = new T.Mesh(new T.SphereGeometry(0.055, 16, 12), rodMat);
    finial.position.set(rx, rodY, rodZ); shell.add(finial);
  }
  const curtainMat = new T.MeshStandardMaterial({ color: 0xd9c8b2, roughness: 0.97, metalness: 0, side: T.DoubleSide });
  for (const cx of [WIN.x0 - 0.34, WIN.x1 + 0.34]) {
    const geo = new T.PlaneGeometry(0.68, WIN.y1 - WIN.y0 - 0.08, 32, 12);
    const a = geo.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const u = (a.getX(i) + 0.34) / 0.68;
      const y = a.getY(i);
      a.setZ(i, Math.sin(u * Math.PI * 12) * 0.055 + Math.sin(u * Math.PI * 6) * 0.022);
      if (y < -1.5) a.setY(i, y + Math.sin(u * Math.PI * 6) * 0.025);
    }
    geo.computeVertexNormals();
    const curtain = new T.Mesh(geo, curtainMat);
    curtain.position.set(cx, (WIN.y0 + WIN.y1) / 2, zb + 0.38);
    curtain.castShadow = true; shell.add(curtain);
    for (let j = 0; j < 8; j++) {
      const ring = new T.Mesh(new T.TorusGeometry(0.037, 0.006, 6, 16), rodMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(cx - 0.3 + j * 0.086, rodY - 0.005, rodZ); shell.add(ring);
    }
  }

  // 三段自然下垂的灯链：深色软线、灯座、彩色灯泡与柔光
  const glowTex = radialTexture();
  const fairyPoints = [];
  for (let i = 0; i <= 72; i++) {
    const u = i / 72;
    fairyPoints.push(new T.Vector3(
      WIN.x0 - 0.55 + u * (wW + 1.1),
      WIN.y1 + 0.29 - Math.abs(Math.sin(u * Math.PI * 3)) * 0.27,
      zb + 0.49,
    ));
  }
  const fairyCurve = new T.CatmullRomCurve3(fairyPoints);
  shell.add(new T.Mesh(new T.TubeGeometry(fairyCurve, 120, 0.011, 6, false), metal('#26372b', 0.9, 0)));
  const bulbColors = [0xffd79a, 0xff7562, 0x8ed6a0, 0xffc26e];
  const bulbMats = bulbColors.map((color) => new T.MeshStandardMaterial({
    color, emissive: color, emissiveIntensity: 2.3, roughness: 0.28,
  }));
  const fairyGlows = [];
  for (let i = 0; i < 43; i++) {
    const p = fairyCurve.getPoint((i + 0.5) / 43);
    const socket = new T.Mesh(new T.CylinderGeometry(0.015, 0.019, 0.035, 8), rodMat);
    socket.position.copy(p); socket.position.y -= 0.018; shell.add(socket);
    const bulb = new T.Mesh(new T.SphereGeometry(0.032, 12, 9), bulbMats[i % bulbMats.length]);
    bulb.scale.y = 1.28; bulb.position.copy(p); bulb.position.y -= 0.06; shell.add(bulb);
    if (i % 2 === 0) {
      const glow = new T.Sprite(new T.SpriteMaterial({
        map: glowTex, color: bulbColors[i % bulbColors.length], transparent: true,
        opacity: 0.36, depthWrite: false, blending: T.AdditiveBlending,
      }));
      glow.position.copy(bulb.position); glow.scale.setScalar(0.22); shell.add(glow); fairyGlows.push(glow);
    }
  }

  // 前墙中央设置入口，避开左侧圣诞树与右侧床铺。
  box(shell, wallMat, [-X, H / 2, (zf + zb) / 2], [0.22, H, ROOM.d]);
  box(shell, wallMat, [X, H / 2, (zf + zb) / 2], [0.22, H, ROOM.d]);
  // 补全床头朝向的前墙，避免床后露出黑色虚空。
  const doorW = DOOR.x1 - DOOR.x0;
  const doorX = (DOOR.x0 + DOOR.x1) / 2;
  box(shell, wallMat, [(-X + DOOR.x0) / 2, H / 2, zf], [DOOR.x0 + X, H, 0.22]);
  box(shell, wallMat, [(DOOR.x1 + X) / 2, H / 2, zf], [X - DOOR.x1, H, 0.22]);
  box(shell, wallMat, [doorX, (H + DOOR.y1) / 2, zf], [doorW, H - DOOR.y1, 0.22]);
  fbox([DOOR.x0 - 0.05, DOOR.y1 / 2, zf - 0.02], [0.16, DOOR.y1 + 0.16, 0.3]);
  fbox([DOOR.x1 + 0.05, DOOR.y1 / 2, zf - 0.02], [0.16, DOOR.y1 + 0.16, 0.3]);
  fbox([doorX, DOOR.y1 + 0.06, zf - 0.02], [doorW + 0.2, 0.16, 0.3]);
  const doorMat = metal('#8b603b', 0.66, 0.04);
  fbox([doorX, DOOR.y1 / 2, zf - 0.08], [doorW - 0.1, DOOR.y1, 0.1], doorMat, 0.02);
  for (const dy of [0.55, 1.25, 1.85])
    fbox([doorX, dy, zf - 0.15], [doorW - 0.34, 0.5, 0.04], trimMat, 0.015);
  const handle = new T.Mesh(new T.SphereGeometry(0.055, 16, 12), rodMat);
  handle.position.set(DOOR.x1 - 0.28, 1.05, zf - 0.22); handle.castShadow = true; shell.add(handle);

  box(shell, trimMat, [0, 0.07, zb + 0.13], [ROOM.w, 0.14, 0.05]);
  box(shell, trimMat, [-X + 0.13, 0.07, (zf + zb) / 2], [0.05, 0.14, ROOM.d]);
  box(shell, trimMat, [X - 0.13, 0.07, (zf + zb) / 2], [0.05, 0.14, ROOM.d]);
  box(shell, trimMat, [0, 0.07, zf - 0.13], [ROOM.w, 0.14, 0.05]);

  const m = {
    hull: metal('#c9a377', 0.62, 0.12), armor: metal('#e0c199', 0.59, 0.12),
    dark: metal('#3a2a1e', 0.55, 0.18), rim: trimMat, bronze: frameMat,
    lightMetal: metal('#c0a68e', 0.5, 0.2), brass: rodMat,
    black: metal('#190f0c', 0.54, 0.24), warm: luminous('#f0b070', 1.65),
    softWarm: luminous('#f0b070', 0.83), cool: luminous('#97bdbe', 0.82),
  };
  mergeShellMeshes(shell);
  return {
    shell, m, floorMat, wallMat, ceilMat, snowMat, frameMat, glass,
    update(t) {
      bulbMats.forEach((mat, i) => { mat.emissiveIntensity = 2.15 + Math.sin(t * 1.7 + i * 1.9) * 0.35; });
      fairyGlows.forEach((g, i) => { g.material.opacity = 0.27 + Math.sin(t * 1.35 + i * 0.83) * 0.08; });
    },
  };
}
