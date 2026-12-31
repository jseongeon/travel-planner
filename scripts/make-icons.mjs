// PWA·앱(mobile) 아이콘 생성: 외부 의존성 없이 PNG를 직접 인코딩한다.
// 디자인: 티일 그라데이션 배경 + 흰 위치핀
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'public', 'icons');
const appDir = join(root, 'mobile', 'assets');
mkdirSync(outDir, { recursive: true });

// ---------- PNG 인코딩 (8bit RGBA) ----------

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePng(size, rgba) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type: RGBA
  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0; // filter: none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------- 드로잉 ----------

const lerp = (a, b, t) => a + (b - a) * t;

function insideRoundedRect(u, v, r) {
  if (r <= 0) return true;
  const x = Math.min(u, 1 - u);
  const y = Math.min(v, 1 - v);
  if (x >= r || y >= r) return true;
  const dx = r - x;
  const dy = r - y;
  return dx * dx + dy * dy <= r * r;
}

function inTriangle(px, py, [ax, ay], [bx, by], [cx, cy]) {
  const s1 = (bx - ax) * (py - ay) - (by - ay) * (px - ax);
  const s2 = (cx - bx) * (py - by) - (cy - by) * (px - bx);
  const s3 = (ax - cx) * (py - cy) - (ay - cy) * (px - cx);
  return (s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0);
}

/** (u, v) ∈ [0,1]² 지점의 RGBA */
function sample(u, v, cornerR, pinScale, pinOnly) {
  if (!insideRoundedRect(u, v, cornerR)) return [0, 0, 0, 0];

  // 배경: 위 #17b3a2 → 아래 #0d6a63
  const r = lerp(0x17, 0x0d, v);
  const g = lerp(0xb3, 0x6a, v);
  const b = lerp(0xa2, 0x63, v);

  // 위치핀: 원(머리) + 삼각형(꼬리) − 구멍
  const s = pinScale;
  const cx = 0.5;
  const cy = 0.5 - 0.1 * s;
  const R = 0.23 * s;
  const hole = 0.095 * s;
  const dx = u - cx;
  const dy = v - cy;
  const dist2 = dx * dx + dy * dy;
  const inHead = dist2 <= R * R;
  const inTail = inTriangle(
    u,
    v,
    [cx - 0.175 * s, cy + 0.135 * s],
    [cx + 0.175 * s, cy + 0.135 * s],
    [cx, 0.5 + 0.33 * s],
  );
  const inHole = dist2 <= hole * hole;

  if ((inHead || inTail) && !inHole) return [255, 255, 255, 255];
  return pinOnly ? [255, 255, 255, 0] : [Math.round(r), Math.round(g), Math.round(b), 255];
}

function draw(size, { cornerRatio, pinScale, pinOnly }) {
  const rgba = Buffer.alloc(size * size * 4);
  const S = 3; // 3x3 슈퍼샘플 안티앨리어싱
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < S; sy++) {
        for (let sx = 0; sx < S; sx++) {
          const c = sample(
            (x + (sx + 0.5) / S) / size,
            (y + (sy + 0.5) / S) / size,
            cornerRatio,
            pinScale,
            pinOnly,
          );
          r += c[0];
          g += c[1];
          b += c[2];
          a += c[3];
        }
      }
      const n = S * S;
      const i = (y * size + x) * 4;
      rgba[i] = Math.round(r / n);
      rgba[i + 1] = Math.round(g / n);
      rgba[i + 2] = Math.round(b / n);
      rgba[i + 3] = Math.round(a / n);
    }
  }
  return rgba;
}

const targets = [
  { file: 'pwa-192.png', size: 192, cornerRatio: 0.2, pinScale: 1 },
  { file: 'pwa-512.png', size: 512, cornerRatio: 0.2, pinScale: 1 },
  // maskable: 풀블리드 + 안전영역(중앙 80%) 안에 핀
  { file: 'maskable-512.png', size: 512, cornerRatio: 0, pinScale: 0.72 },
  { file: 'apple-touch-icon.png', size: 180, cornerRatio: 0, pinScale: 0.92 },
  { dir: appDir, file: 'icon.png', size: 1024, cornerRatio: 0, pinScale: 0.92 },
  { dir: appDir, file: 'favicon.png', size: 48, cornerRatio: 0.2, pinScale: 1 },
  // 안드로이드 적응형 아이콘: 배경색은 app.json이 칠하고 핀만 그린다
  { dir: appDir, file: 'android-icon-foreground.png', size: 512, cornerRatio: 0, pinScale: 0.7, pinOnly: true },
  { dir: appDir, file: 'android-icon-monochrome.png', size: 432, cornerRatio: 0, pinScale: 0.7, pinOnly: true },
];

for (const t of targets) {
  const png = encodePng(t.size, draw(t.size, t));
  writeFileSync(join(t.dir ?? outDir, t.file), png);
  console.log(`✓ ${t.file} (${t.size}x${t.size}, ${png.length} bytes)`);
}
