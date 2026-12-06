import { describe, expect, it } from "vitest";
import { buildCourseViewModel, withSelectedSession, withToggledBio, withToggledOutline } from "../miniprogram/domain/course-view";
import { createCourseDetail } from "../miniprogram/services/mock/course-detail";

describe("course detail view model", () => {
  it("默认选中第一个还有名额的课期", () => {
    const view = buildCourseViewModel(createCourseDetail());
    expect(view.sessions).toHaveLength(3);
    expect(view.sessions.filter((item) => item.selected)).toHaveLength(1);
    expect(view.sessions[0].selected).toBe(true);
    expect(view.sessions[0].windowText).toBe("2027-01-09 周六 14:00-17:00");
    expect(view.sessions[0].remainingText).toBe("剩余 6 个名额");
    expect(view.sessions[1].full).toBe(true);
    expect(view.sessions[1].waitlistText).toBe("候补 3 人");
  });

  it("候补态下所有课期已满，仍可选中第一个课期", () => {
    const view = buildCourseViewModel(createCourseDetail({ signupState: "waitlist_available" }));
    expect(view.sessions.every((item) => item.full)).toBe(true);
    expect(view.sessions.filter((item) => item.selected)).toHaveLength(1);
    expect(view.signup.label).toBe("加入候补");
    expect(view.signup.enabled).toBe(true);
  });

  it("大纲默认展开第一个模块，其余折叠，时长逐节显示", () => {
    const view = buildCourseViewModel(createCourseDetail());
    expect(view.outline).toHaveLength(3);
    expect(view.outline[0].expanded).toBe(true);
    expect(view.outline[1].expanded).toBe(false);
    expect(view.outline[0].lessons).toHaveLength(3);
    expect(view.outline[0].lessons[0].durationText).toBe("25 分钟");
    expect(view.outline[0].totalText).toBe("1 小时 30 分钟");
    expect(view.totalDurationText).toBe("4 小时");
  });

  it("展开与收起只影响目标模块", () => {
    const view = buildCourseViewModel(createCourseDetail());
    const next = withToggledOutline(view, "OUT-2");
    expect(next.outline[1].expanded).toBe(true);
    expect(next.outline[0].expanded).toBe(true);
    const collapsed = withToggledOutline(next, "OUT-1");
    expect(collapsed.outline[0].expanded).toBe(false);
    expect(withToggledOutline(view, "OUT-404")).toBe(view);
  });

  it("切换课期后只有一张卡片选中", () => {
    const view = buildCourseViewModel(createCourseDetail());
    const next = withSelectedSession(view, "SESSION-0123");
    expect(next.selectedSessionId).toBe("SESSION-0123");
    expect(next.sessions.filter((item) => item.selected)).toHaveLength(1);
    expect(next.sessions[2].selected).toBe(true);
    expect(withSelectedSession(view, "SESSION-404")).toBe(view);
  });

  it("讲师有企业能力卡时展示简称、行业与标签", () => {
    const view = buildCourseViewModel(createCourseDetail());
    expect(view.instructor.hasCompany).toBe(true);
    expect(view.instructor.company?.shortName).toBe("云帆科技");
    expect(view.instructor.company?.industry).toBe("企业服务");
    expect(view.instructor.company?.capabilities).toEqual(["客户成功体系", "SaaS 运营", "服务设计"]);
  });

  it("没有企业能力卡时 hasCompany=false 且 company=null", () => {
    const view = buildCourseViewModel(createCourseDetail({ instructor: "no-company" }));
    expect(view.instructor.name).toBe("林澜");
    expect(view.instructor.hasCompany).toBe(false);
    expect(view.instructor.company).toBeNull();
  });

  it("简介默认收起，可展开再收起", () => {
    const view = buildCourseViewModel(createCourseDetail());
    expect(view.instructor.bioExpanded).toBe(false);
    const opened = withToggledBio(view);
    expect(opened.instructor.bioExpanded).toBe(true);
    expect(withToggledBio(opened).instructor.bioExpanded).toBe(false);
    expect(buildCourseViewModel(createCourseDetail(), { bioExpanded: true }).instructor.bioExpanded).toBe(true);
  });

  it("匿名评价显示匿名学员，学院回复保留在评价下方", () => {
    const view = buildCourseViewModel(createCourseDetail());
    expect(view.rating.averageText).toBe("4.7");
    expect(view.rating.countText).toBe("128 条评价");
    expect(view.rating.items).toHaveLength(3);
    expect(view.rating.items[1].displayName).toBe("匿名学员");
    expect(view.rating.items[0].displayName).toBe("周**");
    expect(view.rating.items[1].reply).toContain("答疑");
    expect(view.rating.items[0].reply).toBeNull();
  });

  it("富文本图片全部带自适应宽度样式", () => {
    const view = buildCourseViewModel(createCourseDetail());
    const images = view.introNodes.filter((node) => node.name === "img");
    expect(images).toHaveLength(2);
    for (const image of images) {
      expect(image.attrs?.style).toContain("width:100%");
      expect(image.attrs?.style).toContain("height:auto");
      expect(image.attrs?.style).toContain("display:block");
    }
  });

  it("12 种状态都能生成完整视图", () => {
    for (const state of ["can_signup", "need_auth", "need_member", "no_entitlement", "application", "waitlist_available", "sold_out", "waitlist_full", "not_started", "ended", "pending_review", "enrolled"] as const) {
      const view = buildCourseViewModel(createCourseDetail({ signupState: state }));
      expect(view.signup.state).toBe(state);
      expect(view.course.benefitTags.length).toBeGreaterThan(0);
      expect(view.outcomes).toHaveLength(4);
      expect(view.rating.items).toHaveLength(3);
    }
  });
});
