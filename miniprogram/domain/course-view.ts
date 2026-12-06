import {
  formatAverage,
  formatCount,
  formatDuration,
  formatRemaining,
  formatReviewScore,
  formatSessionWindow,
  formatStars,
  formatWaitlist,
} from "./format";
import { resolveSignupAction } from "./signup";
import type {
  CourseDetail,
  CourseDetailView,
  CourseViewModelOptions,
  InstructorView,
  OutlineView,
  RichTextNode,
  RichTextTextNode,
  SessionView,
} from "./types";

const IMAGE_STYLE = "width:100%;height:auto;display:block;border-radius:12rpx;margin:16rpx 0";

function normalizeRichNode(node: RichTextNode | RichTextTextNode): RichTextNode | RichTextTextNode {
  if ("type" in node && node.type === "text") {
    return { type: "text", text: node.text };
  }
  const source = node as RichTextNode;
  const attrs: Record<string, string> = { ...(source.attrs || {}) };
  if (source.name === "img") {
    attrs.style = IMAGE_STYLE + (attrs.style ? ";" + attrs.style : "");
  }
  const children = (source.children || []).map(normalizeRichNode);
  return {
    name: source.name,
    attrs,
    children,
  };
}

function buildSessions(detail: CourseDetail, selectedId: string): SessionView[] {
  return detail.sessions.map((session) => ({
    id: session.id,
    windowText: formatSessionWindow(session.startsAt, session.endsAt),
    venue: session.venue,
    remainingText: formatRemaining(session.remaining),
    waitlistText: formatWaitlist(session.waitlistCount),
    full: session.remaining <= 0,
    selected: session.id === selectedId,
  }));
}

function buildOutline(detail: CourseDetail, expandedId: string): { outline: OutlineView[]; totalMin: number } {
  let totalMin = 0;
  const outline = detail.outline.map((section) => {
    const minutes = section.lessons.reduce((sum, lesson) => sum + lesson.durationMin, 0);
    totalMin += minutes;
    return {
      id: section.id,
      title: section.title,
      lessonCountText: section.lessons.length + " 节",
      totalText: formatDuration(minutes),
      expanded: section.id === expandedId,
      lessons: section.lessons.map((lesson) => ({
        id: lesson.id,
        title: lesson.title,
        durationText: formatDuration(lesson.durationMin),
      })),
    };
  });
  return { outline, totalMin };
}

function buildInstructor(detail: CourseDetail, bioExpanded: boolean): InstructorView {
  const source = detail.instructor;
  const company = source.company
    ? {
        shortName: source.company.shortName,
        industry: source.company.industry,
        capabilities: [...source.company.capabilities],
      }
    : null;
  return {
    id: source.id,
    name: source.name,
    avatar: source.avatar,
    title: source.title,
    bio: source.bio,
    bioExpanded,
    hasCompany: company !== null,
    company,
  };
}

function pickSessionId(detail: CourseDetail, requested?: string): string {
  if (requested && detail.sessions.some((session) => session.id === requested)) {
    return requested;
  }
  const open = detail.sessions.find((session) => session.remaining > 0);
  return (open || detail.sessions[0]).id;
}

export function buildCourseViewModel(
  detail: CourseDetail,
  options: CourseViewModelOptions = {},
): CourseDetailView {
  const selectedSessionId = pickSessionId(detail, options.selectedSessionId);
  const expandedOutlineId = options.expandedOutlineId === undefined
    ? (detail.outline[0] ? detail.outline[0].id : "")
    : options.expandedOutlineId;
  const outlineResult = buildOutline(detail, expandedOutlineId);
  return {
    course: {
      id: detail.id,
      title: detail.title,
      cover: detail.cover,
      category: detail.category,
      benefitTags: [...detail.benefitTags],
    },
    sessions: buildSessions(detail, selectedSessionId),
    selectedSessionId,
    introNodes: detail.introNodes.map(normalizeRichNode) as RichTextNode[],
    outline: outlineResult.outline,
    totalDurationText: formatDuration(outlineResult.totalMin),
    outcomes: [...detail.outcomes],
    instructor: buildInstructor(detail, options.bioExpanded === true),
    rating: {
      averageText: formatAverage(detail.rating.average),
      countText: formatCount(detail.rating.count),
      starsText: formatStars(detail.rating.average),
      items: detail.rating.items.map((item) => ({
        id: item.id,
        displayName: item.anonymous ? "匿名学员" : item.displayName,
        scoreText: formatReviewScore(item.score),
        content: item.content,
        reply: item.reply,
      })),
    },
    signup: resolveSignupAction(detail.signupState),
    updatedAt: detail.updatedAt,
  };
}

export function withSelectedSession(view: CourseDetailView, sessionId: string): CourseDetailView {
  if (!view.sessions.some((session) => session.id === sessionId)) {
    return view;
  }
  return {
    ...view,
    selectedSessionId: sessionId,
    sessions: view.sessions.map((session) => ({ ...session, selected: session.id === sessionId })),
  };
}

export function withToggledOutline(view: CourseDetailView, sectionId: string): CourseDetailView {
  if (!view.outline.some((section) => section.id === sectionId)) {
    return view;
  }
  return {
    ...view,
    outline: view.outline.map((section) =>
      section.id === sectionId ? { ...section, expanded: !section.expanded } : section,
    ),
  };
}

export function withToggledBio(view: CourseDetailView): CourseDetailView {
  return {
    ...view,
    instructor: { ...view.instructor, bioExpanded: !view.instructor.bioExpanded },
  };
}
