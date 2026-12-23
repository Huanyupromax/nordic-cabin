// 扶手椅上的平安果：红苹果 + 玻璃纸包装 + 丝带蝴蝶结 + "平安"吊牌
import * as T from 'three';
import { v, mesh, box, group, rod, metal, canvasMap, random, TAU, up } from './geometry.js';

const R = 0.058;           // 苹果半径
const CENTER = 0.813 * R;  // 球心离底面的高度
const TOUCH = 0.066;       // 苹果之间保持的半径（比果体略大，避免包装互相穿帮）

let parts = null;

// 把一只平安果拆成零件（几何体 + 材质 + 局部矩阵），所有平安果共用同一套
function buildParts() {
  if (parts) return parts;
  const root = new T.Group();

  // 苹果：把球体顶部和底部压出凹窝，肩部略宽
  const body = new T.SphereGeometry(1, 40, 28);
  const pos = body.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const dimple = Math.exp(-(x * x + z * z) / 0.09);
    const widen = 1 + 0.08 * (1 - y * y);
    pos.setXYZ(i, x * widen, y * (y > 0 ? 1 - 0.34 * dimple : 1 - 0.2 * dimple), z * widen);
  }
  body.computeVertexNormals();
  const apple = group(root, [0, CENTER, 0]);
  mesh(apple, body, metal('#b3141f', 0.24, 0.04), [0, 0, 0], [R, R * 0.92, R]);
  const top = 0.66 * 0.92 * R;
  rod(apple, metal('#5a3a22', 0.8, 0), v(0, top - 0.004, 0), v(0.006, top + 0.026, 0.004), 0.0028);
  const leaf = mesh(apple, new T.SphereGeometry(1, 12, 8), metal('#4f8a3c', 0.6, 0.02),
    [0.019, top + 0.014, 0.006], [0.02, 0.003, 0.009]);
  leaf.rotation.set(0.2, 0.4, 0.5);

  // 玻璃纸：下半包住苹果，在颈部收拢，上半再张开（收得比较低，叠起来时上层更容易露出来）
  const film = new T.MeshStandardMaterial({
    color: '#eaf6ff', transparent: true, opacity: 0.16, roughness: 0.12, metalness: 0,
    side: T.DoubleSide, depthWrite: false,
  });
  mesh(root, new T.CylinderGeometry(0.03, 0.088, 0.13, 28, 1, true), film, [0, 0.065, 0]);
  mesh(root, new T.CylinderGeometry(0.056, 0.03, 0.06, 28, 1, true), film, [0, 0.16, 0]);

  // 丝带：颈部一圈 + 蝴蝶结
  const ribbon = metal('#c9a24a', 0.35, 0.55);
  mesh(root, new T.TorusGeometry(0.031, 0.0042, 8, 28).rotateX(Math.PI / 2), ribbon, [0, 0.13, 0]);
  for (const side of [-1, 1]) {
    const loop = mesh(root, new T.TorusGeometry(0.017, 0.0036, 8, 20), ribbon, [side * 0.02, 0.136, 0.034]);
    loop.rotation.set(0.25, side * 0.55, side * 0.35);
    const tail = box(root, ribbon, [side * 0.011, 0.106, 0.037], [0.007, 0.05, 0.002]);
    tail.rotation.z = side * 0.28;
  }
  mesh(root, new T.SphereGeometry(0.0062, 10, 8), ribbon, [0, 0.135, 0.036]);

  // 吊牌：平安
  const tagMap = canvasMap(256, 160, (c, w, h) => {
    c.fillStyle = '#a3161f';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#e9c46a';
    c.lineWidth = 6;
    c.strokeRect(10, 10, w - 20, h - 20);
    c.fillStyle = '#f6dc9c';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '700 84px "PingFang SC", "Microsoft YaHei", sans-serif';
    c.fillText('平安', w / 2, h / 2 + 4);
  });
  const tag = group(root, [0, 0.072, 0.07]);
  tag.rotation.x = -0.32;
  box(tag, metal('#a3161f', 0.6, 0.05), [0, 0, 0], [0.056, 0.036, 0.003]);
  mesh(tag, new T.PlaneGeometry(0.054, 0.034), metal('#ffffff', 0.5, 0, { map: tagMap }), [0, 0, 0.0018]);
  rod(root, metal('#e9c46a', 0.5, 0.4), v(0, 0.128, 0.034), v(0, 0.091, 0.066), 0.0012);

  root.updateMatrixWorld(true);
  parts = [];
  root.traverse((o) => {
    if (o.isMesh) parts.push({ geometry: o.geometry, material: o.material, matrix: o.matrixWorld.clone() });
  });
  return parts;
}

// 单只平安果（底面中心在 at）
export function makePeaceApple(parent, at = [0, 0, 0], scale = 1) {
  const root = group(parent, at);
  root.scale.setScalar(scale);
  for (const part of buildParts()) mesh(root, part.geometry, part.material).applyMatrix4(part.matrix);
  return root;
}

// 让一堆球在座垫上落稳：重力 + 球与球互斥 + 四周挡边，返回每只的球心位置
function settle(spots, bounds) {
  const n = spots.length;
  const pos = spots.map((s) => v(s.x, s.y, s.z));
  const vel = spots.map(() => v());
  const d = v();
  const dt = 1 / 240;
  for (let step = 0; step < 1600; step++) {
    for (let i = 0; i < n; i++) {
      vel[i].y -= 9.8 * dt;
      vel[i].multiplyScalar(0.97);
      pos[i].addScaledVector(vel[i], dt);
    }
    for (let iter = 0; iter < 8; iter++) {
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          d.subVectors(pos[j], pos[i]);
          const dist = d.length();
          const min = TOUCH * (spots[i].s + spots[j].s) * 0.5;
          if (dist >= min || dist < 1e-6) continue;
          d.multiplyScalar(1 / dist);
          const push = (min - dist) * 0.5;
          pos[i].addScaledVector(d, -push);
          pos[j].addScaledVector(d, push);
          const vn = (vel[j].x - vel[i].x) * d.x + (vel[j].y - vel[i].y) * d.y + (vel[j].z - vel[i].z) * d.z;
          if (vn < 0) {
            vel[i].addScaledVector(d, vn * 0.5);
            vel[j].addScaledVector(d, -vn * 0.5);
          }
        }
      }
      for (let i = 0; i < n; i++) {
        const floor = R * spots[i].s;
        if (pos[i].y < floor) { pos[i].y = floor; if (vel[i].y < 0) vel[i].y = 0; }
        if (pos[i].x < bounds.x0 + floor) pos[i].x = bounds.x0 + floor;
        if (pos[i].x > bounds.x1 - floor) pos[i].x = bounds.x1 - floor;
        if (pos[i].z < bounds.z0 + floor) pos[i].z = bounds.z0 + floor;
        if (pos[i].z > bounds.z1 - floor) pos[i].z = bounds.z1 - floor;
      }
    }
  }
  return pos;
}

// 一堆叠起来的平安果：底层 6 只（3+2+1 三角排布），中间 3 只，顶上 1 只，
// 每只的位置带一点随机偏差、个头略有差别，包装口略微朝外倾斜，看起来是自然堆起来的而不是摆格子。
export function makePeaceApplePile(parent, at, scale = 1, seed = 20261225) {
  const rand = random(seed);
  const jitter = (amount) => (rand() - 0.5) * 2 * amount;
  const d = TOUCH * 2;                 // 相邻两只的间距
  const lift = d * Math.sqrt(2 / 3);   // 上层比下层高出的距离
  const row = d * Math.sqrt(3) / 2;    // 相邻两排的间距
  const spots = [];
  [3, 2, 1].forEach((count, r) => {
    for (let i = 0; i < count; i++) {
      spots.push({ x: (i - (count - 1) / 2) * d + jitter(0.011), y: R, z: (r - 1) * row + jitter(0.011), s: 1 + jitter(0.06) });
    }
  });
  [[-d / 2, -row / 3], [d / 2, -row / 3], [0, row / 3]].forEach(([x, z]) => {
    spots.push({ x: x + jitter(0.012), y: R + lift, z: z + jitter(0.012), s: 1 + jitter(0.06) });
  });
  spots.push({ x: jitter(0.01), y: R + lift * 2, z: jitter(0.01), s: 1 + jitter(0.04) });
  const pos = settle(spots, { x0: -0.3, x1: 0.3, z0: -0.185, z1: 0.19 });

  const root = group(parent, at);
  root.scale.setScalar(scale);
  const dummy = new T.Object3D();
  const matrix = new T.Matrix4();
  const core = v(0, 0.02, 0);
  const axis = v(), flat = v(), out = v();
  const yaw = new T.Quaternion();
  const matrixOf = (spot, c) => {
    // 包装口朝"从堆心向外"的方向倾斜，越靠外的越斜，顶上那只基本立着
    flat.set(c.x - core.x, 0, c.z - core.z);
    if (flat.lengthSq() > 1e-8) flat.normalize();
    out.copy(c).sub(core).normalize();
    axis.set(0, 1 + 0.35 * Math.max(0, out.y), 0).addScaledVector(flat, 0.2);
    axis.x += jitter(0.05);
    axis.z += jitter(0.05);
    axis.normalize();
    dummy.position.copy(c).addScaledVector(axis, -CENTER * spot.s);
    dummy.quaternion.setFromUnitVectors(up, axis).multiply(yaw.setFromAxisAngle(up, rand() * TAU));
    dummy.scale.setScalar(spot.s);
    dummy.updateMatrix();
    return dummy.matrix;
  };
  for (const part of buildParts()) {
    const inst = new T.InstancedMesh(part.geometry, part.material, spots.length);
    spots.forEach((spot, i) => inst.setMatrixAt(i, matrix.multiplyMatrices(matrixOf(spot, pos[i]), part.matrix)));
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    root.add(inst);
  }
  return root;
}
