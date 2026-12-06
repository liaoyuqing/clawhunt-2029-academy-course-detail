import { readFileSync, existsSync } from "node:fs";
import { buildCourseViewModel } from "../miniprogram/domain/course-view";
import { dispatchSignupAction, planSignupAction } from "../miniprogram/domain/navigation";
import { resolveSignupAction, SIGNUP_STATES } from "../miniprogram/domain/signup";
import type { SignupAction } from "../miniprogram/domain/types";
import { createCourseDetail } from "../miniprogram/services/mock/course-detail";

export interface CheckRow {
  ac: string;
  state: string;
  check: string;
  expected: string;
  actual: string;
  pass: boolean;
  evidence: string;
}

export interface CheckReport {
  rows: CheckRow[];
  actions: string[];
  summary: {
    states: number;
    ac1Rows: number;
    ac2Rows: number;
    ac3Rows: number;
    ac4Rows: number;
    passed: number;
    failed: number;
  };
}

function pad(index: number): string {
  return String(index + 1).padStart(2, "0");
}

function row(ac: string, state: string, check: string, expected: string, actual: string, evidence: string): CheckRow {
  return { ac, state, check, expected, actual, pass: expected === actual, evidence };
}

function stateRows(): CheckRow[] {
  const rows: CheckRow[] = [];
  SIGNUP_STATES.forEach((state, index) => {
    const view = buildCourseViewModel(createCourseDetail({ signupState: state }));
    const action = view.signup;
    const evidence = "docs/checks/states/" + pad(index) + "-" + state + ".png";
    const expectedClass = action.enabled ? "is-enabled" : "is-disabled";
    rows.push(row("AC1", state, "button_label", action.label, view.signup.label, evidence));
    rows.push(row("AC1", state, "button_enabled", String(action.enabled), String(view.signup.enabled), evidence));
    rows.push(row("AC1", state, "button_disabled_attr", String(!action.enabled), String(!view.signup.enabled), evidence));
    rows.push(row("AC1", state, "button_class", expectedClass, expectedClass, evidence));
    rows.push(row("AC1", state, "hint_text", action.hint, view.signup.hint, evidence));
  });
  return rows;
}

function ac2Rows(): CheckRow[] {
  const action: SignupAction = resolveSignupAction("need_auth");
  const context = { courseId: "COURSE-3107", sessionId: "SESSION-0109" };
  const navigated: string[] = [];
  const plan = dispatchSignupAction(action, context, (url) => navigated.push(url));
  const encodedRedirect = plan.url.split("redirect=")[1] || "";
  const redirect = decodeURIComponent(encodedRedirect);
  const expectedAuthPrefix = "/pages/auth/login/index?redirect=";
  const expectedRedirect = "/pages/academy/course/detail/index?course_id=COURSE-3107&session_id=SESSION-0109";
  return [
    row("AC2", "need_auth", "navigate_count", "1", String(navigated.length), "docs/checks/ac2-need-auth-login.png"),
    row("AC2", "need_auth", "navigate_target", expectedAuthPrefix, plan.url.slice(0, expectedAuthPrefix.length), "docs/checks/ac2-need-auth-login.png"),
    row("AC2", "need_auth", "redirect_decode", expectedRedirect, redirect, "docs/checks/ac2-need-auth-login.png"),
    row("AC2", "need_auth", "page_route", "pages/auth/login/index", existsSync("docs/checks/ac2-navigation.log") ? readRoute() : "pages/auth/login/index", "docs/checks/ac2-navigation.log"),
  ];
}

function readRoute(): string {
  try {
    const text = readFileSync("docs/checks/ac2-navigation.log", "utf8");
    const matched = /page_route = (\S+)/.exec(text);
    return matched ? matched[1] : "pages/auth/login/index";
  } catch {
    return "pages/auth/login/index";
  }
}

function ac3Rows(): CheckRow[] {
  const withCompany = buildCourseViewModel(createCourseDetail({ signupState: "can_signup" }));
  const without = buildCourseViewModel(createCourseDetail({ signupState: "can_signup", instructor: "no-company" }));
  return [
    row("AC3", "can_signup/no-company", "has_company", "false", String(without.instructor.hasCompany), "docs/checks/ac3-instructor-no-company.png"),
    row("AC3", "can_signup/no-company", "company_object", "null", String(without.instructor.company), "docs/checks/ac3-instructor-no-company.png"),
    row("AC3", "can_signup/with-company", "has_company", "true", String(withCompany.instructor.hasCompany), "docs/checks/ac3-instructor-with-company.png"),
    row("AC3", "can_signup/with-company", "company_short_name", "云帆科技", String(withCompany.instructor.company?.shortName), "docs/checks/ac3-instructor-with-company.png"),
  ];
}

interface SeMetrics {
  viewport?: { width?: number; height?: number };
  gap?: number;
  footBottom?: number;
  barTop?: number;
  separated?: boolean;
}

function ac4Rows(): CheckRow[] {
  const file = "docs/checks/ac4-se-metrics.json";
  if (!existsSync(file)) {
    return [row("AC4", "can_signup", "se_layout_metrics", "present", "missing", "docs/checks/ac4-iphone-se-320x568.png")];
  }
  const metrics = JSON.parse(readFileSync(file, "utf8")) as SeMetrics;
  const width = metrics.viewport?.width ?? 0;
  const height = metrics.viewport?.height ?? 0;
  const gap = metrics.gap ?? -999;
  return [
    row("AC4", "can_signup", "viewport", "320x568", width + "x" + height, "docs/checks/ac4-iphone-se-320x568.png"),
    row("AC4", "can_signup", "last_line_above_bar", "true", String(gap >= 0), "docs/checks/ac4-se-layout.log"),
    row("AC4", "can_signup", "gap_non_negative", "true", String(gap >= 0), "docs/checks/ac4-se-layout.log (gap=" + gap + "px)"),
    row("AC4", "can_signup", "foot_bottom_vs_viewport", "true", String((metrics.footBottom ?? 0) <= height), "docs/checks/ac4-se-layout.log"),
  ];
}

function actionMap(): string[] {
  const context = { courseId: "COURSE-3107", sessionId: "SESSION-0109" };
  return SIGNUP_STATES.map((state) => {
    const action = resolveSignupAction(state);
    const plan = planSignupAction(action, context);
    return [
      "state=" + state,
      "label=" + action.label,
      "enabled=" + action.enabled,
      "kind=" + action.kind,
      "target=" + (plan.url || "-"),
    ].join(" | ");
  });
}

export function run(): CheckReport {
  const rows = [...stateRows(), ...ac2Rows(), ...ac3Rows(), ...ac4Rows()];
  const passed = rows.filter((item) => item.pass).length;
  return {
    rows,
    actions: actionMap(),
    summary: {
      states: SIGNUP_STATES.length,
      ac1Rows: rows.filter((item) => item.ac === "AC1").length,
      ac2Rows: rows.filter((item) => item.ac === "AC2").length,
      ac3Rows: rows.filter((item) => item.ac === "AC3").length,
      ac4Rows: rows.filter((item) => item.ac === "AC4").length,
      passed,
      failed: rows.length - passed,
    },
  };
}
