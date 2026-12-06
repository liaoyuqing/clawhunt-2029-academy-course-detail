import { ROUTES } from "../config";
import type { SignupAction, SignupActionKind } from "./types";

export interface ActionContext {
  courseId: string;
  sessionId: string;
}

export interface NavigationPlan {
  navigated: boolean;
  kind: SignupActionKind;
  url: string;
}

function encode(value: string): string {
  return encodeURIComponent(value);
}

export function buildActionUrl(kind: SignupActionKind, context: ActionContext): string {
  const courseId = encode(context.courseId);
  const sessionId = encode(context.sessionId);
  switch (kind) {
    case "checkout":
      return ROUTES.checkout + "?course_id=" + courseId + "&session_id=" + sessionId + "&mode=signup";
    case "waitlist":
      return ROUTES.checkout + "?course_id=" + courseId + "&session_id=" + sessionId + "&mode=waitlist";
    case "auth":
      return ROUTES.authLogin + "?redirect=" + encode(ROUTES.courseDetail + "?course_id=" + courseId + "&session_id=" + sessionId);
    case "training_apply":
      return ROUTES.trainingApply + "?course_id=" + courseId;
    case "member_join":
      return ROUTES.memberJoin + "?from=course&course_id=" + courseId;
    case "enrollment":
      return ROUTES.enrollmentDetail + "?course_id=" + courseId + "&session_id=" + sessionId;
    case "none":
      return "";
    default:
      return "";
  }
}

export function planSignupAction(action: SignupAction, context: ActionContext): NavigationPlan {
  if (!action.enabled || action.kind === "none") {
    return { navigated: false, kind: action.kind, url: "" };
  }
  return { navigated: true, kind: action.kind, url: buildActionUrl(action.kind, context) };
}

export function dispatchSignupAction(
  action: SignupAction,
  context: ActionContext,
  navigate: (url: string) => void,
): NavigationPlan {
  const plan = planSignupAction(action, context);
  if (plan.navigated) {
    navigate(plan.url);
  }
  return plan;
}
