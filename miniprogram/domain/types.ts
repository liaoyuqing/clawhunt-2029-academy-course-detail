export type SignupState =
  | "can_signup"
  | "need_auth"
  | "need_member"
  | "no_entitlement"
  | "application"
  | "waitlist_available"
  | "sold_out"
  | "waitlist_full"
  | "not_started"
  | "ended"
  | "pending_review"
  | "enrolled";

export type SignupActionKind =
  | "checkout"
  | "waitlist"
  | "auth"
  | "training_apply"
  | "member_join"
  | "enrollment"
  | "none";

export interface SignupActionDefinition {
  label: string;
  enabled: boolean;
  kind: SignupActionKind;
  hint: string;
}

export interface SignupAction extends SignupActionDefinition {
  state: SignupState;
}

export interface CourseSession {
  id: string;
  startsAt: string;
  endsAt: string;
  venue: string;
  capacity: number;
  remaining: number;
  waitlistCount: number;
  waitlistCapacity: number;
}

export interface CompanyProfile {
  shortName: string;
  industry: string;
  capabilities: string[];
}

export interface InstructorProfile {
  id: string;
  name: string;
  avatar: string;
  title: string;
  bio: string;
  company: CompanyProfile | null;
}

export interface ReviewItem {
  id: string;
  score: number;
  content: string;
  anonymous: boolean;
  displayName: string;
  reply: string | null;
  createdAt: string;
}

export interface RatingSummary {
  average: number;
  count: number;
  items: ReviewItem[];
}

export interface OutlineLesson {
  id: string;
  title: string;
  durationMin: number;
}

export interface OutlineSection {
  id: string;
  title: string;
  lessons: OutlineLesson[];
}

export interface RichTextTextNode {
  type: "text";
  text: string;
}

export interface RichTextNode {
  name: string;
  attrs?: Record<string, string>;
  children?: Array<RichTextNode | RichTextTextNode>;
}

export interface CourseDetail {
  id: string;
  title: string;
  cover: string;
  category: string;
  benefitTags: string[];
  sessions: CourseSession[];
  introNodes: RichTextNode[];
  outline: OutlineSection[];
  outcomes: string[];
  instructor: InstructorProfile;
  rating: RatingSummary;
  signupState: SignupState;
  updatedAt: string;
}

export interface SessionView {
  id: string;
  windowText: string;
  venue: string;
  remainingText: string;
  waitlistText: string;
  full: boolean;
  selected: boolean;
}

export interface LessonView {
  id: string;
  title: string;
  durationText: string;
}

export interface OutlineView {
  id: string;
  title: string;
  lessonCountText: string;
  totalText: string;
  expanded: boolean;
  lessons: LessonView[];
}

export interface CompanyView {
  shortName: string;
  industry: string;
  capabilities: string[];
}

export interface InstructorView {
  id: string;
  name: string;
  avatar: string;
  title: string;
  bio: string;
  bioExpanded: boolean;
  hasCompany: boolean;
  company: CompanyView | null;
}

export interface ReviewView {
  id: string;
  displayName: string;
  scoreText: string;
  content: string;
  reply: string | null;
}

export interface RatingView {
  averageText: string;
  countText: string;
  starsText: string;
  items: ReviewView[];
}

export interface CourseHeadView {
  id: string;
  title: string;
  cover: string;
  category: string;
  benefitTags: string[];
}

export interface CourseDetailView {
  course: CourseHeadView;
  sessions: SessionView[];
  selectedSessionId: string;
  introNodes: RichTextNode[];
  outline: OutlineView[];
  totalDurationText: string;
  outcomes: string[];
  instructor: InstructorView;
  rating: RatingView;
  signup: SignupAction;
  updatedAt: string;
}

export interface CourseViewModelOptions {
  selectedSessionId?: string;
  expandedOutlineId?: string;
  bioExpanded?: boolean;
}
