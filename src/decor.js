// =============================================================
// 屋内小陈设：圣诞袜 ×3、气球 ×3（取自原作 ship.js，几何/材质接入本工程）
// =============================================================
import * as T from 'three';
import { mesh, sphere, box, group, tube, metal, canvasMap, random, TAU, v } from './geometry.js';

// ---- 圣诞袜 ----
const sockShape = new T.Shape();
sockShape.moveTo(-0.125, 0.04);
sockShape.lineTo(0.121, 0.04);
sockShape.quadraticCurveTo(0.146, -0.17, 0.124, -0.3);
sockShape.quadraticCurveTo(0.119, -0.354, -0.02, -0.45);
sockShape.quadraticCurveTo(-0.228, -0.59, -0.307, -0.472);
sockShape.quadraticCurveTo(-0.37, -0.39, -0.248, -0.328);
sockShape.lineTo(-0.114, -0.274);
sockShape.quadraticCurveTo(-0.136, -0.106, -0.125, 0.04);
const sockGeo = new T.ExtrudeGeometry(sockShape, {
  depth: 0.06, bevelEnabled: true,
  bevelThickness: 0.026, bevelSize: 0.02, bevelSegments: 2, curveSegments: 12,
});
const fabric = canvasMap(256, 256, (c, w, h) => {
  c.fillStyle = '#957c67';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 22; i++)
    for (let j = 0; j < 24; j++) {
      c.strokeStyle = j % 2 ? '#f2d7c4' : '#594238';
      const x = i * 12, y = j * 11;
      c.beginPath();
      c.moveTo(x - 5, y);
      c.quadraticCurveTo(x, y + 13, x + 5, y);
      c.stroke();
    }
}, false);
const cuff = metal('#e4c9a0', 1, 0, { bumpMap: fabric, bumpScale: 0.045 });

export function makeStockings(rail) {
  const brass = metal('#c8956a', 0.43, 0.59);
  return [-0.59, 0, 0.59].map((x, i) => {
    const p = group(rail, [x, -0.006, -0.044]);
    p.rotation.z = [-0.16, 0.08, 0.21][i];
    mesh(
      p, sockGeo,
      metal(['#832c30', '#9c4c39', '#7d312d'][i], 0.97, 0, { bumpMap: fabric, bumpScale: 0.067 }),
      [0, -0.06, 0],
    );
    mesh(p, new T.BoxGeometry(0.296, 0.142, 0.076), cuff, [0, -0.052, -0.025]);
    for (let j = 0; j < 7; j++)
      sphere(p, cuff,
        [-0.091 + Math.cos((j * TAU) / 7) * 0.057, -0.305 + Math.sin((j * TAU) / 7) * 0.057, -0.036],
        [0.014, 0.014, 0.012]);
    sphere(p, brass, [0, 0.021, -0.021], [0.034, 0.034, 0.021]);
    return { p, rest: p.rotation.z, v: 0, angle: 0 };
  });
}

// ---- 气球 ----
export function makeBalloons(parent) {
  const tints = ['#a1232e', '#b18144', '#b03931'];
  const brass = metal('#c8956a', 0.43, 0.59);
  return [
    [-3.59, 3.49, -2.88],
    [-3.53, 2.85, -3.54],
    [3.85, 2.15, -4.29],
  ].map((pos, i) => {
    const p = group(parent, pos);
    const color = metal(tints[i], 0.26, 0.6, { envMapIntensity: 1.28 });
    p.rotation.z = [-0.14, 0.19, 0.21][i];
    sphere(p, color, [0, 0, 0], [0.223, 0.295, 0.218]);
    mesh(p, new T.ConeGeometry(0.055, 0.072, 12), color, [0, -0.296, 0]);
    tube(p, [
      [0, -0.302, 0], [0.061, -0.47, 0.025], [0.03, -0.67, -0.02], [0.101, -0.81, 0.031],
    ], 0.005, brass, false, 11);
    return { p, base: v(...pos), v: v(), phase: i * 2.1, kicks: 0, respawn: 0 };
  });
}
