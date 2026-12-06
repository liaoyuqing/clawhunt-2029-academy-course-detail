import { describe, expect, it } from "vitest";
import { isSignupState, pickSignupState, resolveSignupAction, SIGNUP_STATES, SIGNUP_TABLE } from "../miniprogram/domain/signup";

describe("signup state table", () => {
  it("恰好覆盖 12 种 signup_state", () => {
    expect(SIGNUP_STATES).toHaveLength(12);
    expect(new Set(SIGNUP_STATES).size).toBe(12);
    expect(Object.keys(SIGNUP_TABLE).sort()).toEqual([...SIGNUP_STATES].sort());
  });

  it("需求点名的四种文案与两个跳转态与文案一致", () => {
    expect(resolveSignupAction("can_signup").label).toBe("立即报名");
    expect(resolveSignupAction("waitlist_available").label).toBe("加入候补");
    expect(resolveSignupAction("need_member").label).toBe("会员专享");
    expect(resolveSignupAction("no_entitlement").label).toBe("本期权益已用完");
    expect(resolveSignupAction("application").label).toBe("申请加入训练营");
    expect(resolveSignupAction("need_auth").label).toBe("登录后报名");
  });

  it("所有状态都有唯一文案与非空提示", () => {
    const labels = SIGNUP_STATES.map((state) => resolveSignupAction(state).label);
    expect(new Set(labels).size).toBe(12);
    for (const state of SIGNUP_STATES) {
      const action = resolveSignupAction(state);
      expect(action.label.length).toBeGreaterThan(0);
      expect(action.hint.length).toBeGreaterThan(0);
      expect(action.state).toBe(state);
    }
  });

  it("6 个可点态都有动作，6 个不可点态都没有动作", () => {
    const enabled = SIGNUP_STATES.filter((state) => resolveSignupAction(state).enabled);
    const disabled = SIGNUP_STATES.filter((state) => !resolveSignupAction(state).enabled);
    expect(enabled).toHaveLength(6);
    expect(disabled).toHaveLength(6);
    for (const state of enabled) {
      expect(resolveSignupAction(state).kind).not.toBe("none");
    }
    for (const state of disabled) {
      expect(resolveSignupAction(state).kind).toBe("none");
    }
  });

  it("按钮态与需求场景对应", () => {
    expect(resolveSignupAction("can_signup").kind).toBe("checkout");
    expect(resolveSignupAction("waitlist_available").kind).toBe("waitlist");
    expect(resolveSignupAction("need_auth").kind).toBe("auth");
    expect(resolveSignupAction("application").kind).toBe("training_apply");
    expect(resolveSignupAction("need_member").kind).toBe("member_join");
    expect(resolveSignupAction("enrolled").kind).toBe("enrollment");
  });

  it("非法状态不会被误判为可报名", () => {
    expect(isSignupState("can_signup")).toBe(true);
    expect(isSignupState("CAN_SIGNUP")).toBe(false);
    expect(isSignupState(undefined)).toBe(false);
    expect(pickSignupState("unknown")).toBe("can_signup");
    expect(pickSignupState("ended")).toBe("ended");
    expect(() => resolveSignupAction("unknown" as never)).toThrow(/unknown signup state/);
  });
});
