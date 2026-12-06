#!/usr/bin/env node
/**
 * iPhone SE(320×568) 本地渲染 harness。
 *
 * 微信开发者工具只能按桌面模拟器尺寸截图，无法指定 320×568 的真机视口；
 * 本脚本把真实的 WXML/WXSS 与构建出的页面数据用 Chromium 渲染成 320×568，
 * 量出正文最后一行与固定底栏的几何关系并截图，作为 AC4 的证据。
 */
import { build } from "esbuild";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { deflateSync, inflateSync } from "node:zlib";

const ROOT = resolve(fileURLToPath(new URL("../..", import.meta.url)));
const MP = join(ROOT, "miniprogram");
const OUT = join(ROOT, "docs", "checks");
mkdirSync(OUT, { recursive: true });

const WIDTH = 320;
const HEIGHT = 568;

function chromePath() {
  const base = join(process.env.LOCALAPPDATA || "", "ms-playwright");
  if (!existsSync(base)) return null;
  const dirs = readdirSync(base)
    .filter((name) => name.startsWith("chromium-"))
    .sort((a, b) => Number(b.split("-")[1]) - Number(a.split("-")[1]));
  for (const dir of dirs) {
    for (const rel of ["chrome-win64/chrome.exe", "chrome-win/chrome.exe"]) {
      const candidate = join(base, dir, rel);
      if (existsSync(candidate)) return candidate;
    }
  }
  return null;
}

function parseWxml(source) {
  const root = { tag: "root", attrs: {}, children: [] };
  const stack = [root];
  let i = 0;
  while (i < source.length) {
    if (source[i] === "<") {
      if (source.startsWith("<!--", i)) {
        const close = source.indexOf("-->", i);
        i = close < 0 ? source.length : close + 3;
        continue;
      }
      const end = source.indexOf(">", i);
      if (end < 0) break;
      let raw = source.slice(i + 1, end).trim();
      if (raw.startsWith("/")) {
        stack.pop();
        i = end + 1;
        continue;
      }
      const selfClosing = raw.endsWith("/");
      if (selfClosing) raw = raw.slice(0, -1).trim();
      const match = /^([A-Za-z][\w-]*)([\s\S]*)$/.exec(raw);
      if (!match) { i = end + 1; continue; }
      const attrs = {};
      const re = /([:\w-]+)(?:="([^"]*)")?/g;
      let found;
      while ((found = re.exec(match[2]))) {
        attrs[found[1]] = found[2] === undefined ? "" : found[2];
      }
      const node = { tag: match[1], attrs, children: [] };
      stack[stack.length - 1].children.push(node);
      if (!selfClosing) stack.push(node);
      i = end + 1;
    } else {
      const next = source.indexOf("<", i);
      const text = source.slice(i, next < 0 ? source.length : next);
      if (text.trim()) stack[stack.length - 1].children.push({ text });
      i = next < 0 ? source.length : next;
    }
  }
  return root;
}

function evaluate(expression, scope) {
  try {
    return new Function("scope", "with (scope) { return (" + expression + "); }")(scope);
  } catch {
    return "";
  }
}

function interpolate(template, scope) {
  return String(template).replace(/\{\{([\s\S]*?)\}\}/g, (_, expression) => {
    const value = evaluate(expression, scope);
    return value === undefined || value === null ? "" : String(value);
  });
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function dataUri(src) {
  if (!src || !src.startsWith("/assets/")) return src || "";
  const file = join(MP, src.replace(/^\//, ""));
  if (!existsSync(file)) return src;
  const ext = file.endsWith(".png") ? "png" : "jpeg";
  return "data:image/" + ext + ";base64," + readFileSync(file).toString("base64");
}

function richNodes(nodes) {
  if (!Array.isArray(nodes)) return "";
  return nodes.map((node) => {
    if (node && node.type === "text") return escapeHtml(node.text || "");
    if (!node || !node.name) return "";
    const attrs = node.attrs || {};
    const style = attrs.style ? " style=\"" + escapeHtml(attrs.style) + "\"" : "";
    if (node.name === "img") return "<img src=\"" + dataUri(attrs.src) + "\"" + style + " alt=\"\">";
    const children = richNodes(node.children);
    if (node.name === "p") return "<p" + style + ">" + children + "</p>";
    return "<div" + style + ">" + children + "</div>";
  }).join("");
}

const TAG_MAP = { view: "div", text: "span", button: "button", image: "img", "t-tag": "span", "rich-text": "div", block: "span" };

function renderNode(node, scope) {
  if (node.text !== undefined) return escapeHtml(interpolate(node.text, scope));
  if (node.tag === "root") return node.children.map((child) => renderNode(child, scope)).join("");

  const attrs = node.attrs || {};
  const forExpr = attrs["wx:for"];
  if (forExpr !== undefined) {
    const list = evaluate(forExpr.replace(/^\{\{|\}\}$/g, ""), scope);
    if (!Array.isArray(list)) return "";
    const itemName = attrs["wx:for-item"] || "item";
    const indexName = attrs["wx:for-index"] || "index";
    const loopAttrs = Object.assign({}, attrs);
    delete loopAttrs["wx:for"];
    delete loopAttrs["wx:for-item"];
    delete loopAttrs["wx:for-index"];
    delete loopAttrs["wx:key"];
    return list.map((entry, index) => {
      const inner = Object.assign({}, scope);
      inner[itemName] = entry;
      inner[indexName] = index;
      return renderNode({ tag: node.tag, attrs: loopAttrs, children: node.children }, inner);
    }).join("");
  }

  if (attrs["wx:if"] !== undefined) {
    const condition = evaluate(attrs["wx:if"].replace(/^\{\{|\}\}$/g, ""), scope);
    if (!condition) return "";
  }

  const tag = TAG_MAP[node.tag] || "div";
  if (node.tag === "block") return node.children.map((child) => renderNode(child, scope)).join("");

  const pieces = [];
  const classAttr = attrs.class ? interpolate(attrs.class, scope) : "";
  if (classAttr) pieces.push("class=\"" + escapeHtml(classAttr) + "\"");
  if (attrs.id) pieces.push("id=\"" + escapeHtml(interpolate(attrs.id, scope)) + "\"");
  if (attrs["data-id"]) pieces.push("data-id=\"" + escapeHtml(interpolate(attrs["data-id"], scope)) + "\"");

  if (node.tag === "image") {
    const src = interpolate(attrs.src || "", scope);
    pieces.push("src=\"" + dataUri(src) + "\"");
    pieces.push("alt=\"\"");
    return "<img " + pieces.join(" ") + ">";
  }

  if (node.tag === "button") {
    const disabled = attrs.disabled !== undefined ? evaluate(attrs.disabled.replace(/^\{\{|\}\}$/g, ""), scope) : false;
    if (disabled) pieces.push("disabled");
  }

  if (node.tag === "rich-text") {
    const nodes = evaluate((attrs.nodes || "").replace(/^\{\{|\}\}$/g, ""), scope);
    return "<div " + pieces.join(" ") + ">" + richNodes(nodes) + "</div>";
  }

  if (node.tag === "t-tag") {
    pieces.push("style=\"display:inline-flex;align-items:center;padding:4rpx 14rpx;border-radius:6rpx;background:rgba(234,242,239,0.92);color:#0E4F4A;font-size:20rpx;margin:0 12rpx 8rpx 0\"");
  }

  const children = node.children.map((child) => renderNode(child, scope)).join("");
  return "<" + tag + " " + pieces.join(" ") + ">" + children + "</" + tag + ">";
}

function convertCss(source, width) {
  const ratio = width / 750;
  return source
    .replace(/(-?[\d.]+)rpx/g, (_, value) => String(Number((Number(value) * ratio).toFixed(3))) + "px")
    .replace(/(^|\n)\s*page\s*\{/g, "$1body {");
}

function buildHtml(payload) {
  const wxml = readFileSync(join(MP, "pages/academy/course/detail/index.wxml"), "utf8");
  const wxss = readFileSync(join(MP, "pages/academy/course/detail/index.wxss"), "utf8");
  const appWxss = readFileSync(join(MP, "app.wxss"), "utf8");
  const scope = Object.assign({ loading: false }, payload.view);
  const body = renderNode(parseWxml(wxml), scope);
  const css = convertCss(appWxss + "\n" + wxss, WIDTH);
  const reset = [
    "html, body { margin: 0; padding: 0; background: #F5F6F4; }",
    "body { width: " + WIDTH + "px; }",
    "img { max-width: 100%; }",
    "button { border: none; font-family: inherit; }",
    "p { margin: 0; }",
  ].join("\n");
  const script = [
    "window.__seMetrics = null;",
    "function measure() {",
    "  var foot = document.getElementById(\"page-foot\");",
    "  var bar = document.getElementById(\"action-bar\");",
    "  if (!foot || !bar) { return; }",
    "  var f = foot.getBoundingClientRect();",
    "  var b = bar.getBoundingClientRect();",
    "  var metrics = {",
    "    viewport: { width: window.innerWidth, height: window.innerHeight },",
    "    scrollY: window.scrollY,",
    "    docHeight: document.documentElement.scrollHeight,",
    "    footTop: Number(f.top.toFixed(2)),",
    "    footBottom: Number(f.bottom.toFixed(2)),",
    "    barTop: Number(b.top.toFixed(2)),",
    "    barBottom: Number(b.bottom.toFixed(2)),",
    "    gap: Number((b.top - f.bottom).toFixed(2)),",
    "    separated: (b.top - f.bottom) >= 0,",
    "    lastLineVisible: f.bottom <= window.innerHeight",
    "  };",
    "  window.__seMetrics = metrics;",
    "  var pre = document.getElementById(\"metrics\");",
    "  pre.textContent = JSON.stringify(metrics);",
    "  try { if (window.parent && window.parent !== window) { window.parent.postMessage(JSON.stringify(metrics), \"*\"); } } catch (error) {}",
    "}",
    "function toBottom() { window.scrollTo(0, document.documentElement.scrollHeight); }",
    "window.addEventListener(\"load\", function () {",
    "  toBottom();",
    "  setTimeout(function () { toBottom(); measure(); setTimeout(function () { toBottom(); measure(); }, 300); }, 250);",
    "});",
  ].join("\n");
  return "<!doctype html>\n<html lang=\"zh-CN\">\n<head>\n<meta charset=\"utf-8\">\n<title>2029 Academy Detail · iPhone SE 320x568</title>\n<style>\n" + reset + "\n" + css + "\n</style>\n</head>\n<body>\n" + body + "\n<pre id=\"metrics\" style=\"display:none\"></pre>\n<script>\n" + script + "\n</script>\n</body>\n</html>\n";
}

function buildWrapperHtml(innerName) {
  const style = [
    "html, body { margin: 0; padding: 0; background: #FFFFFF; }",
    "iframe { display: block; width: " + WIDTH + "px; height: " + HEIGHT + "px; border: 0; }",
  ].join("\n");
  const script = [
    "window.addEventListener(\"message\", function (event) {",
    "  var pre = document.getElementById(\"metrics\");",
    "  if (pre && typeof event.data === \"string\" && event.data.charAt(0) === \"{\") { pre.textContent = event.data; }",
    "});",
  ].join("\n");
  return "<!doctype html>\n<html lang=\"zh-CN\">\n<head>\n<meta charset=\"utf-8\">\n<title>2029 Academy Detail · SE wrapper</title>\n<style>\n" + style + "\n</style>\n</head>\n<body>\n<iframe id=\"stage\" src=\"" + innerName + "\"></iframe>\n<pre id=\"metrics\" style=\"display:none\"></pre>\n<script>\n" + script + "\n</script>\n</body>\n</html>\n";
}

function runChrome(chrome, htmlPath, extra) {
  const profile = mkdtempSync(join(tmpdir(), "se-profile-"));
  const args = [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    "--no-sandbox",
    "--no-first-run",
    "--disable-extensions",
    "--allow-file-access-from-files",
    "--force-device-scale-factor=1",
    "--window-size=" + HOST_WIDTH + "," + HOST_HEIGHT,
    "--user-data-dir=" + profile,
    "--virtual-time-budget=6000",
    ...extra,
  ];
  const result = spawnSync(chrome, [...args, pathToFileURL(htmlPath).href], { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
  rmSync(profile, { recursive: true, force: true });
  if (result.status !== 0) {
    throw new Error("chromium exited " + result.status + ": " + String(result.stderr || "").slice(0, 800));
  }
  return String(result.stdout || "");
}

function pngSize(file) {
  const buffer = readFileSync(file);
  if (buffer.length < 24 || buffer.toString("ascii", 1, 4) !== "PNG") return null;
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20), bytes: buffer.length };
}

const HOST_WIDTH = 800;
const HOST_HEIGHT = 900;

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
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

function decodePng(file) {
  const buffer = readFileSync(file);
  let offset = 8;
  let header = null;
  const idat = [];
  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString("ascii", offset + 4, offset + 8);
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    offset += 12 + length;
    if (type === "IHDR") {
      header = { width: data.readUInt32BE(0), height: data.readUInt32BE(4), depth: data[8], color: data[9], interlace: data[12] };
    } else if (type === "IDAT") {
      idat.push(data);
    } else if (type === "IEND") {
      break;
    }
  }
  if (!header) throw new Error("PNG 缺少 IHDR");
  const channels = header.color === 6 ? 4 : header.color === 2 ? 3 : 0;
  if (header.depth !== 8 || header.interlace !== 0 || channels === 0) {
    throw new Error("不支持的 PNG 格式: " + JSON.stringify(header));
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = header.width * channels;
  const pixels = Buffer.alloc(stride * header.height);
  for (let y = 0; y < header.height; y += 1) {
    const filter = raw[y * (stride + 1)];
    const source = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const current = pixels.subarray(y * stride, (y + 1) * stride);
    const previous = y > 0 ? pixels.subarray((y - 1) * stride, y * stride) : null;
    for (let x = 0; x < stride; x += 1) {
      const left = x >= channels ? current[x - channels] : 0;
      const up = previous ? previous[x] : 0;
      const upLeft = previous && x >= channels ? previous[x - channels] : 0;
      let value = source[x];
      if (filter === 1) value += left;
      else if (filter === 2) value += up;
      else if (filter === 3) value += (left + up) >> 1;
      else if (filter === 4) {
        const p = left + up - upLeft;
        const pa = Math.abs(p - left);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - upLeft);
        value += pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
      } else if (filter !== 0) {
        throw new Error("未知 PNG 行过滤器: " + filter);
      }
      current[x] = value & 0xff;
    }
  }
  const rgba = Buffer.alloc(header.width * header.height * 4);
  for (let i = 0; i < header.width * header.height; i += 1) {
    rgba[i * 4] = pixels[i * channels];
    rgba[i * 4 + 1] = pixels[i * channels + 1];
    rgba[i * 4 + 2] = pixels[i * channels + 2];
    rgba[i * 4 + 3] = channels === 4 ? pixels[i * channels + 3] : 255;
  }
  return { width: header.width, height: header.height, rgba };
}

function cropPng(source, target, width, height) {
  const image = decodePng(source);
  if (image.width < width || image.height < height) {
    throw new Error("主图小于裁切区域: " + image.width + "x" + image.height);
  }
  const rgba = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    image.rgba.copy(rgba, y * width * 4, y * image.width * 4, y * image.width * 4 + width * 4);
  }
  writeFileSync(target, encodePng(width, height, rgba));
}


async function main() {
  const chrome = chromePath();
  if (!chrome) throw new Error("未找到 ms-playwright 的 Chromium，请先安装 Playwright 浏览器");

  const tmp = mkdtempSync(join(tmpdir(), "se-harness-2029-"));
  const bundle = join(tmp, "harness.mjs");
  await build({
    entryPoints: [join(ROOT, "scripts", "harness-entry.ts")],
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node20",
    outfile: bundle,
    logLevel: "silent",
  });
  const mod = await import(pathToFileURL(bundle).href + "?v=" + Date.now());
  rmSync(tmp, { recursive: true, force: true });
  const payload = mod.harness("can_signup", "default");

  const htmlFile = join(OUT, "ac4-se-render.html");
  writeFileSync(htmlFile, buildHtml(payload), "utf8");
  const wrapperFile = join(OUT, "ac4-se-wrapper.html");
  writeFileSync(wrapperFile, buildWrapperHtml("ac4-se-render.html"), "utf8");

  const rawPng = join(OUT, "ac4-se-raw.png");
  const png = join(OUT, "ac4-iphone-se-320x568.png");
  runChrome(chrome, wrapperFile, ["--screenshot=" + rawPng]);
  cropPng(rawPng, png, WIDTH, HEIGHT);
  unlinkSync(rawPng);
  const size = pngSize(png);
  if (!size || size.width !== WIDTH || size.height !== HEIGHT) {
    throw new Error("截图尺寸不符: " + JSON.stringify(size));
  }

  const dom = runChrome(chrome, wrapperFile, ["--dump-dom"]);
  const matched = /<pre id="metrics"[^>]*>([\s\S]*?)<\/pre>/.exec(dom);
  if (!matched || !matched[1].trim()) throw new Error("未从渲染结果中读到几何数据");
  const metrics = JSON.parse(matched[1]);
  if (metrics.viewport.width !== WIDTH || metrics.viewport.height !== HEIGHT) {
    throw new Error("视口不是 320x568: " + JSON.stringify(metrics.viewport));
  }

  writeFileSync(join(OUT, "ac4-se-metrics.json"), JSON.stringify(metrics, null, 2) + "\n", "utf8");
  const lines = [
    "[2029] iPhone SE 320×568 底部操作栏遮挡检查",
    "generated_at = " + new Date().toISOString(),
    "renderer = Chromium (ms-playwright) + WXML/WXSS harness",
    "html = docs/checks/ac4-se-render.html",
    "screenshot = docs/checks/ac4-iphone-se-320x568.png (" + size.width + "x" + size.height + ", " + size.bytes + " bytes)",
    "viewport = " + metrics.viewport.width + "x" + metrics.viewport.height,
    "scroll_y = " + metrics.scrollY,
    "doc_height = " + metrics.docHeight,
    "foot_bottom = " + metrics.footBottom,
    "bar_top = " + metrics.barTop,
    "gap_px = " + metrics.gap,
    "separated = " + metrics.separated,
    "last_line_visible = " + metrics.lastLineVisible,
    "result = " + (metrics.separated && metrics.lastLineVisible ? "PASS" : "FAIL"),
  ].join("\n") + "\n";
  writeFileSync(join(OUT, "ac4-se-layout.log"), lines, "utf8");
  process.stdout.write(lines);
  if (!metrics.separated || !metrics.lastLineVisible) process.exitCode = 1;
}

main().catch((error) => {
  process.stderr.write(String(error && error.stack ? error.stack : error) + "\n");
  process.exitCode = 1;
});
