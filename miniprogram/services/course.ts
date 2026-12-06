import type { CourseDetail, SignupState } from "../domain/types";
import { createCourseDetail, type InstructorVariant } from "./mock/course-detail";

export interface CourseDetailQuery {
  courseId: string;
  signupState?: SignupState;
  instructor?: InstructorVariant;
}

/**
 * 课程详情数据入口。当前为本地 mock，接入 S3-MINI 后端时保持函数签名不变，
 * 把函数体替换为 wx.request 调用 GET /api/v1/mini/academy/courses/{id} 即可。
 * 返回 Promise 是为了让页面提前按异步接口编写，切换真实接口时不改调用点。
 */
export function fetchCourseDetail(query: CourseDetailQuery): Promise<CourseDetail> {
  const detail = createCourseDetail({
    signupState: query.signupState,
    instructor: query.instructor,
  });
  return Promise.resolve({ ...detail, id: query.courseId || detail.id });
}
