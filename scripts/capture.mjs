#!/usr/bin/env node
/**
 * 用本机微信开发者工具 CLI 为 12 种 signup_state、AC2 跳转与 AC3 讲师变体取证。
 *
 * 页面自带联调入口 ?state=&instructor=，只改 mock 返回的 signup_state / 讲师变体，
 * 渲染与按钮判定仍走页面同一条 buildCourseViewModel + resolveSignupAction 路径。
 *
 * 前置条件：开发者工具已启动并登录；USERPROFILE 指向登录用户目录；
 * 本脚本会先 project_import + open_project_window，再逐状态截图。
 *
 * 用法：node scripts/capture.mjs [01-can_signup ...]
 */
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = resolve(fileURLToPath(new URL(".", import.meta.url)));
const project = resolve(here, "..");
const shotsDir = join(project, "docs", "checks");
const statesDir = join(shotsDir, "states");
mkdirSync(shotsDir, { recursive: true });
mkdirSync(statesDir, { recursive: true });

const CLIENT = process.env.WECHATIDE_CLIENT || "dsh-5";
const DEVTOOLS = "E:\\微信web开发者工具";
// 直接调开发者工具目录里的 Electron（ELECTRON_RUN_AS_NODE），绕开 cmd.exe 对
// & / 空格 参数的再解析；wechatide.cmd 本身也是这么起 skill-index.js 的。
const SKIP_EXE = new Set([
  "node.exe",
  "node-18.exe",
  "wxfilewatcher.exe",
  "wxfilewatcher_x64.exe",
  "notification_helper.exe",
  "wechatdevtools.exe",
]);
function findElectron() {
  if (process.env.WECHATIDE_ELECTRON) return process.env.WECHATIDE_ELECTRON;
  for (const name of readdirSync(DEVTOOLS)) {
    if (!name.toLowerCase().endsWith(".exe") || SKIP_EXE.has(name.toLowerCase())) continue;
    const full = join(DEVTOOLS, name);
    if (statSync(full).size > 50_000_000) return full;
  }
  throw new Error("找不到开发者工具 Electron 可执行文件");
}
const ELECTRON = findElectron();
const SKILL_INDEX = join(DEVTOOLS, "resources", "app.asar.unpacked", "js", "common", "cli", "skill-index.js");
const BOOTSTRAP_JS =
  "const e=process.argv[1],a=process.argv.slice(2).filter(function(x){return x!=='--electron'});" +
  "if(!process.env.cwd)process.env.cwd=process.cwd();" +
  "process.argv=[process.execPath,e,'--electron'].concat(a);require(e)";
const env = {
  ...process.env,
  USERPROFILE: process.env.USERPROFILE || "C:\\Users\\Administrator",
  ELECTRON_RUN_AS_NODE: "1",
};
const PAGE = "pages/academy/course/detail/index";

const STATES = [
  ["can_signup", "立即报名", "可点"],
  ["need_auth", "登录后报名", "可点"],
  ["need_member", "会员专享", "可点"],
  ["no_entitlement", "本期权益已用完", "不可点"],
  ["application", "申请加入训练营", "可点"],
  ["waitlist_available", "加入候补", "可点"],
  ["sold_out", "名额已满", "不可点"],
  ["waitlist_full", "候补已满", "不可点"],
  ["not_started", "报名未开始", "不可点"],
  ["ended", "报名已结束", "不可点"],
  ["pending_review", "报名审核中", "不可点"],
  ["enrolled", "已报名", "不可点"],
];

const SHOTS = STATES.map(([state, label, clickable], index) => ({
  name: String(index + 1).padStart(2, "0") + "-" + state,
  query: "state=" + state,
  note: label + " / " + clickable,
}));
SHOTS.push({
  name: "ac3-instructor-with-company",
  query: "state=can_signup&scroll=instructor",
  note: "讲师陈知远：显示企业简称、行业、能力标签",
});
SHOTS.push({
  name: "ac3-instructor-no-company",
  query: "state=can_signup&instructor=no-company&scroll=instructor",
  note: "讲师林澜：无企业能力卡，企业区块不渲染",
});

function run(tool, args) {
  const result = spawnSync(ELECTRON, ["-e", BOOTSTRAP_JS, SKILL_INDEX, "-c", CLIENT, tool, ...args], {
    encoding: "utf8",
    env,
    cwd: project,
    maxBuffer: 32 * 1024 * 1024,
    timeout: 120000,
  });
  const raw = String(result.stdout || "") + String(result.stderr || "");
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return { ok: false, raw: raw.slice(0, 400) };
  try {
    return JSON.parse(raw.slice(start, end + 1));
  } catch {
    return { ok: false, raw: raw.slice(0, 400) };
  }
}

function sleep(ms) {
  execFileSync(process.execPath, ["-e", "setTimeout(()=>{}, " + ms + ")"], { stdio: "ignore" });
}

const log = [];
function record(line) {
  log.push(line);
  process.stdout.write(line + "\n");
}

const importResult = run("project_import", ["--project", project]);
record("project_import ok=" + (importResult.ok === true) + " " + JSON.stringify(importResult).slice(0, 220));
const opened = run("open_project_window", ["--project", project]);
record("open_project_window ok=" + (opened.ok === true) + " " + JSON.stringify(opened).slice(0, 220));
sleep(4000);
const warmup = run("simulator_open_page", ["--project", project, "--page", PAGE, "--query", "state=can_signup"]);
record("warmup compile ok=" + (warmup.ok === true));
sleep(8000);

const wanted = process.argv.slice(2);
const list = wanted.length ? SHOTS.filter((shot) => wanted.includes(shot.name)) : SHOTS;
let failed = 0;

for (const shot of list) {
  // AC3 讲师变体与 12 态分开放：AC3 是补充证据，放 checks 根目录。
  const file = join(shot.name.startsWith("ac3-") ? shotsDir : statesDir, shot.name + ".png");
  let res = { ok: false };
  let attempts = 0;
  // 空白图多为编译/切页未完成：用 #page-foot 作为“正文已渲染”的信号等待，
  // 失败时重新打开页面再试，最多 3 轮。
  while (attempts < 3) {
    attempts += 1;
    const open = run("simulator_open_page", ["--project", project, "--page", PAGE, "--query", shot.query]);
    if (!open.ok) {
      record("SHOT_OPEN_FAIL " + shot.name + " attempt=" + attempts + " " + JSON.stringify(open).slice(0, 240));
      sleep(1500);
      continue;
    }
    sleep(attempts === 1 ? 2500 : 1500);
    res = run("simulator_screenshot", [
      "--project", project,
      "--path", file,
      "--optimize", "false",
      "--wait-for-selector", "#page-foot",
      "--wait", "1",
    ]);
    if (res.ok && existsSync(file) && statSync(file).size > 30000) break;
    sleep(1000);
  }
  const bytes = existsSync(file) ? statSync(file).size : 0;
  const ok = res.ok === true && bytes > 30000;
  record(
    (ok ? "SHOT_OK   " : "SHOT_FAIL ") + shot.name +
      " bytes=" + bytes +
      " size=" + (res.result?.imageWidth || "?") + "x" + (res.result?.imageHeight || "?") +
      " attempts=" + attempts +
      " query=" + shot.query +
      " note=" + shot.note,
  );
  if (!ok) {
    failed += 1;
    record("  detail " + JSON.stringify(res).slice(0, 400));
  }
  sleep(500);
}

// AC2：need_auth 状态加载后由联调入口 auto=action 调用按钮同一个 onActionTap，
// 跳授权登录页；截图落地页，并从 console 读取处理器打印的真实跳转 URL。
if (!wanted.length || wanted.includes("ac2-need-auth")) {
  // 先关窗重开，重置页面栈：连续 open_page 后栈可能已满，navigateTo 会静默失败。
  run("close_project_window", ["--project", project]);
  sleep(2000);
  const reopened = run("open_project_window", ["--project", project]);
  record("AC2 reopen ok=" + (reopened.ok === true) + " " + JSON.stringify(reopened).slice(0, 160));
  sleep(3000);
  const open = run("simulator_open_page", ["--project", project, "--page", PAGE, "--query", "state=need_auth&auto=action"]);
  record("AC2 open ok=" + (open.ok === true));
  sleep(2500);
  const shotFile = join(shotsDir, "ac2-need-auth-login.png");
  // 关窗重开后页面栈已清空，auto=action 会真的 navigateTo；等一拍再截落地页，
  // 画面左上角返回箭头与「微信授权登录」即跳转成功的可见证据。
  const autoShot = run("simulator_screenshot", ["--project", project, "--path", shotFile, "--optimize", "false", "--wait", "8"]);
  const bytes = existsSync(shotFile) ? statSync(shotFile).size : 0;
  record("AC2 screenshot ok=" + (autoShot.ok === true) + " bytes=" + bytes);
  const consoleResult = run("get_simulator_console", ["--project", project, "--command", "grep -n academy"]);
  const raw = JSON.stringify(consoleResult);
  record("AC2 console " + raw.slice(0, 900));
  const matched = /url=(\/pages\/auth\/login\/index\?redirect=[^\\" ]+)/.exec(raw);
  const url = matched ? matched[1].replace(/\\u0026/g, "&") : "(unknown)";
  const route = url.startsWith("/pages/auth/login/index") ? "pages/auth/login/index" : "(unknown)";
  const navigateLog = /navigated=true/.test(raw);
  const pass = route === "pages/auth/login/index" && navigateLog && autoShot.ok === true && bytes > 30000;
  const ac2 = [
    "[2029] AC2 need_auth 按钮跳转实测",
    "generated_at = " + new Date().toISOString(),
    "page = " + PAGE + "?state=need_auth&auto=action",
    "action = 页面加载后调用 onActionTap（按钮 bindtap 的同一处理函数）",
    "navigate_url = " + url,
    "page_route = " + route,
    "navigated = " + navigateLog,
    "landing_capture = auto=action 触发后截图，画面为登录页且左上角有返回箭头",
    "screenshot = docs/checks/ac2-need-auth-login.png (" + bytes + " bytes)",
    "console_raw = " + raw.slice(0, 800),
    "result = " + (pass ? "PASS" : "FAIL"),
  ].join("\n") + "\n";
  writeFileSync(join(shotsDir, "ac2-navigation.log"), ac2, "utf8");
  record("AC2 route=" + route + " navigated=" + navigateLog + " result=" + (pass ? "PASS" : "FAIL"));
  if (!pass) failed += 1;
}

const consoleResult = run("get_simulator_console", ["--project", project, "--command", "error"]);
record("console errors " + JSON.stringify(consoleResult).slice(0, 600));

record("");
record("shots=" + list.length + " ok=" + (list.length - failed) + " fail=" + failed);
writeFileSync(join(shotsDir, "capture.log"), log.join("\n") + "\n", "utf8");
process.exit(failed === 0 ? 0 : 1);
