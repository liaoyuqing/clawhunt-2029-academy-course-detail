import { buildCourseViewModel } from "../miniprogram/domain/course-view";
import { createCourseDetail, type InstructorVariant } from "../miniprogram/services/mock/course-detail";
import type { SignupState } from "../miniprogram/domain/types";

export interface HarnessPayload {
  state: SignupState;
  instructor: InstructorVariant;
  view: ReturnType<typeof buildCourseViewModel>;
}

export function harness(state: string, instructor: string): HarnessPayload {
  const variant: InstructorVariant = instructor === "no-company" ? "no-company" : "default";
  const detail = createCourseDetail({ signupState: state as SignupState, instructor: variant });
  return { state: state as SignupState, instructor: variant, view: buildCourseViewModel(detail) };
}
