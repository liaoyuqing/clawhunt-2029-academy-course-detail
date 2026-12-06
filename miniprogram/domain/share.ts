import type { CourseDetailView } from "./types";

export interface ShareMessage {
  title: string;
  path: string;
  imageUrl: string;
}

export function buildShareMessage(view: CourseDetailView, detailPath = "/pages/academy/course/detail/index"): ShareMessage {
  return {
    title: view.course.title + "｜" + view.course.category,
    path: detailPath + "?course_id=" + view.course.id,
    imageUrl: view.course.cover,
  };
}
