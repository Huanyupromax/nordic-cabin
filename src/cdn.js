// =============================================================
// 资源加载：模型与高斯泼溅走 jsDelivr 多线路「对冲」下载，失败自动换线路重试，
// 同时累计下载字节数用于加载页进度显示；贴图走本站并带重试。
// =============================================================
const UPSTREAM = 'gcz123123/artemis-christmas-spaceship@main/public/';
const UPSTREAM_MIRRORS = [
  'https://gcore.jsdelivr.net/gh/' + UPSTREAM,
  'https://testingcf.jsdelivr.net/gh/' + UPSTREAM,
  'https://cdn.jsdelivr.net/gh/' + UPSTREAM,
  'https://fastly.jsdelivr.net/gh/' + UPSTREAM,
];

// 用于计算进度的预期大小（字节），与实际下载量取较大值。
const EXPECTED = {
  'models/doll_bear_torch.glb': 2903988,
  'models/doll_blue_coat.glb': 2184056,
  'models/doll_clown_lamb.glb': 2172828,
  'models/doll_icecream.glb': 2126792,
  'models/doll_orange_elf.glb': 2012244,
  'splats/woobles.spz': 11975742,
};

let totalBytes = 0;
let loadedBytes = 0;
let enterEl = null;

export function addExpected(bytes) {
  totalBytes += bytes;
  report();
}

function report() {
  if (!enterEl) enterEl = document.querySelector('#overlay .enter');
  if (!enterEl) return;
  const total = Math.max(totalBytes, loadedBytes, 1);
  const pct = Math.min(99, Math.round((loadedBytes / total) * 100));
  if (pct > 0) enterEl.textContent = '正 在 加 载 模 型 … ' + pct + '%';
}

function urlsFor(path) {
  const list = [];
  if (path.startsWith('models/') || path.startsWith('splats/')) {
    for (const mirror of UPSTREAM_MIRRORS) list.push(mirror + path);
  }
  list.push(import.meta.env.BASE_URL + path);
  return list;
}

async function readBody(res) {
  const reader = res.body?.getReader();
  if (!reader) {
    const buf = await res.arrayBuffer();
    loadedBytes += buf.byteLength;
    report();
    return buf;
  }
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.length;
    loadedBytes += value.length;
    report();
  }
  const out = new Uint8Array(size);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.length;
  }
  return out.buffer;
}

// 对冲下载：首条线路 3 秒内没拿到响应头就启动下一条；谁先返回响应头就用谁，其余取消。
function hedgedFetch(urls) {
  return new Promise((resolve, reject) => {
    const ctrls = [];
    let next = 0;
    let waiting = 0;
    let settled = false;
    let lastErr = null;

    const launch = () => {
      if (settled || next >= urls.length) return;
      const url = urls[next++];
      const ctrl = new AbortController();
      ctrls.push(ctrl);
      waiting++;
      const headTimer = setTimeout(() => ctrl.abort(), 15000);
      fetch(url, { signal: ctrl.signal })
        .then((res) => {
          clearTimeout(headTimer);
          if (settled) return;
          if (!res.ok) throw new Error(url + ' HTTP ' + res.status);
          settled = true;
          for (const c of ctrls) if (c !== ctrl) c.abort();
          const bodyTimer = setTimeout(() => ctrl.abort(), 90000);
          readBody(res).then(
            (buf) => {
              clearTimeout(bodyTimer);
              resolve(buf);
            },
            (err) => {
              clearTimeout(bodyTimer);
              reject(err);
            },
          );
        })
        .catch((err) => {
          clearTimeout(headTimer);
          if (settled) return;
          waiting--;
          lastErr = err;
          if (next < urls.length) launch();
          else if (waiting === 0) {
            settled = true;
            reject(lastErr);
          }
        });
      setTimeout(() => {
        if (!settled) launch();
      }, 3000);
    };
    launch();
  });
}

// 依次尝试：每个线路轮询多轮，整体失败才抛错。
export async function fetchAsset(path) {
  const bytes = EXPECTED[path] || 0;
  if (bytes) addExpected(bytes);
  const urls = urlsFor(path);
  let lastErr = null;
  for (let round = 0; round < 3; round++) {
    try {
      return await hedgedFetch(urls);
    } catch (err) {
      lastErr = err;
      console.warn('[asset] 第 ' + (round + 1) + ' 轮下载失败：' + path, err);
    }
  }
  throw new Error('资源加载失败：' + path + '（' + (lastErr?.message || '未知错误') + '）');
}
