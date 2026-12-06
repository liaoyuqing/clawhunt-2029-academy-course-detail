import type { CourseDetail, CourseSession, InstructorProfile, ReviewItem, SignupState } from "../../domain/types";

export type InstructorVariant = "default" | "no-company";

export interface MockCourseOptions {
  signupState?: SignupState;
  instructor?: InstructorVariant;
}

const COMPANY_INSTRUCTOR: InstructorProfile = {
  id: "INS-201",
  name: "陈知远",
  avatar: "/assets/instructor-chen.png",
  title: "客户成功顾问 · 前企业服务公司客户运营负责人",
  bio: "十二年 B2B 客户成功一线经验，带过 40 人客户运营团队，主导过续约率从 71% 提升到 88% 的体系改造。课程以园区企业的真实服务场景为样本，把客户分层、续约面谈和健康分指标拆成可以当场练习的动作。",
  company: {
    shortName: "云帆科技",
    industry: "企业服务",
    capabilities: ["客户成功体系", "SaaS 运营", "服务设计"],
  },
};

const INDEPENDENT_INSTRUCTOR: InstructorProfile = {
  id: "INS-308",
  name: "林澜",
  avatar: "/assets/instructor-lin.png",
  title: "独立课程顾问 · 服务体验设计",
  bio: "独立顾问，长期为产业园区与专业服务机构设计客户旅程和回访机制。擅长把抽象的服务理念翻译成前台可执行的话术与检查清单，本次负责工作坊的案例拆解与现场共创。",
  company: null,
};

function sessionsFor(state: SignupState): CourseSession[] {
  const base: CourseSession[] = [
    {
      id: "SESSION-0109",
      startsAt: "2027-01-09T14:00:00+08:00",
      endsAt: "2027-01-09T17:00:00+08:00",
      venue: "A 座 3F 创新厅",
      capacity: 30,
      remaining: 6,
      waitlistCount: 0,
      waitlistCapacity: 10,
    },
    {
      id: "SESSION-0116",
      startsAt: "2027-01-16T09:30:00+08:00",
      endsAt: "2027-01-16T12:30:00+08:00",
      venue: "B 座 2F 路演厅",
      capacity: 30,
      remaining: 0,
      waitlistCount: 3,
      waitlistCapacity: 10,
    },
    {
      id: "SESSION-0123",
      startsAt: "2027-01-23T14:00:00+08:00",
      endsAt: "2027-01-23T17:00:00+08:00",
      venue: "A 座 3F 创新厅",
      capacity: 30,
      remaining: 12,
      waitlistCount: 0,
      waitlistCapacity: 10,
    },
  ];
  if (state === "waitlist_available") {
    base[0].remaining = 0;
    base[0].waitlistCount = 3;
    base[2].remaining = 0;
    base[2].waitlistCount = 2;
  }
  if (state === "waitlist_full") {
    base[0].remaining = 0;
    base[0].waitlistCount = 10;
    base[1].waitlistCount = 10;
    base[2].remaining = 0;
    base[2].waitlistCount = 10;
  }
  if (state === "sold_out") {
    base[0].remaining = 0;
    base[1].waitlistCount = 0;
    base[2].remaining = 0;
  }
  return base;
}

function reviews(): ReviewItem[] {
  return [
    {
      id: "REV-901",
      score: 5,
      content: "课上的客户分层练习直接套用到了我们园区的续约沟通里，第二周就见效。",
      anonymous: false,
      displayName: "周**",
      reply: null,
      createdAt: "2026-11-28T16:20:00+08:00",
    },
    {
      id: "REV-902",
      score: 4,
      content: "案例拆解很扎实，如果能多留一点现场答疑时间会更好。",
      anonymous: true,
      displayName: "匿名学员",
      reply: "感谢建议，本期已把答疑延长到 20 分钟，课件也补充了答疑纪要。",
      createdAt: "2026-11-21T10:05:00+08:00",
    },
    {
      id: "REV-903",
      score: 5,
      content: "讲师对 B2B 服务指标的解释很清晰，回去就把健康分表搭起来了。",
      anonymous: false,
      displayName: "李**",
      reply: null,
      createdAt: "2026-11-14T19:42:00+08:00",
    },
  ];
}

export function createCourseDetail(options: MockCourseOptions = {}): CourseDetail {
  const state = options.signupState || "can_signup";
  return {
    id: "COURSE-3107",
    title: "客户成功实战工作坊：从服务动作到续约结果",
    cover: "/assets/cover-academy.png",
    category: "产业运营",
    benefitTags: ["会员专享", "含课件", "可回放"],
    sessions: sessionsFor(state),
    introNodes: [
      {
        name: "p",
        attrs: { style: "font-size:28rpx;color:#4E5D58;line-height:1.7;margin:0 0 16rpx" },
        children: [
          {
            type: "text",
            text: "课程面向园区会员企业的客户运营、招商与空间服务团队，用一天时间把客户成功从理念拆到动作：先识别客户所处的生命周期，再设计续约与增购的沟通节奏，最后落到可追踪的健康分指标。",
          },
        ],
      },
      { name: "img", attrs: { src: "/assets/intro-workshop-1.png" } },
      {
        name: "p",
        attrs: { style: "font-size:28rpx;color:#4E5D58;line-height:1.7;margin:16rpx 0" },
        children: [
          {
            type: "text",
            text: "现场使用园区真实服务场景做分组演练，产出可以直接带回团队的客户分层表、续约面谈话术卡和 30 天行动清单。",
          },
        ],
      },
      { name: "img", attrs: { src: "/assets/intro-workshop-2.png" } },
      {
        name: "p",
        attrs: { style: "font-size:26rpx;color:#8A9793;line-height:1.7;margin:16rpx 0 0" },
        children: [{ type: "text", text: "图为往期工作坊现场，均为虚构示意素材。" }],
      },
    ],
    outline: [
      {
        id: "OUT-1",
        title: "客户成功的底层模型",
        lessons: [
          { id: "LES-101", title: "客户生命周期与关键触点", durationMin: 25 },
          { id: "LES-102", title: "按价值与风险做客户分层", durationMin: 35 },
          { id: "LES-103", title: "园区服务场景案例拆解", durationMin: 30 },
        ],
      },
      {
        id: "OUT-2",
        title: "续约与增购的沟通设计",
        lessons: [
          { id: "LES-201", title: "续约面谈的四段式脚本", durationMin: 40 },
          { id: "LES-202", title: "增购信号识别与转介绍", durationMin: 35 },
        ],
      },
      {
        id: "OUT-3",
        title: "从服务动作到经营指标",
        lessons: [
          { id: "LES-301", title: "NPS、健康分与预警线", durationMin: 30 },
          { id: "LES-302", title: "30 天行动清单共创", durationMin: 45 },
        ],
      },
    ],
    outcomes: [
       "带走一张适配本企业的客户分层表，明确高价值客户的差异化服务动作",
       "掌握续约面谈的四段式结构，能在 30 分钟内完成一次续约沟通",
       "能用健康分与预警线管理客户风险，而不是等到合同到期才补救",
       "获得一份 30 天行动清单模板，把课堂产出转成团队可执行的周计划",
    ],
    instructor: options.instructor === "no-company"
      ? { ...INDEPENDENT_INSTRUCTOR, company: null }
      : { ...COMPANY_INSTRUCTOR, company: { ...COMPANY_INSTRUCTOR.company! } },
    rating: {
      average: 4.7,
      count: 128,
      items: reviews(),
    },
    signupState: state,
    updatedAt: "2026-12-05T10:00:00+08:00",
  };
}
