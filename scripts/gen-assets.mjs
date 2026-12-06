#!/usr/bin/env node
/**
 * 生成课程详情页使用的本地示意图片（虚构素材，无真实人物/企业信息）。
 * 纯 Node 实现 PNG 编码，不依赖图形库；输出到 miniprogram/assets/。
 *
 * 用法：node scripts/gen-assets.mjs
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(ROOT, "miniprogram", "assets");
mkdirSync(OUT, { recursive: true });

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) {
    c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuffer = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    signature,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function createCanvas(width, height, background) {
  const rgba = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    rgba[i * 4] = background[0];
    rgba[i * 4 + 1] = background[1];
    rgba[i * 4 + 2] = background[2];
    rgba[i * 4 + 3] = 255;
  }
  return { width, height, rgba };
}

function blendPixel(canvas, x, y, color, alpha = 1) {
  if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) return;
  const i = (y * canvas.width + x) * 4;
  const a = Math.max(0, Math.min(1, alpha));
  canvas.rgba[i] = Math.round(canvas.rgba[i] * (1 - a) + color[0] * a);
  canvas.rgba[i + 1] = Math.round(canvas.rgba[i + 1] * (1 - a) + color[1] * a);
  canvas.rgba[i + 2] = Math.round(canvas.rgba[i + 2] * (1 - a) + color[2] * a);
}

function gradient(canvas, top, bottom) {
  for (let y = 0; y < canvas.height; y += 1) {
    const t = y / (canvas.height - 1);
    const color = [
      Math.round(top[0] * (1 - t) + bottom[0] * t),
      Math.round(top[1] * (1 - t) + bottom[1] * t),
      Math.round(top[2] * (1 - t) + bottom[2] * t),
    ];
    for (let x = 0; x < canvas.width; x += 1) {
      blendPixel(canvas, x, y, color, 1);
    }
  }
}

function circle(canvas, cx, cy, radius, color, alpha = 1) {
  const minX = Math.floor(cx - radius);
  const maxX = Math.ceil(cx + radius);
  const minY = Math.floor(cy - radius);
  const maxY = Math.ceil(cy + radius);
  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      const distance = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (distance <= radius) {
        blendPixel(canvas, x, y, color, alpha);
      }
    }
  }
}

function roundedRect(canvas, x0, y0, width, height, radius, color, alpha = 1) {
  for (let y = y0; y < y0 + height; y += 1) {
    for (let x = x0; x < x0 + width; x += 1) {
      const dx = Math.max(x0 + radius - x, 0, x - (x0 + width - radius));
      const dy = Math.max(y0 + radius - y, 0, y - (y0 + height - radius));
      if (dx * dx + dy * dy <= radius * radius) {
        blendPixel(canvas, x, y, color, alpha);
      }
    }
  }
}

function downsample(canvas, factor) {
  const width = Math.floor(canvas.width / factor);
  const height = Math.floor(canvas.height / factor);
  const rgba = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const sums = [0, 0, 0, 0];
      for (let dy = 0; dy < factor; dy += 1) {
        for (let dx = 0; dx < factor; dx += 1) {
          const i = ((y * factor + dy) * canvas.width + (x * factor + dx)) * 4;
          sums[0] += canvas.rgba[i];
          sums[1] += canvas.rgba[i + 1];
          sums[2] += canvas.rgba[i + 2];
          sums[3] += canvas.rgba[i + 3];
        }
      }
      const count = factor * factor;
      const o = (y * width + x) * 4;
      rgba[o] = Math.round(sums[0] / count);
      rgba[o + 1] = Math.round(sums[1] / count);
      rgba[o + 2] = Math.round(sums[2] / count);
      rgba[o + 3] = Math.round(sums[3] / count);
    }
  }
  return { width, height, rgba };
}

function save(name, canvas) {
  const png = encodePng(canvas.width, canvas.height, canvas.rgba);
  writeFileSync(join(OUT, name), png);
  process.stdout.write(name + " " + canvas.width + "x" + canvas.height + " " + png.length + " bytes\n");
}

function cover() {
  const scale = 2;
  const canvas = createCanvas(750 * scale, 430 * scale, [14, 79, 74]);
  gradient(canvas, [12, 63, 59], [28, 107, 98]);
  circle(canvas, 560 * scale, 120 * scale, 180 * scale, [243, 231, 211], 0.16);
  circle(canvas, 660 * scale, 300 * scale, 120 * scale, [231, 201, 139], 0.22);
  circle(canvas, 120 * scale, 60 * scale, 90 * scale, [255, 255, 255], 0.08);
  for (let i = 0; i < 7; i += 1) {
    roundedRect(canvas, (80 + i * 80) * scale, 330 * scale, 46 * scale, 6 * scale, 3 * scale, [243, 231, 211], 0.35 - i * 0.03);
  }
  roundedRect(canvas, 70 * scale, 250 * scale, 250 * scale, 8 * scale, 4 * scale, [231, 201, 139], 0.75);
  return downsample(canvas, scale);
}

function avatar(bg, ink, accent) {
  const scale = 2;
  const canvas = createCanvas(200 * scale, 200 * scale, bg);
  circle(canvas, 100 * scale, 78 * scale, 40 * scale, ink, 0.92);
  circle(canvas, 100 * scale, 188 * scale, 74 * scale, ink, 0.92);
  circle(canvas, 152 * scale, 56 * scale, 18 * scale, accent, 0.55);
  return downsample(canvas, scale);
}

function workshopWarm() {
  const scale = 2;
  const canvas = createCanvas(750 * scale, 420 * scale, [243, 231, 211]);
  roundedRect(canvas, 90 * scale, 250 * scale, 570 * scale, 90 * scale, 24 * scale, [200, 170, 126], 0.5);
  const people = [140, 260, 380, 500, 620];
  people.forEach((x, index) => {
    circle(canvas, x * scale, (215 - index * 4) * scale, 34 * scale, [14, 79, 74], 0.82);
    roundedRect(canvas, (x - 30) * scale, 240 * scale, 60 * scale, 60 * scale, 20 * scale, [14, 79, 74], 0.82);
  });
  roundedRect(canvas, 90 * scale, 80 * scale, 250 * scale, 12 * scale, 6 * scale, [122, 92, 48], 0.35);
  roundedRect(canvas, 90 * scale, 112 * scale, 420 * scale, 8 * scale, 4 * scale, [122, 92, 48], 0.2);
  for (let x = 480; x < 700; x += 40) {
    circle(canvas, x * scale, 110 * scale, 5 * scale, [122, 92, 48], 0.3);
  }
  return downsample(canvas, scale);
}

function workshopTeal() {
  const scale = 2;
  const canvas = createCanvas(750 * scale, 420 * scale, [22, 92, 84]);
  for (let row = 0; row < 3; row += 1) {
    roundedRect(canvas, (90 + row * 30) * scale, (120 + row * 86) * scale, 320 * scale, 60 * scale, 16 * scale, [243, 231, 211], 0.16);
  }
  roundedRect(canvas, 470 * scale, 110 * scale, 200 * scale, 210 * scale, 28 * scale, [243, 231, 211], 0.9);
  roundedRect(canvas, 500 * scale, 150 * scale, 140 * scale, 10 * scale, 5 * scale, [122, 92, 48], 0.45);
  roundedRect(canvas, 500 * scale, 180 * scale, 100 * scale, 8 * scale, 4 * scale, [122, 92, 48], 0.3);
  circle(canvas, 570 * scale, 258 * scale, 36 * scale, [231, 201, 139], 0.9);
  return downsample(canvas, scale);
}

save("cover-academy.png", cover());
save("instructor-chen.png", avatar([230, 239, 236], [47, 111, 102], [231, 201, 139]));
save("instructor-lin.png", avatar([240, 235, 224], [122, 92, 48], [14, 79, 74]));
save("intro-workshop-1.png", workshopWarm());
save("intro-workshop-2.png", workshopTeal());
