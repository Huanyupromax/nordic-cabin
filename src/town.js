// 雪夜小镇：真实起伏雪地、连绵雪山、木房炊烟、雪林、脚印与细粒分层飘雪
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

let seed = 20261213;
function rand() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.3, 'rgba(255,255,255,.65)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(c);
}
function heightField(width, depth, sx, sz, centerZ, heightFn, colorFn) {
  const positions = [], uvs = [], colors = [], indices = [];
  for (let iz = 0; iz <= sz; iz++) {
    for (let ix = 0; ix <= sx; ix++) {
      const x = (ix / sx - 0.5) * width;
      const z = centerZ + (iz / sz - 0.5) * depth;
      const y = heightFn(x, z);
      positions.push(x, y, z); uvs.push(ix / sx * 12, iz / sz * 12);
      const c = colorFn(x, z, y); colors.push(c.r, c.g, c.b);
    }
  }
  for (let iz = 0; iz < sz; iz++) {
    for (let ix = 0; ix < sx; ix++) {
      const a = iz * (sx + 1) + ix, b = a + 1, c = a + sx + 1, d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices); g.computeVertexNormals();
  return g;
}
function groundHeight(x, z) {
  const near = T.MathUtils.smoothstep(-z, 10, 24);
  return near * (Math.sin(x * 0.23 + z * 0.17) * 0.18 + Math.sin(x * 0.61 - z * 0.31) * 0.07);
}
function mountainHeight(x, z) {
  const p = (cx, cz, wx, wz, h) => h * Math.exp(-((x - cx) ** 2 / wx + (z - cz) ** 2 / wz));
  const base = Math.max(
    p(-48, -84, 820, 420, 15), p(-12, -92, 620, 460, 19),
    p(25, -88, 850, 520, 16), p(58, -100, 920, 560, 21),
  );
  const detail = (Math.sin(x * 0.33 + z * 0.17) + Math.sin(x * 0.71 - z * 0.29) * 0.45) * 1.45;
  return Math.max(-0.15, base + detail * T.MathUtils.smoothstep(base, 1, 8));
}

function mergeHouseMeshes(g) {
  // 将同一材质的小零件合并，保留全部轮廓细节但显著减少 draw call。
  const buckets = new Map();
  for (const obj of [...g.children]) {
    if (!obj.isMesh || Array.isArray(obj.material)) continue;
    obj.updateMatrix();
    if (!buckets.has(obj.material.uuid)) buckets.set(obj.material.uuid, { material: obj.material, items: [] });
    buckets.get(obj.material.uuid).items.push({ obj, geo: obj.geometry.clone().applyMatrix4(obj.matrix) });
  }
  for (const { material, items } of buckets.values()) {
    if (items.length < 2) { items[0].geo.dispose(); continue; }
    const merged = mergeGeometries(items.map((item) => item.geo), false);
    for (const item of items) item.geo.dispose();
    if (!merged) continue;
    let cast = false, receive = false;
    for (const { obj } of items) {
      cast ||= obj.castShadow; receive ||= obj.receiveShadow;
      g.remove(obj);
    }
    const combined = new T.Mesh(merged, material);
    combined.castShadow = cast; combined.receiveShadow = receive;
    g.add(combined);
  }
  for (const child of g.children) {
    if (!child.isMesh) continue;
    child.updateMatrix(); child.matrixAutoUpdate = false;
  }
  g.updateMatrix(); g.matrixAutoUpdate = false;
}

function houseWoodMap() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c7b9a7'; ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = y % 64 ? '#bba994' : '#c2b29f'; ctx.fillRect(0, y, 256, 30);
    ctx.fillStyle = '#756454'; ctx.fillRect(0, y + 30, 256, 2);
    for (let i = 0; i < 22; i++) {
      const yy = y + 3 + ((i * 11 + y * 3) % 25);
      ctx.strokeStyle = `rgba(74,53,38,${0.035 + (i % 4) * 0.018})`;
      ctx.lineWidth = 0.7 + (i % 3) * 0.35;
      ctx.beginPath(); ctx.moveTo(0, yy);
      for (let x = 0; x <= 256; x += 16) ctx.lineTo(x, yy + Math.sin(x * 0.055 + i + y) * 1.3);
      ctx.stroke();
    }
  }
  const texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

export function makeTown(scene, snowMat) {
  const glowTex = glowTexture();
  const groundMat = snowMat.clone(); groundMat.vertexColors = true;
  const groundGeo = heightField(170, 100, 90, 65, -58.9, groundHeight, (x, z) => {
    const k = 0.88 + Math.sin(x * 0.4 + z * 0.3) * 0.025;
    return new T.Color(k * 0.9, k * 0.96, k);
  });
  const ground = new T.Mesh(groundGeo, groundMat);
  ground.receiveShadow = true; scene.add(ground);

  // 连绵雪山：高度场网格与岩石/积雪混色，不再使用圆锥体
  const mountainMat = new T.MeshStandardMaterial({ color: 0xa5b5cc, vertexColors: true, roughness: 1, metalness: 0 });
  const mountains = new T.Mesh(heightField(190, 82, 100, 55, -87, mountainHeight, (x, z, y) => {
    const exposed = Math.max(0, Math.sin(x * 0.52 + z * 0.31) * 0.5 + 0.25) * T.MathUtils.smoothstep(y, 3, 13);
    const snow = new T.Color(0xb9c9dc), rock = new T.Color(0x34465b);
    return snow.lerp(rock, exposed * 0.82).multiplyScalar(0.72 + Math.min(y, 20) * 0.012);
  }), mountainMat);
  mountains.receiveShadow = true; scene.add(mountains);

  // 更远一层蓝色山脊，增强空间纵深
  const farMat = new T.MeshStandardMaterial({ color: 0x263d59, roughness: 1 });
  const far = new T.Mesh(heightField(230, 45, 60, 22, -139, (x, z) =>
    Math.max(0, 12 + Math.sin(x * 0.055) * 7 + Math.sin(x * 0.13 + z * 0.04) * 3), () => new T.Color(0x304a67)), farMat);
  scene.add(far);

  const smokeSprites = [];
  const houseLights = [];
  const woodMap = houseWoodMap();
  function makeHouse(x, z, s, bodyColor, rotation = 0) {
    const g = new T.Group(); g.position.set(x, groundHeight(x, z), z); g.rotation.y = rotation;
    const w = 3.7 * s, d = 3.2 * s, wallH = 2.25 * s, rise = 1.25 * s;
    const bodyMat = new T.MeshStandardMaterial({ color: bodyColor, map: woodMap, roughness: 0.9 });
    const gableMat = new T.MeshStandardMaterial({ color: bodyColor, map: woodMap, roughness: 0.9, side: T.DoubleSide });
    const timberMat = new T.MeshStandardMaterial({ color: 0x39291f, roughness: 0.88 });
    const stoneMat = new T.MeshStandardMaterial({ color: 0x514c49, roughness: 1 });
    const doorMat = new T.MeshStandardMaterial({ color: 0x493025, roughness: 0.82 });
    const chimneyMat = new T.MeshStandardMaterial({ color: 0x51433e, roughness: 1 });
    const winMat = new T.MeshStandardMaterial({ color: 0xffd08a, emissive: 0xffa64d, emissiveIntensity: 1.85, roughness: 0.42 });
    const put = (geo, mat, pos, rz = 0) => {
      const m = new T.Mesh(geo, mat); m.position.set(...pos); m.rotation.z = rz; g.add(m); return m;
    };
    const block = (mat, size, pos, rz = 0) => put(new T.BoxGeometry(...size), mat, pos, rz);
    const front = d / 2;

    // 石基、木屋主体、横板接缝与四角木柱。
    block(stoneMat, [w + 0.16 * s, 0.26 * s, d + 0.16 * s], [0, 0.13 * s, 0]);
    const body = block(bodyMat, [w, wallH, d], [0, wallH / 2 + 0.2 * s, 0]);
    body.castShadow = true; body.receiveShadow = true;
    for (let i = 1; i < 10; i++) {
      const yy = 0.2 * s + i * wallH / 10;
      block(timberMat, [w + 0.018 * s, 0.018 * s, 0.026 * s], [0, yy, front + 0.016 * s]);
      for (const side of [-1, 1])
        block(timberMat, [0.026 * s, 0.018 * s, d], [side * (w / 2 + 0.014 * s), yy, 0]);
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      block(timberMat, [0.13 * s, wallH + 0.08 * s, 0.13 * s],
        [sx * (w / 2 - 0.025 * s), wallH / 2 + 0.22 * s, sz * (d / 2 - 0.025 * s)]);

    // 三角山墙及木桁架。
    const tri = new T.BufferGeometry();
    tri.setAttribute('position', new T.Float32BufferAttribute([
      -w / 2, wallH + 0.2 * s, front, w / 2, wallH + 0.2 * s, front,
      0, wallH + rise + 0.2 * s, front,
    ], 3));
    tri.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
    tri.computeVertexNormals();
    put(tri, gableMat, [0, 0, 0]);
    block(timberMat, [0.09 * s, rise * 0.92, 0.06 * s], [0, wallH + rise * 0.46 + 0.2 * s, front + 0.035 * s]);
    const gableHalf = w / 2, gableSlope = Math.atan2(rise, gableHalf), gableBeam = Math.hypot(gableHalf, rise);
    for (const side of [-1, 1])
      block(timberMat, [gableBeam, 0.085 * s, 0.06 * s],
        [side * gableHalf / 2, wallH + rise / 2 + 0.2 * s, front + 0.035 * s], -side * gableSlope);

    // 双坡屋顶、厚积雪与檐口冰柱。
    const half = w / 2 + 0.25 * s, slope = Math.atan2(rise, half), slab = Math.hypot(half, rise);
    for (const side of [-1, 1]) {
      const roof = block(timberMat, [slab, 0.13 * s, d + 0.55 * s],
        [side * half / 2, wallH + rise / 2 + 0.2 * s, 0], -side * slope);
      roof.castShadow = true;
      const snow = block(snowMat, [slab + 0.08 * s, 0.17 * s, d + 0.64 * s],
        [side * half / 2, wallH + rise / 2 + 0.34 * s, 0], -side * slope);
      snow.castShadow = true;
      for (let i = 0; i < 5; i++) {
        const len = (0.13 + ((i * 7 + Math.abs(x)) % 5) * 0.045) * s;
        const ice = put(new T.ConeGeometry(0.022 * s, len, 6), snowMat,
          [side * (half - 0.02 * s), wallH + 0.16 * s - len / 2, front + (0.18 + i * 0.075) * s]);
        ice.rotation.z = Math.PI;
      }
    }

    // 木门：门框、四块嵌板、铜把手、两层台阶和门前小雪台。
    const doorY = 0.88 * s, doorH = 1.42 * s, doorW = 0.74 * s;
    block(doorMat, [doorW, doorH, 0.08 * s], [0, doorY, front + 0.07 * s]);
    for (const sx of [-1, 1])
      block(timberMat, [0.09 * s, doorH + 0.14 * s, 0.11 * s], [sx * (doorW / 2 + 0.045 * s), doorY, front + 0.1 * s]);
    block(timberMat, [doorW + 0.18 * s, 0.09 * s, 0.11 * s], [0, doorY + doorH / 2 + 0.05 * s, front + 0.1 * s]);
    for (const yy of [0.58, 1.14]) for (const xx of [-0.17, 0.17])
      block(timberMat, [0.25 * s, 0.4 * s, 0.025 * s], [xx * s, yy * s, front + 0.12 * s]);
    put(new T.SphereGeometry(0.035 * s, 10, 8),
      new T.MeshStandardMaterial({ color: 0xb99656, metalness: 0.65, roughness: 0.32 }),
      [0.23 * s, 0.88 * s, front + 0.15 * s]);
    block(stoneMat, [1.25 * s, 0.18 * s, 0.72 * s], [0, 0.09 * s, front + 0.42 * s]);
    block(snowMat, [1.34 * s, 0.07 * s, 0.78 * s], [0, 0.2 * s, front + 0.43 * s]);
    block(stoneMat, [1.48 * s, 0.11 * s, 0.46 * s], [0, 0.055 * s, front + 0.86 * s]);

    // 暖窗：外框、十字窗棂、木窗台和窗台积雪。
    for (const wx of [-w * 0.28, w * 0.28]) {
      block(timberMat, [0.88 * s, 0.96 * s, 0.09 * s], [wx, 1.48 * s, front + 0.07 * s]);
      put(new T.PlaneGeometry(0.66 * s, 0.73 * s), winMat, [wx, 1.48 * s, front + 0.122 * s]);
      for (const sx of [-1, 1])
        block(doorMat, [0.17 * s, 0.92 * s, 0.06 * s], [wx + sx * 0.55 * s, 1.48 * s, front + 0.07 * s]);
      block(timberMat, [0.04 * s, 0.74 * s, 0.025 * s], [wx, 1.48 * s, front + 0.137 * s]);
      block(timberMat, [0.66 * s, 0.04 * s, 0.025 * s], [wx, 1.48 * s, front + 0.137 * s]);
      block(timberMat, [1.02 * s, 0.08 * s, 0.24 * s], [wx, 0.97 * s, front + 0.15 * s]);
      block(snowMat, [1.07 * s, 0.075 * s, 0.27 * s], [wx, 1.035 * s, front + 0.16 * s]);
      const glow = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xffb25f, transparent: true, opacity: 0.26, depthWrite: false }));
      glow.position.set(wx, 1.48 * s, front + 0.2 * s); glow.scale.setScalar(1.35 * s); g.add(glow);
    }

    // 烟囱、砖缝、压顶和积雪。
    const chimneyY = wallH + rise * 0.9 + 0.2 * s;
    block(chimneyMat, [0.42 * s, 1.0 * s, 0.46 * s], [w * 0.23, chimneyY, -d * 0.18]);
    for (let i = 0; i < 4; i++)
      block(timberMat, [0.43 * s, 0.025 * s, 0.02 * s], [w * 0.23, chimneyY - 0.35 * s + i * 0.22 * s, -d * 0.18 + 0.24 * s]);
    block(chimneyMat, [0.54 * s, 0.11 * s, 0.58 * s], [w * 0.23, chimneyY + 0.53 * s, -d * 0.18]);
    block(snowMat, [0.58 * s, 0.075 * s, 0.62 * s], [w * 0.23, chimneyY + 0.62 * s, -d * 0.18]);
    for (let i = 0; i < 4; i++) {
      const smoke = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xaebccc, transparent: true, opacity: 0.1, depthWrite: false }));
      smoke.position.set(w * 0.23, chimneyY + 0.72 * s + i * 0.5 * s, -d * 0.18);
      smoke.scale.setScalar((0.6 + i * 0.2) * s); g.add(smoke);
      smokeSprites.push({ sprite: smoke, baseY: smoke.position.y, phase: i * 1.3 + x, scale: (0.6 + i * 0.2) * s });
    }
    mergeHouseMeshes(g);
    scene.add(g);
    if (houseLights.length < 2) {
      const light = new T.PointLight(0xffa657, 3.5 * s, 7 * s, 2);
      light.position.set(x, 1.5 * s, z + d * 0.7); scene.add(light); houseLights.push(light);
    }
  }
  makeHouse(-6.5, -20, 1.05, 0x765139, 0.12);
  makeHouse(7.8, -26, 0.95, 0x684732, -0.18);
  makeHouse(-18, -34, 1.25, 0x5e4030, 0.25);
  makeHouse(18, -41, 1.15, 0x72503a, -0.3);
  makeHouse(-1, -46, 1.35, 0x624534, 0.08);
  makeHouse(-34, -54, 1.5, 0x6d4c37, 0.2);

  // 雪林：实例化树干、四层枝叶和积雪，疏密/高矮自然变化
  const treePositions = [];
  for (let i = 0; i < 52; i++) {
    let x = (rand() - 0.5) * 100, z = -14 - rand() * 62;
    if (Math.abs(x) < 10 && z > -36) x += x < 0 ? -12 : 12;
    treePositions.push({ x, z, s: 0.65 + rand() * 1.25, r: rand() * Math.PI * 2 });
  }
  treePositions.push({ x: -7.8, z: -13.8, s: 1.05, r: 0.4 }, { x: 9.2, z: -15.5, s: 0.9, r: 1.2 });
  const count = treePositions.length * 4;
  const trunks = new T.InstancedMesh(new T.CylinderGeometry(0.11, 0.17, 1, 7),
    new T.MeshStandardMaterial({ color: 0x493426, roughness: 1 }), treePositions.length);
  const needles = new T.InstancedMesh(new T.ConeGeometry(1, 1, 9),
    new T.MeshStandardMaterial({ color: 0x1c382d, roughness: 0.95 }), count);
  const snowCaps = new T.InstancedMesh(new T.ConeGeometry(1, 1, 9), snowMat, count);
  const dummy = new T.Object3D();
  treePositions.forEach(({ x, z, s, r }, i) => {
    const gy = groundHeight(x, z);
    dummy.position.set(x, gy + 0.55 * s, z); dummy.rotation.set(0, r, 0); dummy.scale.set(s, 1.1 * s, s); dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    for (let layer = 0; layer < 4; layer++) {
      const idx = i * 4 + layer, radius = (1.35 - layer * 0.25) * s;
      const h = (1.45 - layer * 0.1) * s, y = gy + (1.25 + layer * 0.72) * s;
      dummy.position.set(x, y, z); dummy.rotation.set(0, r + layer * 0.42, 0); dummy.scale.set(radius, h, radius); dummy.updateMatrix();
      needles.setMatrixAt(idx, dummy.matrix);
      dummy.position.y = y + h * 0.34; dummy.scale.set(radius * 0.83, h * 0.38, radius * 0.83); dummy.updateMatrix();
      snowCaps.setMatrixAt(idx, dummy.matrix);
    }
  });
  trunks.castShadow = needles.castShadow = true;
  scene.add(trunks, needles, snowCaps);

  // 通向小镇的脚印
  const footprints = new T.InstancedMesh(new T.CircleGeometry(1, 12),
    new T.MeshBasicMaterial({ color: 0x8298b3, transparent: true, opacity: 0.25, depthWrite: false }), 30);
  for (let i = 0; i < 30; i++) {
    const z = -10.2 - i * 0.63, x = Math.sin(i * 0.17) * 0.55 + (i % 2 ? 0.14 : -0.14);
    dummy.position.set(x, groundHeight(x, z) + 0.025, z);
    dummy.rotation.set(-Math.PI / 2, 0, (i % 2 ? 0.15 : -0.15));
    dummy.scale.set(0.1, 0.23, 1); dummy.updateMatrix(); footprints.setMatrixAt(i, dummy.matrix);
  }
  scene.add(footprints);

  // 月亮、光晕、星空
  const moon = new T.Mesh(new T.SphereGeometry(2.1, 32, 24), new T.MeshBasicMaterial({ color: 0xf5f1dc }));
  moon.position.set(-19, 17, -70); scene.add(moon);
  const moonGlow = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xbfd4ff, transparent: true, opacity: 0.45, depthWrite: false }));
  moonGlow.scale.setScalar(12); moonGlow.position.copy(moon.position); scene.add(moonGlow);
  const starPos = [];
  for (let i = 0; i < 480; i++) {
    const theta = rand() * Math.PI * 2, phi = rand() * Math.PI * 0.42, r = 115 + rand() * 35;
    starPos.push(r * Math.sin(phi) * Math.cos(theta), 10 + r * Math.cos(phi) * 0.7,
      -Math.abs(r * Math.sin(phi) * Math.sin(theta)) - 20);
  }
  const starGeo = new T.BufferGeometry(); starGeo.setAttribute('position', new T.Float32BufferAttribute(starPos, 3));
  scene.add(new T.Points(starGeo, new T.PointsMaterial({ color: 0xcfe0ff, size: 0.34, transparent: true, opacity: 0.85, map: glowTex, depthWrite: false })));

  // 低层夜雾
  const mists = [];
  for (const [z, y, sx, op] of [[-23, 2.4, 32, 0.055], [-43, 4, 48, 0.08], [-67, 7, 65, 0.1]]) {
    const mist = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0x6e8eaf, transparent: true, opacity: op, depthWrite: false }));
    mist.position.set(0, y, z); mist.scale.set(sx, 8, 1); scene.add(mist); mists.push(mist);
  }

  // 细粒三层雪：近层也不再用大块圆点
  const snowLayers = [];
  function snowLayer(n, xr, yr, zr, size, speed, opacity) {
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = xr[0] + rand() * (xr[1] - xr[0]);
      pos[i * 3 + 1] = yr[0] + rand() * (yr[1] - yr[0]);
      pos[i * 3 + 2] = zr[0] + rand() * (zr[1] - zr[0]);
    }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    const pts = new T.Points(geo, new T.PointsMaterial({
      size, map: glowTex, transparent: true, opacity, depthWrite: false, color: 0xeaf3ff,
    }));
    scene.add(pts); snowLayers.push({ pts, speed, yr });
  }
  snowLayer(1500, [-45, 45], [0, 22], [-70, -9], 0.075, 0.85, 0.72);
  snowLayer(850, [-32, 32], [0, 18], [-42, -9.2], 0.115, 1.25, 0.82);
  snowLayer(320, [-17, 17], [0, 13], [-16, -9.5], 0.16, 1.65, 0.9);

  return {
    update(t, dt) {
      for (const layer of snowLayers) {
        const a = layer.pts.geometry.attributes.position, arr = a.array;
        for (let i = 0; i < arr.length; i += 3) {
          arr[i + 1] -= layer.speed * dt;
          arr[i] += (0.16 + Math.sin(t * 0.45 + arr[i + 1] * 0.25) * 0.19) * dt;
          if (arr[i + 1] < 0) { arr[i + 1] = layer.yr[1]; arr[i] += (rand() - 0.5) * 2; }
        }
        a.needsUpdate = true;
      }
      smokeSprites.forEach(({ sprite, baseY, phase, scale }, i) => {
        const cycle = (t * 0.11 + i * 0.23) % 1;
        sprite.position.y = baseY + cycle * 2.1;
        sprite.position.x += Math.sin(t * 0.18 + phase) * dt * 0.025;
        sprite.material.opacity = Math.sin(cycle * Math.PI) * 0.085;
        sprite.scale.setScalar(scale * (1 + cycle * 1.2));
      });
      mists.forEach((m, i) => { m.position.x = Math.sin(t * 0.035 + i * 2) * 7; });
    },
  };
}
