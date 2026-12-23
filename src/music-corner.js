// 原作音乐角：扶手椅、边几、落地灯、地毯与 33 RPM 黑胶唱片机
import * as T from 'three';
import {
  v, mesh, box, group, rod, tube, roundedBlock as extrudedBlock,
  metal, canvasMap, luminous, sign,
} from './geometry.js';
import { makePeaceApplePile } from './peace-apple.js';

function roundedBlock(w, h, ...dimensions) {
  const geometry = extrudedBlock(w, h, ...dimensions);
  const { position, normal, uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) {
    if (Math.abs(normal.getZ(i)) < 0.95) continue;
    uv.setXY(i, 0.5 + position.getX(i) / (w + 0.1), 0.5 + position.getY(i) / (h + 0.1));
  }
  return geometry;
}

function rugMap() {
  return canvasMap(512, 768, (c, w, h) => {
    const rand = (() => { let s = 1885; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();
    c.fillStyle = '#733d30'; c.fillRect(0, 0, w, h);
    for (const [offset, color, width] of [[21, '#302722', 14], [37, '#b37858', 4], [49, '#4b2a22', 12], [61, '#bc8862', 3]]) {
      c.strokeStyle = color; c.lineWidth = width;
      c.strokeRect(offset, offset, w - offset * 2, h - offset * 2);
    }
    for (const y of [184, 384, 584]) {
      for (const [r, color] of [[148, '#4b2b24'], [126, '#a56249'], [103, '#d09e71'], [83, '#674139'], [53, '#9f5d45'], [31, '#cf9c72']]) {
        c.fillStyle = color; c.beginPath();
        c.moveTo(256, y - r * 0.61); c.lineTo(256 + r, y);
        c.lineTo(256, y + r * 0.61); c.lineTo(256 - r, y); c.fill();
      }
    }
    for (let i = 0; i < 40000; i++) {
      c.fillStyle = i % 2 ? '#f9c99c33' : '#230e0b57';
      c.fillRect(rand() * w, rand() * h, 1 + rand() * 4, 1);
    }
  });
}

export function makeMusicCorner(parent, m) {
  const rug = mesh(parent, new T.PlaneGeometry(2.86, 2.49),
    metal('#ffffff', 0.96, 0, { map: rugMap() }), [2.28, 0.023, -6.75]);
  rug.rotation.x = -Math.PI / 2;
  rug.receiveShadow = true;

  // 扶手椅（与视频 30–33 秒相同布局）
  const p = group(parent, [2.76, 0, -7.18]);
  p.rotation.y = -0.24;
  const walnut = metal('#4f3025', 0.49, 0.07);
  const fabric = metal('#302c2b', 0.9, 0);
  const fabricTop = metal('#45403d', 0.93, 0);
  const padded = (pos, w, h, d, mat, angle = 0) => {
    const cushion = mesh(p, roundedBlock(w, h, Math.min(h * 0.47, 0.1), d, null, 0.043), mat, pos);
    cushion.rotation.x = angle;
    cushion.castShadow = true;
  };
  padded([0, 0.38, -0.53], 1.22, 0.27, 1.02, fabric);
  padded([0, 0.577, -0.49], 1.13, 0.145, 0.99, fabricTop);
  padded([0, 0.97, -0.563], 1.22, 0.83, 0.18, fabric, -0.16);
  for (const x of [-0.698, 0.698]) {
    for (const z of [-0.43, 0.42]) rod(p, walnut, v(x * 1.06, 0.045, z * 1.16), v(x, 0.79, z), 0.048);
    mesh(p, roundedBlock(0.133, 0.087, 0.037, 1.01, null, 0.015), walnut, [x, 0.825, -0.52]);
    box(p, m.brass, [x, 0.076, 0.455], [0.096, 0.105, 0.09]);
  }
  const cushion = mesh(p, roundedBlock(0.41, 0.41, 0.13, 0.105, null, 0.057),
    metal('#8d5544', 0.89, 0), [0.28, 0.91, -0.283]);
  cushion.rotation.set(-0.32, 0, 0.26);
  // 座垫上的一堆平安果
  makePeaceApplePile(p, [-0.3, 0.6925, -0.13], 1);

  // 落地灯
  const lamp = group(parent, [3.52, 0, -7.72]);
  mesh(lamp, new T.CylinderGeometry(0.15, 0.204, 0.063, 26), m.dark, [0, 0.041, 0]);
  rod(lamp, m.brass, v(0, 0.057, 0), v(0, 2.1, 0), 0.026);
  const shade = metal('#f1d7b4', 0.81, 0, {
    emissive: '#f0b070', emissiveIntensity: 0.26, side: T.DoubleSide,
  });
  mesh(lamp, new T.CylinderGeometry(0.186, 0.302, 0.37, 40, 1, true), shade, [0, 2.07, 0]);
  for (const [radius, y] of [[0.186, 2.256], [0.303, 1.886]])
    mesh(lamp, new T.TorusGeometry(radius, 0.009, 6, 36).rotateX(Math.PI / 2), m.brass, [0, y, 0]);
  mesh(lamp, new T.SphereGeometry(1, 16, 12), luminous('#ffd4a1', 2.2), [0, 1.955, 0], [0.067, 0.074, 0.067]);
  const light = new T.PointLight('#ffc184', 4.6, 3.45, 2);
  light.position.set(-0.08, 1.83, 0.09);
  lamp.add(light);

  // 小边几 + 黑胶唱片机
  const table = group(parent, [-2.75, 0, -6.99]);
  for (const x of [-0.279, 0.279])
    for (const z of [-0.243, 0.243]) rod(table, walnut, v(x * 1.13, 0.032, z * 1.13), v(x, 0.714, z), 0.033);
  box(table, walnut, [0, 0.718, 0], [0.72, 0.083, 0.63]);
  box(table, m.dark, [0, 0.22, 0], [0.57, 0.026, 0.49]);

  const deck = group(table, [0, 0.758, 0]);
  mesh(deck, roundedBlock(0.655, 0.107, 0.039, 0.499, null, 0.016), walnut, [0, 0.064, -0.252]);
  box(deck, m.black, [0, 0.127, 0], [0.625, 0.039, 0.494]);
  const record = group(deck, [-0.071, 0.153, -0.018]);
  const blackVinyl = metal('#181719', 0.28, 0.22);
  mesh(record, new T.CylinderGeometry(0.203, 0.203, 0.012, 47), blackVinyl);
  for (const r of [0.093, 0.121, 0.15, 0.178, 0.194])
    mesh(record, new T.TorusGeometry(r, 0.0015, 4, 39).rotateX(Math.PI / 2), m.dark, [0, 0.007, 0]);
  const labelMats = [metal('#a7593e', 0.8, 0), metal('#d98a9a', 0.8, 0)];
  const label = mesh(record, new T.CylinderGeometry(0.064, 0.064, 0.003, 25), labelMats[0], [0, 0.008, 0]);
  box(record, m.brass, [0.028, 0.012, 0], [0.039, 0.002, 0.012]);
  rod(deck, m.rim, v(-0.071, 0.149, -0.018), v(-0.071, 0.184, -0.018), 0.007);
  mesh(deck, new T.CylinderGeometry(0.043, 0.043, 0.033, 15), m.brass, [0.23, 0.162, -0.177]);
  const arm = group(deck, [0.23, 0.182, -0.177]);
  tube(arm, [[0, 0, 0], [0, 0.018, 0.095], [-0.025, 0.011, 0.257]], 0.009, m.lightMetal, false, 9);
  box(arm, m.brass, [-0.025, 0.008, 0.268], [0.046, 0.024, 0.053]);
  const led = box(deck, m.rim, [0.247, 0.155, 0.166], [0.038, 0.011, 0.028]);
  sign(deck, ['A-33'], [0.204, 0.076, 0.263], [0.16, 0.042], '#d6a773');

  let playing = false, speed = 0;
  return {
    deck,
    get playing() { return playing; },
    toggle() {
      playing = !playing;
      led.material = playing ? m.warm : m.rim;
      return playing;
    },
    setTrack(index) {
      label.material = labelMats[index % labelMats.length];
    },
    update(dt) {
      speed = T.MathUtils.damp(speed, playing ? 1.7 : 0, 4.5, dt);
      record.rotation.y += speed * dt;
      arm.rotation.y = T.MathUtils.damp(arm.rotation.y, playing ? -0.67 : 0, 4.5, dt);
    },
  };
}
