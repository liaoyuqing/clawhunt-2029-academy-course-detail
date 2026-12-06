import { describe, expect, it, vi } from "vitest";
import { buildActionUrl, dispatchSignupAction, planSignupAction } from "../miniprogram/domain/navigation";
import { resolveSignupAction, SIGNUP_STATES } from "../miniprogram/domain/signup";

const context = { courseId: "COURSE-3107", sessionId: "SESSION-0109" };

describe("signup action navigation", () => {
  it("can_signup 跳到报名确认页并带课期", () => {
    const url = buildActionUrl("checkout", context);
    expect(url).toBe("/pages/academy/course/checkout/index?course_id=COURSE-3107&session_id=SESSION-0109&mode=signup");
  });

  it("waitlist_available 跳同一个确认页但 mode=waitlist", () => {
    const url = buildActionUrl("waitlist", context);
    expect(url).toContain("mode=waitlist");
    expect(url).toContain("session_id=SESSION-0109");
  });

  it("need_auth 跳授权登录页，redirect 指回当前课程与课期", () => {
    const url = buildActionUrl("auth", context);
    expect(url.startsWith("/pages/auth/login/index?redirect=")).toBe(true);
    const redirect = decodeURIComponent(url.split("redirect=")[1]);
    expect(redirect).toBe("/pages/academy/course/detail/index?course_id=COURSE-3107&session_id=SESSION-0109");
  });

  it("application 跳训练营申请页", () => {
    expect(buildActionUrl("training_apply", context)).toBe("/pages/academy/training/apply/index?course_id=COURSE-3107");
  });

  it("need_member 与 enrolled 各有目标页", () => {
    expect(buildActionUrl("member_join", context)).toBe("/pages/member/join/index?from=course&course_id=COURSE-3107");
    expect(buildActionUrl("enrollment", context)).toBe(
      "/pages/academy/enrollment/detail/index?course_id=COURSE-3107&session_id=SESSION-0109",
    );
  });

  it("none 不产生 URL", () => {
    expect(buildActionUrl("none", context)).toBe("");
  });

  it("12 种状态里只有 6 个可点态会产生跳转", () => {
    const navigated = SIGNUP_STATES.map((state) => planSignupAction(resolveSignupAction(state), context)).filter(
      (plan) => plan.navigated,
    );
    expect(navigated).toHaveLength(6);
    for (const plan of navigated) {
      expect(plan.url.startsWith("/pages/")).toBe(true);
      expect(plan.url).not.toContain("http://");
      expect(plan.url).not.toContain("https://");
    }
  });

  it("不可点态调用 dispatch 不会触发 navigate", () => {
    const navigate = vi.fn();
    for (const state of SIGNUP_STATES) {
      const action = resolveSignupAction(state);
      if (action.enabled) {
        continue;
      }
      const plan = dispatchSignupAction(action, context, navigate);
      expect(plan.navigated).toBe(false);
      expect(plan.url).toBe("");
    }
    expect(navigate).not.toHaveBeenCalled();
  });

  it("可点态调用 dispatch 恰好跳转一次", () => {
    const navigate = vi.fn();
    for (const state of SIGNUP_STATES) {
      const action = resolveSignupAction(state);
      if (!action.enabled) {
        continue;
      }
      const plan = dispatchSignupAction(action, context, navigate);
      expect(plan.navigated).toBe(true);
      expect(navigate).toHaveBeenCalledTimes(1);
      expect(navigate).toHaveBeenCalledWith(plan.url);
      navigate.mockClear();
    }
  });
});
