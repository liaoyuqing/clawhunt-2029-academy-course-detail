import {
  buildCourseViewModel,
  withSelectedSession,
  withToggledBio,
  withToggledOutline,
} from "../../../../domain/course-view";
import { dispatchSignupAction } from "../../../../domain/navigation";
import { buildShareMessage } from "../../../../domain/share";
import { pickSignupState } from "../../../../domain/signup";
import type { CourseDetailView, CourseViewModelOptions } from "../../../../domain/types";
import { fetchCourseDetail } from "../../../../services/course";
import type { InstructorVariant } from "../../../../services/mock/course-detail";

interface PageData extends CourseDetailView {
  loading: boolean;
}

interface PageCustom {
  view: CourseDetailView | null;
  applyView(view: CourseDetailView): void;
  onSessionTap(event: WechatMiniprogram.TouchEvent): void;
  onToggleOutline(event: WechatMiniprogram.TouchEvent): void;
  onToggleBio(): void;
  onActionTap(): void;
  onShareAppMessage(): { title: string; path: string; imageUrl?: string };
}

function queryOptions(query: Record<string, string>): {
  instructor: InstructorVariant;
  view: CourseViewModelOptions;
} {
  const options: CourseViewModelOptions = {};
  if (query.session) {
    options.selectedSessionId = query.session;
  }
  if (query.outline) {
    options.expandedOutlineId = query.outline;
  }
  if (query.bio === "1") {
    options.bioExpanded = true;
  }
  return {
    instructor: query.instructor === "no-company" ? "no-company" : "default",
    view: options,
  };
}

Page<PageData, PageCustom>({
  view: null,

  data: {
    loading: true,
  } as unknown as PageData,

  async onLoad(query: Record<string, string>) {
    const state = pickSignupState(query.state);
    const parsed = queryOptions(query || {});
    const detail = await fetchCourseDetail({
      courseId: (query && query.course_id) || "COURSE-3107",
      signupState: state,
      instructor: parsed.instructor,
    });
    const view = buildCourseViewModel(detail, parsed.view);
    this.view = view;
    this.setData({ ...view, loading: false });
    if (query && query.scroll === "instructor") {
      // 取证入口：滚到讲师卡，便于截到企业能力区块的有/无。
      setTimeout(() => {
        wx.pageScrollTo({ selector: "#instructor-card", duration: 0 });
      }, 300);
    }
    if (query && query.auto === "action") {
      setTimeout(() => this.onActionTap(), 600);
    }
  },

  onSessionTap(event: WechatMiniprogram.TouchEvent) {
    const sessionId = String(event.currentTarget.dataset.id || "");
    if (!this.view || !sessionId) {
      return;
    }
    this.applyView(withSelectedSession(this.view, sessionId));
  },

  onToggleOutline(event: WechatMiniprogram.TouchEvent) {
    const sectionId = String(event.currentTarget.dataset.id || "");
    if (!this.view || !sectionId) {
      return;
    }
    this.applyView(withToggledOutline(this.view, sectionId));
  },

  onToggleBio() {
    if (!this.view) {
      return;
    }
    this.applyView(withToggledBio(this.view));
  },

  onActionTap() {
    if (!this.view) {
      return;
    }
    const context = {
      courseId: this.view.course.id,
      sessionId: this.view.selectedSessionId,
    };
    const plan = dispatchSignupAction(this.view.signup, context, (url) => {
      wx.navigateTo({
        url,
        fail: (error) => {
          console.error("[academy] navigate_fail " + (error && error.errMsg ? error.errMsg : "unknown"));
          wx.showToast({ title: "页面暂不可用，请稍后再试", icon: "none" });
        },
      });
    });
    console.info("[academy] signup_state=" + this.view.signup.state + " action=" + plan.kind + " navigated=" + plan.navigated + " url=" + (plan.url || "-"));
    if (!plan.navigated) {
      wx.showToast({ title: this.view.signup.hint, icon: "none" });
    }
  },

  onShareAppMessage() {
    if (!this.view) {
      return { title: "会员学院 · 课程详情", path: "/pages/academy/course/detail/index" };
    }
    return buildShareMessage(this.view);
  },

  applyView(view: CourseDetailView) {
    this.view = view;
    this.setData({ ...view });
  },
});