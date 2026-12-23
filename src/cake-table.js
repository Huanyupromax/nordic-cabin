// 扶手椅旁的小边几 + 生日蛋糕：点击蛋糕会弹出祝福语
import * as T from 'three';
import { v, mesh, box, group, rod, metal, luminous, canvasMap } from './geometry.js';

// ============ 可修改：点击蛋糕后依次弹出的文字（每点一次换一条，循环播放） ============
export const CAKE_MESSAGES = [
  '生日快乐！',
  '希望我的宝宝每天都开心！',
  '新的一岁，岁岁平安！',
  '身体健康，顺心如意！少生气嘟！！',
];
// 每条文字停留多少秒后消失
export const CAKE_MESSAGE_SECONDS = 3.2;

// 边几的位置与半径（碰撞也用这组数）
export const CAKE_TABLE = { x: 1.5, z: -7.38, radius: 0.27 };

const TABLE_TOP = 0.72; // 桌面高度
const CAKE_SCALE = 1.28; // 蛋糕整体放大倍数

export function makeCakeTable(parent, m) {
  const root = group(parent, [CAKE_TABLE.x, 0, CAKE_TABLE.z]);
  const walnut = metal('#4f3025', 0.49, 0.07);

  // 圆边几：桌面、桌腿、底座
  mesh(root, new T.CylinderGeometry(CAKE_TABLE.radius, CAKE_TABLE.radius, 0.032, 48), walnut, [0, TABLE_TOP - 0.016, 0]);
  mesh(root, new T.TorusGeometry(CAKE_TABLE.radius - 0.004, 0.007, 8, 48).rotateX(Math.PI / 2), m.brass, [0, TABLE_TOP - 0.016, 0]);
  rod(root, walnut, v(0, 0.05, 0), v(0, TABLE_TOP - 0.03, 0), 0.028);
  mesh(root, new T.SphereGeometry(0.046, 20, 14), m.brass, [0, TABLE_TOP * 0.52, 0]);
  mesh(root, new T.CylinderGeometry(0.15, 0.185, 0.04, 40), walnut, [0, 0.02, 0]);

  const cake = group(root, [0, TABLE_TOP, 0]);
  const cream = metal('#fff6ea', 0.62, 0.02);
  const pink = metal('#f3b6b4', 0.68, 0.02);
  const red = metal('#c9283a', 0.42, 0.05);
  const chocolate = metal('#4a2a1c', 0.55, 0.05);

  // 托盘、蛋糕体、顶部奶油
  mesh(cake, new T.CylinderGeometry(0.2, 0.186, 0.012, 48), metal('#f6f1ea', 0.32, 0.05), [0, 0.006, 0]);
  mesh(cake, new T.CylinderGeometry(0.15, 0.153, 0.1, 48), pink, [0, 0.062, 0]);
  mesh(cake, new T.CylinderGeometry(0.156, 0.156, 0.02, 48), cream, [0, 0.122, 0]);
  mesh(cake, new T.TorusGeometry(0.153, 0.012, 8, 48).rotateX(Math.PI / 2), cream, [0, 0.018, 0]);

  // 奶油沿边缘往下滴
  const drip = new T.SphereGeometry(1, 10, 8);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const len = 0.02 + (i % 3) * 0.012;
    mesh(cake, drip, cream, [Math.cos(a) * 0.153, 0.118 - len * 0.5, Math.sin(a) * 0.153], [0.013, len * 0.5 + 0.012, 0.013]);
  }

  // 一圈奶油花和草莓
  const swirl = new T.SphereGeometry(1, 12, 10);
  const berry = new T.ConeGeometry(0.0155, 0.032, 10);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const x = Math.cos(a) * 0.118, z = Math.sin(a) * 0.118;
    mesh(cake, swirl, cream, [x, 0.141, z], [0.024, 0.017, 0.024]);
    mesh(cake, berry, red, [x, 0.171, z]);
  }

  // 蜡烛与火苗
  const flames = [];
  const candle = new T.CylinderGeometry(0.0055, 0.0055, 0.07, 10);
  const flameShape = new T.SphereGeometry(1, 10, 8);
  ['#f2c14e', '#7fc8f8', '#f58fb0', '#9be28a', '#c9a2f2'].forEach((color, i) => {
    const a = (i / 5) * Math.PI * 2 + 0.5;
    const x = Math.cos(a) * 0.062, z = Math.sin(a) * 0.062;
    mesh(cake, candle, metal(color, 0.55, 0.02), [x, 0.167, z]);
    flames.push(mesh(cake, flameShape, luminous('#ffcf7a', 2.6), [x, 0.215, z], [0.0075, 0.015, 0.0075]));
  });

  // 巧克力牌：生日快乐
  const plaqueMap = canvasMap(512, 160, (c, w, h) => {
    c.fillStyle = '#4a2a1c';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#f6d9a8';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '600 96px "PingFang SC", "Microsoft YaHei", sans-serif';
    c.fillText('生日快乐', w / 2, h / 2 + 4);
  });
  box(cake, chocolate, [0, 0.152, 0], [0.112, 0.038, 0.01]);
  mesh(cake, new T.PlaneGeometry(0.108, 0.034), metal('#ffffff', 0.5, 0, { map: plaqueMap }), [0, 0.152, 0.0055]);

  let age = 1;
  cake.scale.setScalar(CAKE_SCALE);
  return {
    root,
    cake,
    // 文字气泡锚点：蛋糕上方
    anchor: v(CAKE_TABLE.x, TABLE_TOP + 0.3 * CAKE_SCALE, CAKE_TABLE.z),
    bounce() { age = 0; },
    update(t, dt) {
      age += dt;
      const k = age < 0.6 ? Math.sin(age * 15) * Math.exp(-age * 7) * 0.085 : 0;
      cake.scale.set(CAKE_SCALE * (1 + k), CAKE_SCALE * (1 - k * 0.8), CAKE_SCALE * (1 + k));
      flames.forEach((f, i) => {
        const flicker = 1 + 0.16 * Math.sin(t * 13 + i * 2.1) + 0.07 * Math.sin(t * 29 + i);
        f.scale.set(0.0075 * (1 + 0.05 * Math.sin(t * 17 + i)), 0.015 * flicker, 0.0075);
      });
    },
  };
}
