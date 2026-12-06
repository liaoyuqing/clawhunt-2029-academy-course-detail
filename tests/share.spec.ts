import { describe, expect, it } from "vitest";
import { buildCourseViewModel } from "../miniprogram/domain/course-view";
import { buildShareMessage } from "../miniprogram/domain/share";
import { createCourseDetail } from "../miniprogram/services/mock/course-detail";

describe("share message", () => {
  it("分享标题包含课程标题与类别，封面使用课程封面", () => {
    const view = buildCourseViewModel(createCourseDetail());
    const share = buildShareMessage(view);
    expect(share.title).toContain(view.course.title);
    expect(share.title).toContain("产业运营");
    expect(share.imageUrl).toBe("/assets/cover-academy.png");
    expect(share.path).toBe("/pages/academy/course/detail/index?course_id=COURSE-3107");
  });
  it("分享路径可带自定义详情页入口", () => {
    const view = buildCourseViewModel(createCourseDetail({ signupState: "ended" }));
    const share = buildShareMessage(view, "/pages/academy/course/detail/index");
    expect(share.path.startsWith("/pages/academy/course/detail/index?")).toBe(true);
  });
});
