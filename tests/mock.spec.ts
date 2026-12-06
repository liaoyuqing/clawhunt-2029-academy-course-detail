import { describe, expect, it } from "vitest";
import { createCourseDetail } from "../miniprogram/services/mock/course-detail";

describe("mock course detail", () => {
  it("每次调用返回独立的可变对象", () => {
    const first = createCourseDetail();
    first.benefitTags.push("被修改");
    first.sessions[0].remaining = 999;
    const second = createCourseDetail();
    expect(second.benefitTags).toEqual(["会员专享", "含课件", "可回放"]);
    expect(second.sessions[0].remaining).toBe(6);
  });

  it("课期数据覆盖有票、满员与候补三种展示", () => {
    const detail = createCourseDetail();
    expect(detail.sessions).toHaveLength(3);
    expect(detail.sessions[0].remaining).toBe(6);
    expect(detail.sessions[1].remaining).toBe(0);
    expect(detail.sessions[1].waitlistCount).toBe(3);
  });

  it("15 位手机号、真实企业名与敏感字段不进入 mock", () => {
    const payload = JSON.stringify(createCourseDetail());
    expect(payload).not.toMatch(/1[3-9]\d{9}/);
    expect(payload).not.toContain("身份证");
    expect(payload).not.toContain("client_name");
    expect(payload).not.toContain("phone");
  });

  it("no-company 讲师变体不带企业字段", () => {
    const detail = createCourseDetail({ instructor: "no-company" });
    expect(detail.instructor.company).toBeNull();
    expect(detail.instructor.name).toBe("林澜");
  });

  it("课程封面与讲师头像使用包内资源", () => {
    const detail = createCourseDetail();
    expect(detail.cover.startsWith("/assets/")).toBe(true);
    expect(detail.instructor.avatar.startsWith("/assets/")).toBe(true);
    expect(detail.introNodes.filter((node) => node.name === "img")).toHaveLength(2);
  });
});
