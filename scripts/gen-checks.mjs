#!/usr/bin/env node
/** 编译并运行 checks-entry.ts，生成 docs/checks/ac-states.log 与 action-map.log。 */
import { build } from "esbuild";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(ROOT, "docs", "checks");

async function main() {
  await mkdir(OUT, { recursive: true });
  const tmp = await mkdtemp(join(tmpdir(), "checks-2029-"));
  const bundle = join(tmp, "checks.mjs");
  await build({
    entryPoints: [join(ROOT, "scripts", "checks-entry.ts")],
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node20",
    outfile: bundle,
    logLevel: "silent",
  });
  const mod = await import(pathToFileURL(bundle).href + "?v=" + Date.now());
  const report = mod.run();
  await rm(tmp, { recursive: true, force: true });

  const lines = [
    "[2029] 学院课程详情页 · 验收状态台账",
    "generated_at = " + new Date().toISOString(),
    "node         = " + process.version,
    "signup_states = " + report.summary.states,
    "checks.total = " + report.rows.length,
    "checks.passed = " + report.summary.passed,
    "checks.failed = " + report.summary.failed,
    "AC1.rows = " + report.summary.ac1Rows,
    "AC2.rows = " + report.summary.ac2Rows,
    "AC3.rows = " + report.summary.ac3Rows,
    "AC4.rows = " + report.summary.ac4Rows,
    "",
  ];
  for (const item of report.rows) {
    lines.push(
      "[" + item.ac + "] state=" + item.state +
        " | check=" + item.check +
        " | expected=" + item.expected +
        " | actual=" + item.actual +
        " | pass=" + item.pass +
        " | evidence=" + item.evidence,
    );
  }
  await writeFile(join(OUT, "ac-states.log"), lines.join("\n") + "\n", "utf8");

  const actionLines = ["[2029] 12 种 signup_state 的文案、可点状态与目标页", "generated_at = " + new Date().toISOString(), ""];
  for (const line of report.actions) {
    actionLines.push("[ACTION] " + line);
  }
  await writeFile(join(OUT, "action-map.log"), actionLines.join("\n") + "\n", "utf8");

  process.stdout.write(lines.slice(0, 12).join("\n") + "\n");
  process.stdout.write("logs: docs/checks/ac-states.log, docs/checks/action-map.log\n");
  if (report.summary.failed > 0) {
    process.exitCode = 1;
    process.stdout.write("FAILED rows: " + report.rows.filter((row) => !row.pass).map((row) => row.ac + "/" + row.state + "/" + row.check).join(", ") + "\n");
  }
}

main().catch((error) => {
  process.stderr.write(String(error && error.stack ? error.stack : error) + "\n");
  process.exitCode = 1;
});
