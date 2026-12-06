import type { SignupAction, SignupActionDefinition, SignupState } from "./types";

export const SIGNUP_STATES: SignupState[] = [
  "can_signup",
  "need_auth",
  "need_member",
  "no_entitlement",
  "application",
  "waitlist_available",
  "sold_out",
  "waitlist_full",
  "not_started",
  "ended",
  "pending_review",
  "enrolled",
];

const STATE_SET = new Set<string>(SIGNUP_STATES);

export const SIGNUP_TABLE: Record<SignupState, SignupActionDefinition> = {
  can_signup: { label: "立即报名", enabled: true, kind: "checkout", hint: "本期还有名额，开课前 24 小时可取消" },
  need_auth: { label: "登录后报名", enabled: true, kind: "auth", hint: "微信授权后即可继续报名" },
  need_member: { label: "会员专享", enabled: true, kind: "member_join", hint: "该课程仅对会员开放" },
  no_entitlement: { label: "本期权益已用完", enabled: false, kind: "none", hint: "本期权益次数已用完，下期开课优先通知" },
  application: { label: "申请加入训练营", enabled: true, kind: "training_apply", hint: "训练营需学院审核，提交后 1 个工作日内反馈" },
  waitlist_available: { label: "加入候补", enabled: true, kind: "waitlist", hint: "本期已满，候补成功后按顺序递补" },
  sold_out: { label: "名额已满", enabled: false, kind: "none", hint: "本期名额已满且未开放候补" },
  waitlist_full: { label: "候补已满", enabled: false, kind: "none", hint: "候补人数已达上限，请关注下期课期" },
  not_started: { label: "报名未开始", enabled: false, kind: "none", hint: "2027-01-05 10:00 开放报名" },
  ended: { label: "报名已结束", enabled: false, kind: "none", hint: "报名已于 2027-01-08 18:00 截止" },
  pending_review: { label: "报名审核中", enabled: false, kind: "none", hint: "材料已提交，预计 1 个工作日内完成审核" },
  enrolled: { label: "已报名", enabled: true, kind: "enrollment", hint: "已锁定席位，可在「我的课程」查看" },
};

export function isSignupState(value: unknown): value is SignupState {
  return typeof value === "string" && STATE_SET.has(value);
}

export function resolveSignupAction(state: SignupState): SignupAction {
  const definition = SIGNUP_TABLE[state];
  if (!definition) {
    throw new Error("unknown signup state: " + String(state));
  }
  return {
    state,
    label: definition.label,
    enabled: definition.enabled,
    kind: definition.kind,
    hint: definition.hint,
  };
}

export function pickSignupState(value: unknown): SignupState {
  return isSignupState(value) ? value : "can_signup";
}
