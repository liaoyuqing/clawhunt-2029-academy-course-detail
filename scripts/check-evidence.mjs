#!/usr/bin/env node
/** 统一核验证据文件、台账与仓库卫生，结果写 docs/checks/evidence.log。 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const OUT = join(ROOT, "docs", "checks");
const STATES = [
  "can_signup", "need_auth", "need_member", "no_entitlement",
  "application", "waitlist_available", "sold_out", "waitlist_full",
  "not_started", "ended", "pending_review", "enrolled",
];

const results = [];
function ok(name, detail) {
  results.push({ name, pass: true, detail });
}
function fail(name, detail) {
  results.push({ name, pass: false, detail });
}
function check(name, condition, detail) {
  if (condition) ok(name, detail); else fail(name, detail);
}

function pngSize(file) {
  const buffer = readFileSync(file);
  if (buffer.length < 24 || buffer.toString("ascii", 1, 4) !== "PNG") return null;
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20), bytes: buffer.length };
}

function logValue(file, key) {
  if (!existsSync(file)) return null;
  const text = readFileSync(file, "utf8");
  const matched = new RegExp("^" + key + "\\s*=\\s*(.+)$", "m").exec(text);
  return matched ? matched[1].trim() : null;
}

STATES.forEach((state, index) => {
  const file = join(OUT, "states", String(index + 1).padStart(2, "0") + "-" + state + ".png");
  if (!existsSync(file)) {
    fail("AC1/shots/" + state, "missing " + file);
    return;
  }
  const size = pngSize(file);
  check(
    "AC1/shots/" + state,
    size !== null && size.bytes > 4000 && size.width >= 320 && size.height >= 568,
    JSON.stringify(size),
  );
});

const acStates = join(OUT, "ac-states.log");
check("AC1/ledger/failed", logValue(acStates, "checks.failed") === "0", "checks.failed=" + logValue(acStates, "checks.failed"));
check("AC1/ledger/states", logValue(acStates, "signup_states") === "12", "signup_states=" + logValue(acStates, "signup_states"));
const actionMap = existsSync(join(OUT, "action-map.log")) ? readFileSync(join(OUT, "action-map.log"), "utf8") : "";
const actionCount = (actionMap.match(/^\[ACTION\]/gm) || []).length;
check("AC1/action_map/12", actionCount === 12, "actions=" + actionCount);

const ac2Png = join(OUT, "ac2-need-auth-login.png");
const ac2Size = existsSync(ac2Png) ? pngSize(ac2Png) : null;
check("AC2/screenshot", ac2Size !== null && ac2Size.bytes > 4000, JSON.stringify(ac2Size));
check("AC2/route", logValue(join(OUT, "ac2-navigation.log"), "page_route") === "pages/auth/login/index", "page_route=" + logValue(join(OUT, "ac2-navigation.log"), "page_route"));
check("AC2/result", logValue(join(OUT, "ac2-navigation.log"), "result") === "PASS", "result=" + logValue(join(OUT, "ac2-navigation.log"), "result"));

for (const name of ["ac3-instructor-with-company", "ac3-instructor-no-company"]) {
  const file = join(OUT, name + ".png");
  const size = existsSync(file) ? pngSize(file) : null;
  check("AC3/shots/" + name, size !== null && size.bytes > 4000, JSON.stringify(size));
}
const wxml = readFileSync(join(ROOT, "miniprogram/pages/academy/course/detail/index.wxml"), "utf8");
check("AC3/template_guard", wxml.includes("wx:if=\"{{instructor.hasCompany}}\"") && wxml.includes("id=\"instructor-company\""), "company block guarded by instructor.hasCompany");

const ac4Png = join(OUT, "ac4-iphone-se-320x568.png");
const ac4Size = existsSync(ac4Png) ? pngSize(ac4Png) : null;
check("AC4/viewport", ac4Size !== null && ac4Size.width === 320 && ac4Size.height === 568, JSON.stringify(ac4Size));
check("AC4/result", logValue(join(OUT, "ac4-se-layout.log"), "result") === "PASS", "result=" + logValue(join(OUT, "ac4-se-layout.log"), "result"));
const ac4Metrics = existsSync(join(OUT, "ac4-se-metrics.json")) ? JSON.parse(readFileSync(join(OUT, "ac4-se-metrics.json"), "utf8")) : null;
check("AC4/separated", ac4Metrics !== null && ac4Metrics.separated === true && ac4Metrics.gap >= 0, "gap=" + (ac4Metrics && ac4Metrics.gap));

check("typecheck/exit", logValue(join(OUT, "typecheck.log"), "exit_code") === "0", "exit_code=" + logValue(join(OUT, "typecheck.log"), "exit_code"));
check("test/exit", logValue(join(OUT, "test.log"), "exit_code") === "0", "exit_code=" + logValue(join(OUT, "test.log"), "exit_code"));
check("capture/fail", logValue(join(OUT, "capture.log"), "shots") !== null ? /fail=0$/.test(logValue(join(OUT, "capture.log"), "shots")) : false, "shots=" + logValue(join(OUT, "capture.log"), "shots"));

const SECRET_PATTERNS = [
  ["token_prefix", new RegExp("cp" + "h_")],
  ["auth_header", new RegExp("Bear" + "er\\s", "i")],
  ["loopback_host", new RegExp("local" + "host", "i")],
  ["loopback_ip", new RegExp([127, 0, 0, 1].join("\\."))],
  ["private_key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
];
const TEXT_EXT = /\.(ts|js|mjs|json|wxml|wxss|md|log|html|txt|yml|yaml)$/;
function walk(dir, files) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", ".git", "miniprogram_npm"].includes(entry.name)) continue;
    // 报告自身与本脚本的规则字面量不参与扫描，避免自指。
    if (entry.name === "evidence.log" || entry.name === "check-evidence.mjs") continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else if (TEXT_EXT.test(entry.name)) files.push(full);
  }
}
const files = [];
walk(ROOT, files);
for (const [label, pattern] of SECRET_PATTERNS) {
  const hits = files.filter((file) => pattern.test(readFileSync(file, "utf8")));
  check("hygiene/" + label, hits.length === 0, hits.map((file) => file.replace(ROOT, ".")).join(", "));
}
const hexHits = files.filter((file) => !file.endsWith("ac4-se-render.html") && /(^|[^0-9a-f])[0-9a-f]{40}([^0-9a-f]|$)/i.test(readFileSync(file, "utf8")));
check("hygiene/long_hex", hexHits.length === 0, hexHits.map((file) => file.replace(ROOT, ".")).join(", "));

const passed = results.filter((item) => item.pass).length;
const lines = [
  "[2029] 交付证据统一核验",
  "generated_at = " + new Date().toISOString(),
  "checks.total = " + results.length,
  "checks.passed = " + passed,
  "checks.failed = " + (results.length - passed),
  "result = " + (passed === results.length ? "PASS" : "FAIL"),
  "",
];
for (const item of results) {
  lines.push((item.pass ? "PASS " : "FAIL ") + item.name + " | " + item.detail);
}
writeFileSync(join(OUT, "evidence.log"), lines.join("\n") + "\n", "utf8");
process.stdout.write(lines.slice(0, 8).join("\n") + "\n");
for (const item of results.filter((entry) => !entry.pass)) {
  process.stdout.write("FAILED " + item.name + " | " + item.detail + "\n");
}
process.exit(passed === results.length ? 0 : 1);
